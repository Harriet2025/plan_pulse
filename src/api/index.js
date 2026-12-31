// Talks to Supabase. Plain reads and writes go straight to the tables, where the access rules in supabase/schema.sql
// decide what each person can reach. Anything with a rule to enforce (streaks, badges, partners, chat) is a database
// function, and anything needing a secret (email, push) goes through the notify Edge Function.
//
// Every function is async and throws an Error with a user-facing message. `error.auth` is true when the
// session has expired, and `error.network` when the server could not be reached.
import { supabase } from '../lib/supabase';
import { endpointKey } from '../lib/push';
import { prepareChatPhoto } from '../lib/image';

const UNREACHABLE = "Can't reach Daylo right now. Check your internet connection and try again.";

function toError(error, status) {
  const message = String(error?.message ?? '');
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(message) || status === 0) {
    return Object.assign(new Error(UNREACHABLE), { network: true });
  }
  if (status === 401 || error?.code === 'PGRST301') return Object.assign(new Error('Please sign in to continue.'), { auth: true, status });
  if (error?.code === '42501') return Object.assign(new Error('You do not have access to that.'), { status });
  if (error?.code === '23514') return Object.assign(new Error('That value is not allowed.'), { status });
  if (error?.code === '23505') return Object.assign(new Error('That already exists.'), { status });
  return Object.assign(new Error(message || 'Something went wrong. Please try again.'), { status });
}

/** Runs a query and returns its rows, or throws a user-facing Error. */
async function q(query) {
  const { data, error, status } = await query;
  if (error) throw toError(error, status);
  return data;
}
const rpc = (name, args) => q(supabase.rpc(name, args));

/** Every row of a large read: the API returns at most 1000 at a time. */
async function all(build) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const page = await q(build().range(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

async function myId() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw Object.assign(new Error('Please sign in to continue.'), { auth: true });
  return data.session.user.id;
}

/** The notify Edge Function: email, push and the worker's status. */
async function notify(type, fields = {}) {
  const { data, error } = await supabase.functions.invoke('notify', { body: { type, ...fields } });
  if (!error) return data;
  let message = '';
  try { message = (await error.context.json()).error; } catch { /* not JSON: the function was not reached */ }
  throw Object.assign(new Error(message || UNREACHABLE), { network: !message, status: error.context?.status });
}

// The database's TIME and DATE come back as "14:00:00" and "2026-10-26"
const hhmm = (t) => (t ? t.slice(0, 5) : null);
const daysFromMask = (mask) => [1, 2, 3, 4, 5, 6, 7].filter((d) => (mask >> (d - 1)) & 1);
const maskFromDays = (days) => days.reduce((m, d) => m | (1 << (d - 1)), 0);
const TIER_RANK = { NONE: 0, BRONZE: 1, SILVER: 2, GOLD: 3, PLATINUM: 4 };

// A goal's plan: one step in its checklist
// `estimate` is how long it takes in minutes (null when not known), used by "What should I do now?"
// Project fields (supabase/projects.sql): stage TODO|DOING|BLOCKED while not done, priority HIGH|MEDIUM|LOW|null,
// due 'YYYY-MM-DD'|null, milestone, parentId (a subtask's main task)|null
const fromTask = (t) => ({
  id: t.id, text: t.task_description, done: !!t.is_completed, estimate: t.estimate_min ?? null, doneAt: t.completed_at ?? null,
  stage: t.stage ?? 'TODO', priority: t.priority ?? null, due: t.due_date ?? null, milestone: !!t.is_milestone, parentId: t.parent_id ?? null,
});

// `shared_with` lists the partnerships (partner ids) that can see the goal; a goal no one was given is private
const GOAL_COLUMNS = 'id, kind, title, category_id, priority, timeframe, due_date, quote, status, focus_week, folder_color, folder_icon, completed_at, created_at, updated_at, sub_plans(id, task_description, is_completed, estimate_min, completed_at, stage, priority, due_date, is_milestone, parent_id), reviews(reward_badge_tier), goal_shares(partnership_id)';
const fromGoal = (g) => ({
  id: g.id, kind: g.kind ?? 'goal', title: g.title, category_id: g.category_id, priority: g.priority, timeframe: g.timeframe,
  due_date: g.due_date, quote: g.quote, status: g.status, focus_week: g.focus_week, folder_color: g.folder_color ?? null, folder_icon: g.folder_icon ?? null,
  shared_with: (g.goal_shares ?? []).map((s) => s.partnership_id).sort((a, b) => a - b),
  best_tier_rank: Math.max(0, ...(g.reviews ?? []).map((r) => TIER_RANK[r.reward_badge_tier] ?? 0)),
  completed_at: g.completed_at, created_at: g.created_at, updated_at: g.updated_at,
  sub_plans: [...(g.sub_plans ?? [])].sort((a, b) => a.id - b.id).map(fromTask),
});
const fetchGoal = async (id) => fromGoal(await q(supabase.from('goals').select(GOAL_COLUMNS).eq('id', id).single()));

// A day plan: { id, title, date, start: 'HH:MM' | null, minutes, repeat: NONE|DAILY|WEEKLY|MONTHLY, days: [1..7], until,
// private, subPlanId (the goal's plan it was scheduled for, or null), marks: { 'YYYY-MM-DD': 'DONE' | 'SKIPPED' },
// kind: 'plan' | 'habit', icon (habits), perWeek (habits done "N times a week", else null),
// doseTimes (habits taken in doses: ['07:00', ...] or null), doseLabel ('sachet'), doses: { 'YYYY-MM-DD': [slot, ...] } }
const PLAN_COLUMNS = 'id, title, plan_date, start_time, duration_min, repeat_rule, repeat_days, repeat_until, is_private, sub_plan_id, kind, icon, per_week, dose_times, dose_label, category_id, area_ids, day_plan_marks(on_date, state), day_plan_doses(on_date, slot)';
const fromDayPlan = (p) => ({
  id: p.id, title: p.title, date: p.plan_date, start: hhmm(p.start_time), minutes: p.duration_min, repeat: p.repeat_rule,
  days: daysFromMask(p.repeat_days), until: p.repeat_until, private: !!p.is_private, subPlanId: p.sub_plan_id,
  marks: Object.fromEntries((p.day_plan_marks ?? []).map((m) => [m.on_date, m.state])),
  kind: p.kind === 'habit' ? 'habit' : 'plan', icon: p.icon ?? null, perWeek: p.per_week ?? null,
  // The areas it belongs to (several allowed, e.g. Work and Tech); categoryId is the first, for older code
  areaIds: p.area_ids?.length ? p.area_ids : p.category_id ? [p.category_id] : [],
  categoryId: p.area_ids?.[0] ?? p.category_id ?? null,
  doseTimes: p.dose_times?.length ? p.dose_times.map(hhmm) : null, doseLabel: p.dose_label ?? null,
  doses: (p.day_plan_doses ?? []).reduce((acc, d) => { (acc[d.on_date] ??= []).push(d.slot); return acc; }, {}),
});
const fetchDayPlan = async (id) => fromDayPlan(await q(supabase.from('day_plans').select(PLAN_COLUMNS).eq('id', id).single()));

const fromEntry = (e) => ({
  id: e.id, kind: e.kind, date: e.entry_date, period: e.period, period_key: e.period_key, goal_id: e.goal_id, title: e.title, body: e.body,
  answers: e.answers ?? {}, mood: e.mood, created_at: e.created_at, updated_at: e.updated_at,
});

const fromCategory = (c) => ({ id: c.id, name: c.name, color: c.color_code, personal: c.user_id !== null });
const fetchCategories = async () => {
  const rows = await q(supabase.from('categories').select('id, user_id, name, color_code').order('id'));
  return [...rows.filter((c) => c.user_id === null), ...rows.filter((c) => c.user_id !== null)].map(fromCategory);   // built-in first
};

// ---- Auth --------------------------------------------------------------

const authError = (error) => {
  if (/failed to fetch|networkerror|load failed/i.test(error.message)) return Object.assign(new Error(UNREACHABLE), { network: true });
  if (/invalid login credentials/i.test(error.message)) return new Error('Incorrect email or password.');
  if (/email not confirmed/i.test(error.message)) return new Error('Confirm your email first: open the link we sent you, then sign in.');
  if (/rate limit|too many/i.test(error.message)) return new Error('Too many emails were sent just now. Wait a little and try again.');
  return new Error(error.message);
};

export { openedFromRecoveryLink } from '../lib/supabase';

export async function getCurrentUser() {
  const { data } = await supabase.auth.getSession();
  return data.session ? rpc('my_profile') : null;
}

/** Returns the user, or null when they still have to confirm their email. */
export async function signup({ display_name, email, password }) {
  const name = display_name.trim();
  if (!name || name.length > 100) throw new Error('Enter a name of 1 to 100 characters.');
  if (password.length < 8 || password.length > 72) throw new Error('Your password must be 8 to 72 characters.');
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(), password,
    options: { data: { display_name: name }, emailRedirectTo: window.location.origin },
  });
  if (error) throw authError(error);
  return data.session ? rpc('my_profile') : null;
}
export async function login({ email, password }) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw authError(error);
  return rpc('my_profile');
}
/**
 * Signs in with the ID token from Google's "Continue with Google" button. Supabase Auth checks the token on its server
 * (Google's signature, that its audience is one of our client IDs, that it has not expired, and the nonce), finds the
 * account with that verified email or creates one, and starts the same kind of session as an email sign-in.
 * `nonce` is the raw value whose SHA-256 was given to Google. Returns the user.
 */
export async function googleSignIn(idToken, nonce) {
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken, nonce });
  if (error) {
    if (error.code === 'provider_disabled' || /not enabled|unsupported provider/i.test(error.message)) throw new Error('Google sign-in is not switched on yet. Use your email for now.');
    if (/nonce|token|audience|expired|jwt/i.test(error.message)) throw new Error('Google could not confirm it was you. Try again.');
    throw authError(error);
  }
  return rpc('my_profile');
}
export async function logout() {
  await supabase.auth.signOut({ scope: 'local' });
}

/** Asks for a reset link by email. The answer is always the same, whether or not the address has an account. */
export async function requestPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/` });
  if (error && /rate limit|too many|failed to fetch/i.test(error.message)) throw authError(error);
  return 'If an account uses that email, a reset link is on its way. It works for 60 minutes.';
}
/**
 * Sets a new password. `token` is the one from the emailed link (#reset=...), which works on any device, or 'session'
 * when Supabase's own reset link has already signed the person in just for this. Either way the device ends signed
 * out, so the person signs in with the new password, and nobody else's account is ever left open on it.
 */
export async function resetPassword(token, password) {
  if (token !== 'session') {
    await supabase.auth.signOut({ scope: 'local' });
    const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: 'recovery' });
    if (error) throw new Error('This reset link is invalid or has expired. Ask for a new one.');
  } else {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error('This reset link is invalid or has expired. Ask for a new one.');
  }
  const { error: failed } = await supabase.auth.updateUser({ password });
  await supabase.auth.signOut({ scope: 'local' });
  if (failed) throw authError(failed);
  return 'Your password is changed. Sign in with it now.';
}

// ---- Profile -----------------------------------------------------------

/**
 * Any of { display_name, email, new_password, rest_days, capacity_min, timezone, digest_enabled, digest_time }. Changing
 * the email or password also needs current_password. Returns the user.
 */
export async function updateProfile(fields) {
  const id = await myId();
  const set = {};
  if ('display_name' in fields) {
    const name = String(fields.display_name).trim();
    if (!name || name.length > 100) throw new Error('Enter a name of 1 to 100 characters.');
    set.display_name = name;
  }
  if ('nickname' in fields) {   // what Daylo calls you; empty = your first name
    const nick = String(fields.nickname ?? '').trim();
    if (nick.length > 40) throw new Error('Keep your nickname to 40 characters.');
    set.nickname = nick || null;
  }
  if ('rest_days' in fields) {
    if (fields.rest_days.length > 3) throw new Error('Choose up to 3 rest days.');
    set.rest_days = maskFromDays(fields.rest_days);
  }
  if ('capacity_min' in fields) {
    if (!(fields.capacity_min >= 30 && fields.capacity_min <= 960)) throw new Error('Daily capacity must be between 30 minutes and 16 hours.');
    set.daily_capacity_min = fields.capacity_min;
  }
  if ('timezone' in fields) set.timezone = fields.timezone;
  if ('planning_day' in fields) set.planning_day = fields.planning_day;
  if ('digest_enabled' in fields) set.digest_enabled = !!fields.digest_enabled;
  if ('digest_time' in fields) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.digest_time)) throw new Error('Choose a time like 07:30.');
    set.digest_time = fields.digest_time;
  }

  // Changing the email or the password needs the current one, so a stolen session cannot take over the account
  const auth = {};
  if (fields.email !== undefined) {
    const email = String(fields.email).trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email address.');
    auth.email = email;
  }
  if (fields.new_password) {
    if (fields.new_password.length < 8 || fields.new_password.length > 72) throw new Error('Your new password must be 8 to 72 characters.');
    auth.password = fields.new_password;
  }
  if (Object.keys(auth).length) {
    if (!fields.current_password) throw new Error('Enter your current password to confirm this change.');
    const { data } = await supabase.auth.getSession();
    const { error } = await supabase.auth.signInWithPassword({ email: data.session.user.email, password: fields.current_password });
    if (error) throw new Error(/invalid login/i.test(error.message) ? 'Your current password is incorrect.' : authError(error).message);
    const { error: failed } = await supabase.auth.updateUser(auth);
    if (failed) throw authError(failed);
  }

  if (Object.keys(set).length) await q(supabase.from('profiles').update(set).eq('id', id));
  return rpc('my_profile');
}

/** `blob` is the cropped image from prepareAvatar(). Returns the updated user. */
export async function uploadAvatar(blob) {
  const id = await myId();
  const { error } = await supabase.storage.from('avatars').upload(`${id}/avatar.jpg`, blob, { upsert: true, contentType: 'image/jpeg' });
  if (error) throw new Error(error.message);
  await q(supabase.from('profiles').update({ avatar_updated_at: new Date().toISOString() }).eq('id', id));
  return rpc('my_profile');
}

export async function deleteAvatar() {
  const id = await myId();
  await supabase.storage.from('avatars').remove([`${id}/avatar.jpg`]);
  await q(supabase.from('profiles').update({ avatar_updated_at: null }).eq('id', id));
  return rpc('my_profile');
}

const avatarLinks = new Map();   // user id and photo version -> { url, until }
/**
 * A short-lived link to someone's photo (the storage rules only allow yourself and your partners), or null. The version
 * changes with every upload, so a new photo is never served from the browser cache.
 */
export async function avatarUrl(user) {
  if (!user?.avatar_v) return null;
  const key = `${user.id}:${user.avatar_v}`;
  const known = avatarLinks.get(key);
  if (known && known.until > Date.now()) return known.url;
  const { data, error } = await supabase.storage.from('avatars').createSignedUrl(`${user.id}/avatar.jpg`, 3600);
  if (error) return null;
  avatarLinks.set(key, { url: data.signedUrl, until: Date.now() + 50 * 60000 });
  return data.signedUrl;
}

// ---- Reads -------------------------------------------------------------

/** The signed-in user's profile, every goal (newest first), every day plan and every badge earned. */
export async function snapshot() {
  const [user, goals, dayPlans, categories, journal, reviews, events, money, content, boards] = await Promise.all([
    rpc('my_profile'),
    all(() => supabase.from('goals').select(GOAL_COLUMNS).order('created_at', { ascending: false }).order('id', { ascending: false })),
    all(() => supabase.from('day_plans').select(PLAN_COLUMNS).order('plan_date').order('start_time', { nullsFirst: false }).order('id')),
    fetchCategories(),
    all(() => supabase.from('journal_entries').select('*').order('entry_date', { ascending: false }).order('id', { ascending: false })),
    all(() => supabase.from('reviews').select('id, goal_id, completion_percentage, reward_badge_tier, reviewed_at, goals(title)').neq('reward_badge_tier', 'NONE').order('id', { ascending: false })),
    // Calendar events (supabase/calendar_events.sql). If that part isn't set up yet, the rest still loads
    all(() => supabase.from('calendar_events').select(EVENT_COLUMNS).order('starts_on').order('id')).catch(() => []),
    // Money (supabase/money.sql). Same: if it isn't set up, Money says so and everything else still works
    getMoney().catch(() => EMPTY_MONEY),
    // The content planner (supabase/content.sql). null when it isn't set up
    all(() => supabase.from('content_items').select(CONTENT_COLUMNS).order('publish_on', { nullsFirst: false }).order('id')).catch(() => null),
    // Dashboards and quick notes (supabase/dashboards.sql). Empty when that part isn't set up
    getBoards().catch(() => EMPTY_BOARDS),
  ]);
  if (!user) throw Object.assign(new Error('Please sign in to continue.'), { auth: true });
  return {
    user,
    goals: goals.map(fromGoal),
    dayPlans: dayPlans.map(fromDayPlan),
    events: events.map(fromEvent),
    money,
    content: content ? content.map(fromContent) : null,
    boards,
    categories,   // built-in plus the user's own: [{ id, name, color, personal }]
    journal: journal.map(fromEntry),
    reviews: reviews.map((r) => ({
      id: r.id, goal_id: r.goal_id, goal_title: r.goals?.title, tier: Math.min(3, TIER_RANK[r.reward_badge_tier] ?? 0),
      pct: Number(r.completion_percentage), reviewed_at: r.reviewed_at,
    })),
  };
}

// ---- Dashboards, covers and quick notes (supabase/dashboards.sql) ------
// A dashboard: { id, board: 'home' | 'money' | 'area', categoryId, cover: 'preset:<id>' | 'photo:<path>' | null, coverY }.
// A quick note: { id, categoryId (null = the main Dashboard), body, done, created_at }.

export const EMPTY_BOARDS = { ready: false, list: [], notes: [] };
const fromBoard = (b) => ({ id: b.id, board: b.board, categoryId: b.category_id, cover: b.cover, coverY: b.cover_y, position: b.position });
const fromNote = (n) => ({ id: n.id, categoryId: n.category_id, body: n.body, done: n.done, created_at: n.created_at });
export async function getBoards() {
  const [list, notes] = await Promise.all([
    q(supabase.from('dashboards').select('id, board, category_id, cover, cover_y, position').order('position').order('id')),
    q(supabase.from('quick_notes').select('id, category_id, body, done, created_at').order('created_at', { ascending: false }).limit(300)),
  ]);
  return { ready: true, list: list.map(fromBoard), notes: notes.map(fromNote) };
}
/** Keeps a dashboard: board 'home' or 'money', or 'area' with a category id. Returns the boards. */
export async function addBoard(board, categoryId = null, fields = {}) {
  await q(supabase.from('dashboards').insert({ board, category_id: board === 'area' ? categoryId : null, cover: fields.cover ?? null, position: fields.position ?? Date.now() / 1e6 }));
  return getBoards();
}
/** { cover?, coverY? }. Returns the boards. */
export async function updateBoard(id, fields) {
  const set = {};
  if ('cover' in fields) set.cover = fields.cover || null;
  if ('coverY' in fields) set.cover_y = Math.max(0, Math.min(100, Math.round(fields.coverY)));
  await q(supabase.from('dashboards').update(set).eq('id', id));
  return getBoards();
}
/** Stops keeping an area's dashboard (its goals, plans and notes stay). Returns the boards. */
export async function removeBoard(id) {
  await q(supabase.from('dashboards').delete().eq('id', id));
  return getBoards();
}
/** Saves a photo for a cover: made at most 2000 pixels wide, as a JPEG. Returns 'photo:<path>'. */
export async function uploadCover(file) {
  const id = await myId();
  const { blob, mime } = await prepareChatPhoto(file, 2000);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) throw new Error('Use a JPG, PNG or WebP image.');
  const path = `${id}/${Date.now().toString(36)}.${mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'}`;
  const { error } = await supabase.storage.from('covers').upload(path, blob, { contentType: mime });
  if (error) throw new Error(/size|large/i.test(error.message) ? 'That photo is too large. Choose one under 5 MB.' : error.message);
  return `photo:${path}`;
}
/** Deletes a cover photo that is no longer used. */
export async function deleteCoverPhoto(cover) {
  if (cover?.startsWith('photo:')) await supabase.storage.from('covers').remove([cover.slice(6)]);
}
const coverLinks = new Map();   // path -> { url, until }
/** A short-lived link to one of your cover photos, or null. */
export async function coverUrl(cover) {
  if (!cover?.startsWith('photo:')) return null;
  const path = cover.slice(6);
  const known = coverLinks.get(path);
  if (known && known.until > Date.now()) return known.url;
  const { data, error } = await supabase.storage.from('covers').createSignedUrl(path, 3600);
  if (error) return null;
  coverLinks.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60000 });
  return data.signedUrl;
}
export async function addNote(categoryId, body) {
  const text = String(body ?? '').trim();
  if (!text) throw new Error('Write something first.');
  if (text.length > 500) throw new Error('A quick note is up to 500 characters.');
  await q(supabase.from('quick_notes').insert({ category_id: categoryId ?? null, body: text }));
  return getBoards();
}
export async function updateNote(id, fields) {
  const set = {};
  if ('body' in fields) set.body = String(fields.body).trim();
  if ('done' in fields) set.done = !!fields.done;
  await q(supabase.from('quick_notes').update(set).eq('id', id));
  return getBoards();
}
export async function deleteNote(id) {
  await q(supabase.from('quick_notes').delete().eq('id', id));
  return getBoards();
}

// ---- Calendar events (supabase/calendar_events.sql) --------------------

const EVENT_COLUMNS = 'id, title, starts_on, ends_on, start_time, end_time, repeat_rule, repeat_until, category_id, location, notes, remind_min, event_photos(id, path, caption, created_at)';
const fromEvent = (e) => ({
  id: e.id, title: e.title, start: e.starts_on, end: e.ends_on, startTime: e.start_time ? e.start_time.slice(0, 5) : null,
  endTime: e.end_time ? e.end_time.slice(0, 5) : null, repeat: e.repeat_rule, until: e.repeat_until, categoryId: e.category_id,
  location: e.location, notes: e.notes, remind: e.remind_min,
  photos: (e.event_photos ?? []).map((ph) => ({ id: ph.id, path: ph.path, caption: ph.caption, created_at: ph.created_at })).sort((a, b) => (a.created_at < b.created_at ? -1 : 1)),
});
const eventColumns = (f) => ({
  title: String(f.title ?? '').trim(), starts_on: f.start, ends_on: f.end ?? f.start, start_time: f.startTime || null, end_time: f.endTime || null,
  repeat_rule: f.repeat ?? 'NONE', repeat_until: f.until || null, category_id: f.categoryId ?? null, location: f.location || null,
  notes: f.notes || null, remind_min: f.remind ?? null,
});
/** { title, start, end, startTime, endTime, repeat, until, categoryId, location, notes, remind }. Returns the event. */
export async function createEvent(fields) {
  return fromEvent(await q(supabase.from('calendar_events').insert(eventColumns(fields)).select(EVENT_COLUMNS).single()));
}
export async function updateEvent(id, fields) {
  return fromEvent(await q(supabase.from('calendar_events').update(eventColumns(fields)).eq('id', id).select(EVENT_COLUMNS).single()));
}
export async function deleteEvent(id) {
  // Its photos' files first (the rows go with the event)
  const photos = await q(supabase.from('event_photos').select('path').eq('event_id', id)).catch(() => []);
  await q(supabase.from('calendar_events').delete().eq('id', id));
  if (photos?.length) await supabase.storage.from('memories').remove(photos.map((ph) => ph.path));
}

// ---- Photos on events, as memories (supabase/memories_areas.sql, part 22) ----
/** Adds a photo to an event: made at most 2000 pixels wide. Returns the event's photos. */
export async function addEventPhoto(eventId, file) {
  const id = await myId();
  const { blob, mime } = await prepareChatPhoto(file, 2000);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) throw new Error('Use a JPG, PNG or WebP image.');
  const path = `${id}/${eventId}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'}`;
  const { error } = await supabase.storage.from('memories').upload(path, blob, { contentType: mime });
  if (error) throw new Error(/size|large/i.test(error.message) ? 'That photo is too large. Choose one under 10 MB.' : error.message);
  try {
    await q(supabase.from('event_photos').insert({ event_id: eventId, path }));
  } catch (e) {
    await supabase.storage.from('memories').remove([path]);
    throw e;
  }
}
export async function deleteEventPhoto(photo) {
  await q(supabase.from('event_photos').delete().eq('id', photo.id));
  await supabase.storage.from('memories').remove([photo.path]);
}
export async function captionEventPhoto(id, caption) {
  await q(supabase.from('event_photos').update({ caption: String(caption ?? '').trim().slice(0, 200) || null }).eq('id', id));
}
/** A short-lived link to one of your event photos. */
export async function memoryUrl(path) {
  const known = coverLinks.get(`m:${path}`);
  if (known && known.until > Date.now()) return known.url;
  const { data, error } = await supabase.storage.from('memories').createSignedUrl(path, 3600);
  if (error) return null;
  coverLinks.set(`m:${path}`, { url: data.signedUrl, until: Date.now() + 50 * 60000 });
  return data.signedUrl;
}

// ---- Vision board (supabase/vision_board.sql) -----------------------------
// An item: { id, year, kind: 'photo' | 'words' | 'theme', body, path, categoryId, tone, position, createdAt }.
// Photos are kept in the private "memories" bucket, like event photos.

const VISION_COLUMNS = 'id, year, kind, body, path, category_id, tone, position, created_at';
const fromVision = (v) => ({ id: v.id, year: v.year, kind: v.kind, body: v.body, path: v.path, categoryId: v.category_id, tone: v.tone, position: v.position, createdAt: v.created_at });
const visionMissing = (e) => /vision_items|does not exist|Could not find/i.test(e?.message ?? '');
/** The items on one year's board, in the order they were pinned. { ready: false } when part 23 is not set up yet. */
export async function getVision(year) {
  const { data, error } = await supabase.from('vision_items').select(VISION_COLUMNS).eq('year', year).order('position').order('id');
  if (error) { if (visionMissing(error)) return { ready: false, items: [] }; throw new Error('Could not load your vision board. Check your connection.'); }
  return { ready: true, items: data.map(fromVision) };
}
/** Words or a word of the year. */
export async function addVisionText(year, kind, body, { categoryId = null, tone = 0 } = {}) {
  const text = String(body ?? '').trim();
  if (!text) throw new Error('Write something first.');
  const max = kind === 'letter' ? 4000 : 300;
  if (text.length > max) throw new Error(`Keep it to ${max} characters or fewer.`);
  return fromVision(await q(supabase.from('vision_items').insert({ year, kind, body: text, category_id: categoryId, tone, position: Date.now() / 1e6 }).select(VISION_COLUMNS).single()));
}
/** A photo pinned on the board, or (kind 'area', with categoryId) the photo for an area's tile. A new area photo
 *  takes the place of the old one (`replaces`), whose file is removed. */
export async function addVisionPhoto(year, file, { caption = '', categoryId = null, kind = 'photo', replaces = null } = {}) {
  const id = await myId();
  const { blob, mime } = await prepareChatPhoto(file, 2000);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) throw new Error('Use a JPG, PNG or WebP image.');
  const path = `${id}/vision-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'}`;
  const { error } = await supabase.storage.from('memories').upload(path, blob, { contentType: mime });
  if (error) throw new Error(/size|large/i.test(error.message) ? 'That photo is too large. Choose one under 10 MB.' : error.message);
  try {
    if (replaces) await deleteVision(replaces);
    return fromVision(await q(supabase.from('vision_items').insert({ year, kind, path, body: String(caption).trim().slice(0, 300) || null, category_id: categoryId, position: Date.now() / 1e6 }).select(VISION_COLUMNS).single()));
  } catch (e) {
    await supabase.storage.from('memories').remove([path]);
    throw e;
  }
}
/** { body?, categoryId?, tone? } */
export async function updateVision(id, fields) {
  const set = {};
  if ('body' in fields) set.body = String(fields.body ?? '').trim().slice(0, 4000) || null;
  if ('categoryId' in fields) set.category_id = fields.categoryId ?? null;
  if ('tone' in fields) set.tone = fields.tone;
  return fromVision(await q(supabase.from('vision_items').update(set).eq('id', id).select(VISION_COLUMNS).single()));
}
export async function deleteVision(item) {
  await q(supabase.from('vision_items').delete().eq('id', item.id));
  if (item.path) await supabase.storage.from('memories').remove([item.path]);
}

// ---- Money (supabase/money.sql) ----------------------------------------
// Amounts are typed in by hand. Nothing here ever talks to a bank or a mobile money provider.

export const EMPTY_MONEY = { ready: false, currency: 'GHS', tithe: { percent: null, since: null }, accounts: [], savings: [], tx: [], budgets: [] };
const num = (v) => (v === null || v === undefined ? null : Number(v));
const fromAccount = (a) => ({ id: a.id, name: a.name, kind: a.kind, opening: num(a.opening), archived: a.is_archived, createdAt: a.created_at });
const fromSavings = (s) => ({
  id: s.id, name: s.name, target: num(s.target), targetDate: s.target_date, goalId: s.goal_id, icon: s.icon, archived: s.is_archived, createdAt: s.created_at,
});
const fromTx = (t) => ({
  id: t.id, kind: t.kind, amount: num(t.amount), date: t.occurred_on, accountId: t.account_id, toAccountId: t.to_account_id,
  savingsId: t.savings_id, category: t.category, note: t.note, createdAt: t.created_at,
});
const fromBudget = (b) => ({ id: b.id, category: b.category, limit: num(b.monthly_limit) });
const TX_COLUMNS = 'id, kind, amount, occurred_on, account_id, to_account_id, savings_id, category, note, created_at';

/** Everything in Money for the signed-in person: { ready, currency, accounts, savings, tx, budgets }. */
export async function getMoney() {
  const [prefs, accounts, savings, tx, budgets] = await Promise.all([
    // The tithe columns come from money_tithe.sql (part 18); without them, Money still loads with the tracker off
    q(supabase.from('money_prefs').select('currency, tithe_percent, tithe_since').maybeSingle())
      .catch(() => q(supabase.from('money_prefs').select('currency').maybeSingle())),
    all(() => supabase.from('money_accounts').select('*').order('created_at').order('id')),
    all(() => supabase.from('money_savings').select('*').order('created_at').order('id')),
    all(() => supabase.from('money_tx').select(TX_COLUMNS).order('occurred_on', { ascending: false }).order('id', { ascending: false })),
    all(() => supabase.from('money_budgets').select('*').order('category')),
  ]);
  return {
    ready: true, currency: prefs?.currency ?? 'GHS',
    tithe: { percent: prefs?.tithe_percent == null ? null : Number(prefs.tithe_percent), since: prefs?.tithe_since ?? null },
    accounts: accounts.map(fromAccount), savings: savings.map(fromSavings), tx: tx.map(fromTx), budgets: budgets.map(fromBudget),
  };
}

const cleanAmount = (v, what = 'Amount') => {
  const n = Math.round(Number(String(v ?? '').replace(/,/g, '')) * 100) / 100;
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${what} must be more than zero.`);
  if (n >= 1e12) throw new Error(`${what} is too large.`);
  return n;
};
const nameOf = (v, max, what) => {
  const t = String(v ?? '').trim();
  if (!t) throw new Error(`Give the ${what} a name.`);
  if (t.length > max) throw new Error(`Keep the ${what} name to ${max} characters.`);
  return t;
};
const moneyErr = (e) => {
  if (/uq_money_accounts_name/.test(e.message)) return new Error('You already have an account with that name.');
  if (/uq_money_budgets_category/.test(e.message)) return new Error('That category already has a budget.');
  return e;
};
const mq = async (query) => { try { return await q(query); } catch (e) { throw moneyErr(e); } };

export async function setCurrency(code) {
  const currency = String(code ?? '').toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Pick a currency from the list.');
  await mq(supabase.from('money_prefs').upsert({ currency }, { onConflict: 'user_id' }));
}

/** Turn the tithe tracker on (percent 0.01 to 100, counting money in from `since`) or off (percent null). */
export async function setTithe({ percent, since }) {
  let p = null;
  if (percent !== null && percent !== undefined && percent !== '') {
    p = Math.round(Number(String(percent).replace('%', '')) * 100) / 100;
    if (!Number.isFinite(p) || p <= 0 || p > 100) throw new Error('The share must be between 0 and 100 percent.');
  }
  if (p !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(since ?? ''))) throw new Error('Choose the day to start counting from.');
  await mq(supabase.from('money_prefs').upsert({ tithe_percent: p, tithe_since: p === null ? null : since }, { onConflict: 'user_id' }));
}

const accountColumns = (f) => ({
  name: nameOf(f.name, 40, 'account'), kind: f.kind ?? 'CASH',
  opening: f.opening === '' || f.opening === undefined || f.opening === null ? 0 : Math.round(Number(f.opening) * 100) / 100,
  ...(f.archived === undefined ? {} : { is_archived: !!f.archived }),
});
/** { name, kind, opening } */
export async function createAccount(fields) {
  const row = accountColumns(fields);
  if (!Number.isFinite(row.opening)) throw new Error('Starting balance must be a number.');
  return fromAccount(await mq(supabase.from('money_accounts').insert(row).select('*').single()));
}
export async function updateAccount(id, fields) {
  const row = accountColumns(fields);
  if (!Number.isFinite(row.opening)) throw new Error('Starting balance must be a number.');
  return fromAccount(await mq(supabase.from('money_accounts').update(row).eq('id', id).select('*').single()));
}
export async function archiveAccount(id, archived) {
  await mq(supabase.from('money_accounts').update({ is_archived: archived }).eq('id', id));
}
/** Deletes the account and every transaction in or out of it. */
export async function deleteAccount(id) {
  await mq(supabase.from('money_accounts').delete().eq('id', id));
}

const txColumns = (f) => {
  const kind = f.kind;
  if (!['INCOME', 'EXPENSE', 'TRANSFER', 'SAVE', 'UNSAVE'].includes(kind)) throw new Error('Choose what kind of entry this is.');
  if (!f.accountId) throw new Error('Choose an account.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date ?? '')) throw new Error('Choose a date.');
  if (kind === 'TRANSFER' && (!f.toAccountId || String(f.toAccountId) === String(f.accountId))) throw new Error('Choose a different account to move the money to.');
  if ((kind === 'SAVE' || kind === 'UNSAVE') && !f.savingsId) throw new Error('Choose a savings goal.');
  const note = String(f.note ?? '').trim();
  if (note.length > 200) throw new Error('Keep the note to 200 characters.');
  const category = kind === 'INCOME' || kind === 'EXPENSE' ? String(f.category ?? '').trim() || 'Other' : null;
  if (category && category.length > 40) throw new Error('Keep the category to 40 characters.');
  return {
    kind, amount: cleanAmount(f.amount), occurred_on: f.date, account_id: Number(f.accountId),
    to_account_id: kind === 'TRANSFER' ? Number(f.toAccountId) : null,
    savings_id: kind === 'SAVE' || kind === 'UNSAVE' ? Number(f.savingsId) : null,
    category, note: note || null,
  };
};
/** { kind, amount, date, accountId, toAccountId, savingsId, category, note } */
export async function createTx(fields) {
  return fromTx(await mq(supabase.from('money_tx').insert(txColumns(fields)).select(TX_COLUMNS).single()));
}
export async function updateTx(id, fields) {
  return fromTx(await mq(supabase.from('money_tx').update(txColumns(fields)).eq('id', id).select(TX_COLUMNS).single()));
}
export async function deleteTx(id) {
  await mq(supabase.from('money_tx').delete().eq('id', id));
}

const savingsColumns = (f) => ({
  name: nameOf(f.name, 80, 'savings goal'), target: cleanAmount(f.target, 'Target'), target_date: f.targetDate || null,
  goal_id: f.goalId ? Number(f.goalId) : null, icon: f.icon || null,
  ...(f.archived === undefined ? {} : { is_archived: !!f.archived }),
});
/** { name, target, targetDate, goalId, icon } */
export async function createSavings(fields) {
  return fromSavings(await mq(supabase.from('money_savings').insert(savingsColumns(fields)).select('*').single()));
}
export async function updateSavings(id, fields) {
  return fromSavings(await mq(supabase.from('money_savings').update(savingsColumns(fields)).eq('id', id).select('*').single()));
}
/** Deletes the savings goal and its "put in" and "take out" entries, so the money shows back in the accounts. */
export async function deleteSavings(id) {
  await mq(supabase.from('money_savings').delete().eq('id', id));
}

/** { category, limit } */
export async function saveBudget(id, fields) {
  const row = { category: nameOf(fields.category, 40, 'category'), monthly_limit: cleanAmount(fields.limit, 'Monthly limit') };
  const query = id ? supabase.from('money_budgets').update(row).eq('id', id) : supabase.from('money_budgets').insert(row);
  return fromBudget(await mq(query.select('*').single()));
}
export async function deleteBudget(id) {
  await mq(supabase.from('money_budgets').delete().eq('id', id));
}

// ---- Content planner (supabase/content.sql) ----------------------------

const CONTENT_COLUMNS = 'id, title, stage, platform, format, publish_on, publish_time, pillar, script, caption, hashtags, notes, link, goal_id, posted_on, views, likes, comments, shares, saves, created_at, updated_at';
const STAT_KEYS = ['views', 'likes', 'comments', 'shares', 'saves'];
const fromContent = (c) => ({
  id: c.id, title: c.title, stage: c.stage, platform: c.platform, format: c.format, date: c.publish_on,
  time: c.publish_time ? c.publish_time.slice(0, 5) : null, pillar: c.pillar, script: c.script ?? '', caption: c.caption ?? '',
  hashtags: c.hashtags ?? '', notes: c.notes ?? '', link: c.link, goalId: c.goal_id, postedOn: c.posted_on,
  views: c.views, likes: c.likes, comments: c.comments, shares: c.shares, saves: c.saves, createdAt: c.created_at, updatedAt: c.updated_at,
});
/** Only the fields given are written: { title, stage, platform, format, date, time, pillar, script, caption, hashtags, notes, link, goalId, postedOn, views, ... } */
const contentColumns = (f) => {
  const row = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(f, k);
  if (has('title')) {
    const t = String(f.title ?? '').trim();
    if (!t) throw new Error('Give it a title.');
    if (t.length > 200) throw new Error('Keep the title to 200 characters.');
    row.title = t;
  }
  for (const [k, col] of [['stage', 'stage'], ['platform', 'platform'], ['format', 'format'], ['pillar', 'pillar'], ['script', 'script'], ['caption', 'caption'], ['hashtags', 'hashtags'], ['notes', 'notes']]) {
    if (has(k)) row[col] = f[k] === '' ? null : f[k];
  }
  if (has('date')) row.publish_on = f.date || null;
  if (has('time')) row.publish_time = f.time || null;
  if (row.publish_on === null && !has('time')) row.publish_time = null;   // no day, no time
  if (has('link')) {
    const l = String(f.link ?? '').trim();
    if (l && !/^https?:\/\//i.test(l)) throw new Error('The link should start with https://');
    row.link = l || null;
  }
  if (has('goalId')) row.goal_id = f.goalId ? Number(f.goalId) : null;
  if (has('postedOn')) row.posted_on = f.postedOn || null;
  for (const k of STAT_KEYS) {
    if (!has(k)) continue;
    const v = f[k] === '' || f[k] === null || f[k] === undefined ? null : Math.round(Number(String(f[k]).replace(/,/g, '')));
    if (v !== null && (!Number.isFinite(v) || v < 0)) throw new Error('Results must be whole numbers, 0 or more.');
    row[k] = v;
  }
  return row;
};
export async function getContent() {
  return (await all(() => supabase.from('content_items').select(CONTENT_COLUMNS).order('publish_on', { nullsFirst: false }).order('id'))).map(fromContent);
}
export async function createContent(fields) {
  return fromContent(await q(supabase.from('content_items').insert(contentColumns({ title: '', ...fields })).select(CONTENT_COLUMNS).single()));
}
export async function updateContent(id, fields) {
  return fromContent(await q(supabase.from('content_items').update(contentColumns(fields)).eq('id', id).select(CONTENT_COLUMNS).single()));
}
export async function deleteContent(id) {
  await q(supabase.from('content_items').delete().eq('id', id));
}

/**
 * AI drafts from the content-ai Edge Function (Claude; the key stays on the server). body: { type: 'status' } or
 * { mode: 'ideas' | 'draft', topic, platform, limit, tags, format, pillar, audience, tone, title, script, caption, count }.
 * Returns { configured, ideas: [{ title, hook, script, caption, hashtags }] }. Throws with .notConfigured when no key is set.
 */
export async function contentAi(body) {
  const { data, error } = await supabase.functions.invoke('content-ai', { body });
  if (!error) return data;
  let payload = null;
  try { payload = await error.context.json(); } catch { /* not JSON: the function was not reached */ }
  throw Object.assign(new Error(payload?.error || UNREACHABLE), { notConfigured: payload?.configured === false, status: error.context?.status });
}

// ---- Goals -------------------------------------------------------------

const checkGoalText = (title, quote) => {
  if (!title || title.length > 255) throw new Error('Title is required and must be 255 characters or fewer.');
  if (quote && quote.length > 500) throw new Error('Quote must be 500 characters or fewer.');
};

export async function createGoal(input) {
  const title = (input.title ?? '').trim();
  checkGoalText(title, input.quote);
  const tasks = (input.tasks ?? []).map((t) => t.trim()).filter(Boolean);   // the goal's plans, in order
  if (tasks.some((t) => t.length > 500)) throw new Error('Each plan must be 500 characters or fewer.');
  const id = await rpc('create_goal', {
    p_goal: {
      title, category_id: input.category_id || null, priority: input.priority, timeframe: input.timeframe,
      due_date: input.due_date || null, quote: input.quote || null, kind: input.kind === 'project' ? 'project' : 'goal',
    },
    p_tasks: tasks,
  });
  if (input.share_with?.length) await rpc('share_goal', { p_goal: id, p_partners: input.share_with });
  return fetchGoal(id);
}

/** Archives a goal, or restores an archived one (back to COMPLETED if every task was done). */
export async function setGoalStatus(goalId, status) {
  await q(supabase.from('goals').update({ status }).eq('id', goalId).in('status', status === 'ACTIVE' ? ['ARCHIVED'] : ['ACTIVE', 'COMPLETED', 'ARCHIVED']));
  return fetchGoal(goalId);
}

// ---- Tasks -------------------------------------------------------------

export async function setTaskDone(_goalId, taskId, done) {
  // `streak` is only set when a task was finished: { count, best, freezes, events: [freeze_used | freeze_earned | reset] }
  return rpc('set_task_done', { p_task: taskId, p_done: !!done });
}

/**
 * Applies several changes at once, all or nothing. Each action is one of
 *   { kind: 'plan', id, op: 'move', to: 'YYYY-MM-DD' }                (a one-off day plan)
 *   { kind: 'plan', id, op: 'skip' | 'unskip' }                       (let a missed day plan go, or bring it back)
 *   { kind: 'goal', id, op: 'move', to: 'YYYY-MM-DD' | null }         (a goal's due date)
 *   { kind: 'goal', id, op: 'archive' | 'restore' }
 */
export async function reschedule(actions) {
  await rpc('reschedule', { p_actions: actions });
}

export async function addTask(goalId, text, extra = {}) {
  const task_description = text.trim();
  if (!task_description || task_description.length > 500) throw new Error('A plan is 1 to 500 characters.');
  await q(supabase.from('sub_plans').insert({ goal_id: goalId, task_description, ...taskColumns(extra) }));
}

// A task's project fields as columns; only the ones given
const taskColumns = (f) => {
  const c = {};
  if ('text' in f) c.task_description = String(f.text).trim();
  if ('stage' in f) c.stage = f.stage;
  if ('priority' in f) c.priority = f.priority || null;
  if ('due' in f) c.due_date = f.due || null;
  if ('milestone' in f) c.is_milestone = !!f.milestone;
  if ('parentId' in f) c.parent_id = f.parentId || null;
  if ('estimate' in f) c.estimate_min = f.estimate ?? null;
  return c;
};

/** Changes a task: any of { text, stage, priority, due, milestone, parentId, estimate }. Ticking it done goes through setTaskDone. */
export async function updateTask(taskId, fields) {
  const c = taskColumns(fields);
  if ('task_description' in c && (!c.task_description || c.task_description.length > 500)) throw new Error('A task is 1 to 500 characters.');
  await q(supabase.from('sub_plans').update(c).eq('id', taskId));
}

// ---- Day plans ---------------------------------------------------------

/** The request's fields as table columns, checked. */
function planColumns(f) {
  const out = {};
  if ('title' in f) {
    out.title = String(f.title).trim();
    if (!out.title || out.title.length > 255) throw new Error('A plan needs a name of 255 characters or fewer.');
  }
  if ('date' in f) out.plan_date = f.date;
  if ('start' in f) {
    if (f.start && !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.start)) throw new Error('The start time must look like 14:30.');
    out.start_time = f.start ? `${f.start}:00` : null;
  }
  if ('minutes' in f) {
    if (f.minutes !== null && f.minutes !== '' && !(f.minutes >= 5 && f.minutes <= 720)) throw new Error('A time estimate must be between 5 minutes and 12 hours.');
    out.duration_min = f.minutes === '' ? null : f.minutes;
  }
  if ('repeat' in f) out.repeat_rule = String(f.repeat).toUpperCase();
  if ('days' in f) out.repeat_days = maskFromDays(f.days);
  if ('until' in f) out.repeat_until = f.until || null;
  if ('private' in f) out.is_private = !!f.private;
  if ('icon' in f) out.icon = f.icon ? String(f.icon).slice(0, 16) : null;
  if ('perWeek' in f) {
    if (f.perWeek != null && !(Number.isInteger(f.perWeek) && f.perWeek >= 1 && f.perWeek <= 7)) throw new Error('Choose between 1 and 7 times a week.');
    out.per_week = f.perWeek ?? null;
  }
  if ('doseTimes' in f) {
    const times = f.doseTimes?.length ? [...new Set(f.doseTimes)].sort() : null;
    if (times && (times.length > 24 || times.some((x) => !/^\d{2}:\d{2}$/.test(x)))) throw new Error('Pick up to 24 times, like 07:00.');
    out.dose_times = times;
  }
  if ('areaIds' in f) {
    const ids = [...new Set((f.areaIds ?? []).map(Number).filter(Boolean))];
    if (ids.length > 5) throw new Error('A plan can be in up to 5 areas.');
    out.area_ids = ids;
  } else if ('categoryId' in f) out.area_ids = f.categoryId ? [Number(f.categoryId)] : [];
  if ('doseLabel' in f) out.dose_label = String(f.doseLabel ?? '').trim().slice(0, 30) || null;
  return out;
}

/** { title, date, start?, minutes?, repeat?, days?, until?, kind?, icon?, perWeek? }. Returns the new plan. */
export async function createDayPlan(fields) {
  if (!fields.date) throw new Error('Pick the day for this plan.');
  const cols = planColumns({ title: '', ...fields });
  if (fields.kind === 'habit') cols.kind = 'habit';   // set once, when it is made
  const row = await q(supabase.from('day_plans').insert(cols).select('id').single());
  return fetchDayPlan(row.id);
}
/** Any of the create fields. Returns the updated plan. */
export async function updateDayPlan(id, fields) {
  await q(supabase.from('day_plans').update(planColumns(fields)).eq('id', id));
  return fetchDayPlan(id);
}
/** Marks one day of a plan DONE or SKIPPED, or null to undo it. `streak` is set when a plan was finished. */
export async function markDayPlan(id, date, state) {
  const r = await rpc('mark_day_plan', { p_id: id, p_date: date, p_state: state });
  return { plan: await fetchDayPlan(id), streak: r.streak };
}
/** Ticks (done true) or unticks one dose of a habit on a day. Returns { plan, done, total, streak }. */
export async function markDose(id, date, slot, done) {
  const r = await rpc('mark_dose', { p_id: id, p_date: date, p_slot: slot, p_done: !!done });
  return { plan: await fetchDayPlan(id), done: r.done, total: r.total, streak: r.streak };
}
/** Deletes the plan and every day of it. */
export async function deleteDayPlan(id) {
  await q(supabase.from('day_plans').delete().eq('id', id));
}

/**
 * Saves a planned week, all or nothing: `monday` (YYYY-MM-DD), up to 3 focus goal ids, and day plans for goals' plans
 * ([{ title, date, minutes, sub_plan_id }]). Returns how many day plans were added.
 */
export async function planWeek(monday, focus, plans) {
  return rpc('plan_week', { p_week: monday, p_focus: focus, p_plans: plans });
}

/** Changes a goal: any of { title, category_id, priority, timeframe, due_date, quote }. */
export async function updateGoal(goalId, fields) {
  const set = { ...fields };
  if ('title' in set) set.title = String(set.title).trim();
  if ('quote' in set) set.quote = String(set.quote ?? '').trim() || null;
  if ('due_date' in set && !set.due_date) delete set.due_date;
  checkGoalText('title' in set ? set.title : 'x', set.quote);
  await q(supabase.from('goals').update(set).eq('id', goalId));
  return fetchGoal(goalId);
}
/** How long one of a goal's plans takes, in minutes (5 to 720), or null when not known. */
export async function setTaskEstimate(taskId, minutes) {
  if (minutes !== null && minutes !== '' && !(minutes >= 5 && minutes <= 720)) throw new Error('A time estimate must be between 5 minutes and 12 hours.');
  await q(supabase.from('sub_plans').update({ estimate_min: minutes === '' ? null : minutes }).eq('id', taskId));
}
/** Renames one of a goal's plans. */
export async function renameTask(taskId, text) {
  const task_description = text.trim();
  if (!task_description || task_description.length > 500) throw new Error('A plan is 1 to 500 characters.');
  await q(supabase.from('sub_plans').update({ task_description }).eq('id', taskId));
}

// ---- Personal categories -------------------------------------------------

/** Each returns { categories } (the full list); create also returns the new id. */
export async function createCategory(name, color) {
  const row = await q(supabase.from('categories').insert({ name, color_code: color }).select('id').single());
  return { id: row.id, categories: await fetchCategories() };
}
export async function updateCategory(id, fields) {
  const set = {};
  if ('name' in fields) set.name = fields.name;
  if ('color' in fields) set.color_code = fields.color;
  await q(supabase.from('categories').update(set).eq('id', id));
  return { categories: await fetchCategories() };
}
export async function deleteCategory(id) {
  await rpc('delete_category', { p_id: id });
  return { categories: await fetchCategories() };
}

// ---- Journal (private) -----------------------------------------------------

const PROMPT_KEYS = ['went', 'ups', 'downs', 'how', 'lessons', 'wins', 'challenges', 'next', 'win', 'blocker'];
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/**
 * Saves a NOTE, a REVIEW of a period or a GOAL reflection, and returns the saved entry. A goal has one reflection and a
 * period one review: saving another updates that one.
 */
export async function saveJournal(entry) {
  const kind = String(entry.kind ?? 'NOTE').toUpperCase();
  const title = String(entry.title ?? '').trim();
  const body = String(entry.body ?? '').trim();
  if (title.length > 150) throw new Error('A title is 150 characters or fewer.');
  if (body.length > 20000) throw new Error('An entry is 20 000 characters or fewer.');
  const answers = {};
  for (const [k, v] of Object.entries(entry.answers ?? {})) {
    const text = String(v ?? '').trim();
    if (!PROMPT_KEYS.includes(k) || !text) continue;
    if (text.length > 5000) throw new Error('Each answer is 5000 characters or fewer.');
    answers[k] = text;
  }
  if (!body && !title && !Object.keys(answers).length) throw new Error('Write something first.');

  const row = {
    kind, entry_date: entry.date || todayKey(), title: title || null, body: body || null, answers: Object.keys(answers).length ? answers : null,
    mood: entry.mood || null, period: kind === 'REVIEW' ? entry.period : null, period_key: kind === 'REVIEW' ? entry.period_key : null, goal_id: kind === 'GOAL' ? entry.goal_id : null,
  };
  // Which entry to update: the one named, or the existing reflection for this goal / period
  let id = entry.id || null;
  if (!id && kind === 'GOAL') id = (await q(supabase.from('journal_entries').select('id').eq('kind', 'GOAL').eq('goal_id', row.goal_id).maybeSingle()))?.id;
  if (!id && kind === 'REVIEW') id = (await q(supabase.from('journal_entries').select('id').eq('kind', 'REVIEW').eq('period', row.period).eq('period_key', row.period_key).maybeSingle()))?.id;
  const write = id ? supabase.from('journal_entries').update(row).eq('id', id) : supabase.from('journal_entries').insert(row);
  return fromEntry(await q(write.select('*').single()));
}
export async function deleteJournal(id) {
  await q(supabase.from('journal_entries').delete().eq('id', id));
}

/** Deletes a goal for good, with its plans and badges. */
export async function deleteGoal(goalId) {
  await q(supabase.from('goals').delete().eq('id', goalId));
}
/** Removes one plan from a goal. Returns the goal's new status (it can become COMPLETED when the rest are done). */
export async function deleteTask(taskId) {
  const [task] = await q(supabase.from('sub_plans').delete().eq('id', taskId).select('goal_id'));
  if (!task) throw new Error('Plan not found.');
  const goal = await q(supabase.from('goals').select('status').eq('id', task.goal_id).single());
  return { goal_id: task.goal_id, goal_status: goal.status };
}

/** Who can see a goal: the full list of partner (partnership) ids, or [] to keep it to yourself. */
export async function shareGoal(goalId, partnerIds) {
  await rpc('share_goal', { p_goal: goalId, p_partners: partnerIds });
  return fetchGoal(goalId);
}

// ---- Accountability partners -------------------------------------------

/** { partners: [{ id, partner, unread, last, chat_streak }], incoming: [{ id, from }], outgoing: [{ id, email }], message? } */
export async function getPartners() {
  return withPrefs(await rpc('partners_payload'));
}

/**
 * Adds your own choices for each partner: the nickname you gave them (shown everywhere in place of their name;
 * `partner.real_name` keeps theirs; only you see it) and the chat wallpaper, which both partners share: whoever
 * changes it changes it for both.
 */
async function withPrefs(r) {
  if (!r?.partners?.length) return r;
  const [{ data }, { data: walls }] = await Promise.all([
    supabase.from('partner_prefs').select('partnership_id, nickname'),
    supabase.from('chat_wallpapers').select('partnership_id, wallpaper, set_by'),
  ]);
  const prefs = new Map((data ?? []).map((p) => [p.partnership_id, p]));
  const wall = new Map((walls ?? []).map((w) => [w.partnership_id, w]));
  r.partners = r.partners.map((p) => {
    const mine = prefs.get(p.id);
    return { ...p, nickname: mine?.nickname ?? null, wallpaper: wall.get(p.id)?.wallpaper ?? null,
      partner: { ...p.partner, real_name: p.partner.display_name, display_name: mine?.nickname || p.partner.display_name } };
  });
  return r;
}

/** The chat's shared wallpaper: { wallpaper, set_by } (wallpaper null = plain). */
export async function getChatWallpaper(partnershipId) {
  const rows = await q(supabase.from('chat_wallpapers').select('wallpaper, set_by').eq('partnership_id', partnershipId));
  return rows?.[0] ?? { wallpaper: null, set_by: null };
}

/** Sets the chat wallpaper for both partners (null = plain). */
export async function setChatWallpaper(partnershipId, wallpaper) {
  const updated = await q(supabase.from('chat_wallpapers').update({ wallpaper }).eq('partnership_id', partnershipId).select('partnership_id'));
  if (!updated?.length) await q(supabase.from('chat_wallpapers').insert({ partnership_id: partnershipId, wallpaper }));
}

/** Saves your nickname for a partner ({ nickname }; empty clears). */
export async function setPartnerPrefs(partnershipId, fields) {
  const row = { partnership_id: partnershipId };
  if ('nickname' in fields) {
    const nick = String(fields.nickname ?? '').trim();
    if (nick.length > 40) throw new Error('Keep the nickname to 40 characters.');
    row.nickname = nick || null;
  }
  if ('wallpaper' in fields) row.wallpaper = fields.wallpaper;
  // Change your row if you have one, otherwise add it. (An upsert would also rewrite the ids, which is not allowed.)
  const { partnership_id: _pid, ...changes } = row;
  const updated = await q(supabase.from('partner_prefs').update(changes).eq('partnership_id', partnershipId).select('partnership_id'));
  if (!updated?.length) await q(supabase.from('partner_prefs').insert(row));
}

/** Uploads a photo to use as your chat wallpaper with a partner. Returns the value to save ('photo:<path>'). */
export async function uploadWallpaper(partnershipId, file) {
  // Any photo from the camera roll is fine (an iPhone's HEIC too, where the browser can open it): it is saved again as a JPEG
  if (file.type && !file.type.startsWith('image/')) throw new Error('Choose a photo.');
  if (file.size > 15 * 1024 * 1024) throw new Error('That photo is over 15 MB.');
  const photo = await prepareChatPhoto(file);
  const path = `${partnershipId}/wallpaper-${crypto.randomUUID().slice(0, 12)}.${photo.mime === 'image/gif' ? 'gif' : 'jpg'}`;
  const { error } = await supabase.storage.from('chat-media').upload(path, photo.blob, { contentType: photo.mime });
  if (error) throw new Error('The photo could not be uploaded. Try again.');
  return `photo:${path}`;
}

/** Deletes a wallpaper photo that is no longer used. */
export async function removeWallpaperPhoto(value) {
  if (!value?.startsWith('photo:')) return;
  await supabase.storage.from('chat-media').remove([value.slice(6)]);
}

/** A link to a wallpaper photo, valid for a few hours, or null. */
export async function wallpaperUrl(value) {
  if (!value?.startsWith('photo:')) return null;
  const { data } = await supabase.storage.from('chat-media').createSignedUrl(value.slice(6), 6 * 3600);
  return data?.signedUrl ?? null;
}

/** Deletes a partnership's chat photos and videos (the rows go with the partnership itself). */
async function deleteChatFiles(partnershipId) {
  const { data } = await supabase.storage.from('chat-media').list(String(partnershipId), { limit: 1000 });
  if (data?.length) await supabase.storage.from('chat-media').remove(data.map((f) => `${partnershipId}/${f.name}`));
}

const inviteMessage = (email, r) => (r.emailed ? `Invite emailed to ${email}. They accept it from the link, or in Partners when they sign in.`
  : r.mail_configured === false ? `Invite saved. Email is not set up yet, so tell ${email} to sign up to Daylo with that email and accept it in Partners.`
  : `Invite saved, but the email could not be sent. Try "Email again" in a while, or tell ${email} to sign in to Daylo to accept it.`);

/**
 * action: invite (with email), resend (with id and email), accept, decline or remove (with id),
 * share (with id, goals, day_plans). Returns the same shape as getPartners().
 */
export async function partnerAction(action, fields) {
  return withPrefs(await partnerActionRaw(action, fields));
}
async function partnerActionRaw(action, fields) {
  if (action === 'invite') {
    const r = await rpc('invite_partner', { p_email: fields.email });
    if (!r.invite_id) return r;   // they had already invited you, so you are partners now
    const sent = await notify('invite', { id: r.invite_id }).catch(() => ({ emailed: false }));
    return { ...r, message: inviteMessage(fields.email.trim().toLowerCase(), sent) };
  }
  if (action === 'resend') {
    const sent = await notify('invite', { id: fields.id, again: true });
    return { ...(await rpc('partners_payload')), message: inviteMessage(fields.email, sent) };
  }
  if (action === 'accept') {
    const r = await rpc('accept_partner', { p_id: fields.id });
    notify('accepted', { id: fields.id }).catch(() => {});   // the inviter's email never holds this up
    return r;
  }
  if (action === 'share') return rpc('set_partner_shares', { p_id: fields.id, p_goals: fields.goals ?? [], p_day_plans: !!fields.day_plans });
  if (action === 'remove') await deleteChatFiles(fields.id).catch(() => {});
  if (action === 'remove' || action === 'decline') return rpc('drop_partner', { p_id: fields.id });
  throw new Error('Unknown action.');
}
/** What a partner shares: { partner, date, goals: [{ ..., plans }], today: [...], scoreboard: { me, them } }. */
export async function getPartnerView(partnershipId) {
  return rpc('partner_view', { p_id: partnershipId });
}

// ---- Together: shared goals and the weekly challenge -----------------------
// Each call returns the whole Together view: { week_start, today, goals: [{ id, title, emoji, why, timeframe, due_date,
// status, started_by_me, plans: [{ id, text, who: TOGETHER | EACH | ME | THEM, me_done, them_done, done }] }],
// challenge: { kind, target, title, text, me, them, won, days, me_days, them_days, set_by_me } | null,
// history: [{ week_start, text, won }], wins, win_streak }. A change that says so in the chat also pushes it to the partner.

const tellPartner = (r) => { if (r?.message_id) notify('message', { id: r.message_id }).catch(() => {}); return r; };

// ---- Goal pages ----------------------------------------------------------
// A page's notes are blocks: [{ id, type: p | h | todo | bullet | quote | callout | divider, text, done }]

/** Thrown when the goal pages part of the database has not been set up yet (supabase/goal_pages.sql). */
const pagesMissing = (error) => /goal_pages|team_goal_page|save_team_page|team_goal_comment|does not exist|Could not find/i.test(error?.message ?? '');
export class PagesNotReady extends Error { constructor() { super('Notes are not switched on yet.'); this.notReady = true; } }

/** Your own goal's page: { why, blocks, updated_at } (empty when nothing was written yet). */
export async function getGoalPage(goalId) {
  const { data, error } = await supabase.from('goal_pages').select('why, blocks, updated_at').eq('goal_id', goalId).maybeSingle();
  if (error) throw pagesMissing(error) ? new PagesNotReady() : new Error('The page could not be loaded. Try again.');
  return data ?? { why: '', blocks: [], updated_at: null };
}

/** Saves your goal's page ({ why?, blocks? }). */
export async function saveGoalPage(goalId, fields) {
  const changes = {};
  if ('why' in fields) changes.why = (fields.why ?? '').slice(0, 2000) || null;
  if ('blocks' in fields) changes.blocks = fields.blocks;
  const { data, error } = await supabase.from('goal_pages').update(changes).eq('goal_id', goalId).select('updated_at');
  if (error) throw pagesMissing(error) ? new PagesNotReady() : new Error('Could not save. Check your connection.');
  if (data?.length) return data[0];
  const ins = await supabase.from('goal_pages').insert({ goal_id: goalId, ...changes }).select('updated_at').single();
  if (ins.error) throw pagesMissing(ins.error) ? new PagesNotReady() : new Error('Could not save. Check your connection.');
  return ins.data;
}

// ---- Pages (supabase/pages.sql) -------------------------------------------
// Your own nested pages. Content uses the same block format as goal pages. Saving sends the version it started
// from, so an edit made on another device is never overwritten without asking.

const PAGE_LIST = 'id, parent_id, position, title, icon, is_favourite, favourite_pos, deleted_at, deleted_with, updated_at';
const PAGE_FULL = 'id, parent_id, position, title, icon, blocks, mode, version, deleted_at, deleted_with, updated_at';
const pageErr = (error, status) => (/relation "?public\.pages|Could not find the table|page_refs|page_versions/i.test(error?.message ?? '') ? new PagesNotReady() : toError(error, status));
async function pq(query) {
  const { data, error, status } = await query;
  if (error) throw pageErr(error, status);
  return data;
}

/** Every one of your pages (live and in the trash), without their content: for the tree and the trash. */
export async function listPages() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const page = await pq(supabase.from('pages').select(PAGE_LIST).order('id').range(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

/** One page with its content and version. */
export async function getPage(id) {
  const p = await pq(supabase.from('pages').select(PAGE_FULL).eq('id', id).maybeSingle());
  if (!p) throw new Error('This page is no longer here.');
  return { ...p, blocks: Array.isArray(p.blocks) ? p.blocks : [], mode: p.mode === 'document' ? 'document' : 'blocks' };
}

/** A new page: { parent_id?, position, title?, icon?, blocks?, mode? }. Returns its list row. */
export async function createPage({ parent_id = null, position = 0, title = '', icon = null, blocks = [], mode = 'blocks' } = {}) {
  return pq(supabase.from('pages').insert({ parent_id, position, title: title.slice(0, 255), icon, blocks, mode: mode === 'document' ? 'document' : 'blocks' }).select(PAGE_LIST).single());
}

/**
 * Saves { title?, icon?, blocks?, mode? } if the page is still at `version`. Returns { version, updated_at }, or
 * { conflict: true } when it was changed somewhere else first (or moved to the trash).
 */
export async function savePage(id, fields, version) {
  const changes = {};
  if ('title' in fields) changes.title = String(fields.title ?? '').slice(0, 255);
  if ('icon' in fields) changes.icon = fields.icon || null;
  if ('blocks' in fields) changes.blocks = fields.blocks;
  if ('mode' in fields) changes.mode = fields.mode === 'document' ? 'document' : 'blocks';
  const rows = await pq(supabase.from('pages').update(changes).eq('id', id).eq('version', version).select('version, updated_at'));
  return rows?.length ? rows[0] : { conflict: true };
}

const pagesRpc = (name, args) => pq(supabase.rpc(name, args));
/** Stars or unstars a page. Returns { is_favourite, favourite_pos } (a new star goes last). Doesn't change its version. */
export async function setFavourite(id, on) {
  return pq(supabase.from('pages').update({ is_favourite: !!on }).eq('id', id).select('is_favourite, favourite_pos').single());
}
/**
 * Searches your live pages by title and text (words match from their start). Returns
 * [{ id, title, icon, parent_id, snippet }]; the snippet marks matches with << and >> (show it as plain text).
 */
export async function searchPages(query, limit = 12) {
  if (!String(query ?? '').trim()) return [];
  const rows = await pagesRpc('search_pages', { p_query: String(query).slice(0, 200), p_limit: limit });
  return (rows ?? []).filter((r) => !r.is_template);
}
/** Moves a page under another (null = top level) at `position`. The database refuses loops and over-deep nesting. */
export const movePage = (id, parentId, position) => pagesRpc('move_page', { p_id: id, p_parent: parentId, p_position: position });
/** "Keep mine" after a conflict: the newer copy is kept in the history first. Returns the new version. */
export const overwritePage = (id, title, blocks) => pagesRpc('overwrite_page', { p_id: id, p_title: title, p_blocks: blocks });
/** Moves a page and its sub-pages to the trash. Returns how many pages went. */
export const trashPage = (id) => pagesRpc('trash_page', { p_id: id });
/** Brings a page back from the trash: { restored, placement: 'original' | 'top-level' | 'parent-gone' }. */
export const restorePage = (id, withParent = true) => pagesRpc('restore_page', { p_id: id, p_with_parent: withParent });
/** Deletes a trash entry for good. Returns how many pages were deleted. */
export const purgePage = (id) => pagesRpc('purge_page', { p_id: id });

const pageRpc = async (name, args) => {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw pagesMissing(error) ? new PagesNotReady() : new Error(error.message || 'Something went wrong. Try again.');
  return data;
};
/** A shared goal's page: { goal, partnership_id, notes: { blocks, updated_at, updated_by_me }, comments, activity }. */
export const getTeamGoalPage = (teamGoalId) => pageRpc('team_goal_page', { p_goal: teamGoalId });
/** Saves the shared notes; returns { conflict, updated_at } or, when the partner saved first, { conflict: true, blocks }. */
export const saveTeamPage = (teamGoalId, blocks, expected) => pageRpc('save_team_page', { p_goal: teamGoalId, p_blocks: blocks, p_expected: expected });
export const addTeamComment = async (teamGoalId, body, planId = null) => tellPartner(await pageRpc('add_team_comment', { p_goal: teamGoalId, p_body: body, p_plan: planId }));
export const deleteTeamComment = (commentId) => pageRpc('delete_team_comment', { p_id: commentId });
export const REACTIONS = ['👍', '❤️', '🎉', '😂', '🙏', '🔥'];
/** Adds your reaction to a comment, or takes it away. Returns the page. */
export const reactToComment = (commentId, emoji) => pageRpc('react_to_comment', { p_comment: commentId, p_emoji: emoji });

/**
 * Joins a shared goal page's private live channel (only its two partners may): who else is on the page and which
 * block they are editing, and a nudge the moment something changes. Returns { focus(blockId), changed(), leave() }.
 * When live updates are not available, nothing breaks: the page still refreshes every few seconds.
 */
export function liveTeamGoal(teamGoalId, me, { onPeople, onChange }) {
  const ch = supabase.channel(`team-goal:${teamGoalId}`, { config: { private: true, presence: { key: me.id } } });
  let state = { name: me.name, block: null };
  let joined = false;
  ch.on('presence', { event: 'sync' }, () => {
    const all = ch.presenceState();
    onPeople(Object.entries(all).filter(([key]) => key !== me.id).map(([key, metas]) => ({ id: key, ...(metas[metas.length - 1] ?? {}) })));
  });
  ch.on('broadcast', { event: 'changed' }, ({ payload }) => onChange(payload));
  ch.subscribe((status) => { if (status === 'SUBSCRIBED') { joined = true; ch.track(state).catch(() => {}); } });
  return {
    focus: (block) => { state = { ...state, block }; if (joined) ch.track(state).catch(() => {}); },
    changed: (what) => { if (joined) ch.send({ type: 'broadcast', event: 'changed', payload: { what } }).catch(() => {}); },
    leave: () => { supabase.removeChannel(ch); },
  };
}

export const getTogether = (partnershipId) => rpc('together_view', { p_id: partnershipId });
/** goalId null starts a new shared goal. plans: the full list, in order: [{ id?, text, who }]. */
export const saveTeamGoal = async (partnershipId, goalId, fields, plans) =>
  tellPartner(await rpc('save_team_goal', { p_id: partnershipId, p_goal: goalId, p_fields: fields, p_plans: plans }));
export const markTeamPlan = async (planId, done) => tellPartner(await rpc('mark_team_plan', { p_plan: planId, p_done: done }));
/** action: archive | restore | delete */
export const setTeamGoal = async (goalId, action) => tellPartner(await rpc('set_team_goal', { p_goal: goalId, p_action: action }));
/** kind: EACH_PLANS | TOTAL_PLANS | CHAT_DAYS | HABIT (with a title). */
export const setChallenge = async (partnershipId, kind, target, title = null) =>
  tellPartner(await rpc('set_challenge', { p_id: partnershipId, p_kind: kind, p_target: target, p_title: title }));
export const clearChallenge = async (partnershipId) => tellPartner(await rpc('clear_challenge', { p_id: partnershipId }));
export const challengeCheckin = (partnershipId, done) => rpc('challenge_checkin', { p_id: partnershipId, p_done: done });

/** Gives each photo or video a link only the two partners could have asked for. */
async function withMediaLinks(result) {
  const paths = result.messages.filter((m) => m.media).map((m) => m.media.path);
  if (paths.length) {
    const { data } = await supabase.storage.from('chat-media').createSignedUrls(paths, 6 * 3600);
    const links = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
    for (const m of result.messages) if (m.media) m.media.url = links.get(m.media.path) ?? '';
  }
  return result;
}

/** The chat, oldest first: { messages: [{ id, sender_id, kind, body, goal_id, goal_title, at, media }], chat_streak }. */
export async function getMessages(partnershipId, after = 0) {
  return withMediaLinks(await rpc('get_messages', { p_id: partnershipId, p_after: after }));
}
/** action: text ({ body }), cheer ({ emoji, goal_id }) or nudge. Returns the new messages after `after`. */
export async function sendMessage(partnershipId, action, fields = {}, after = 0) {
  const r = await rpc('send_message', { p_id: partnershipId, p_action: action, p_fields: fields, p_after: after });
  notify('message', { id: r.message_id }).catch(() => {});   // the message is saved either way
  return withMediaLinks(r);
}

/** A partner chat photo or video's link. */
export const chatMediaUrl = (media) => media.url;

/**
 * Sends a photo or video (with an optional caption) to a partner. `onProgress(0..1)` reports the upload.
 * Resolves like sendMessage(); rejects with a user-facing Error.
 */
export async function sendMedia(partnershipId, file, caption = '', after = 0, onProgress = () => {}) {
  const video = file.type.startsWith('video/');
  // A photo is drawn again first, which drops hidden details such as where it was taken
  const media = video ? { blob: file, mime: file.type, w: null, h: null } : await prepareChatPhoto(file);
  const ext = { 'image/jpeg': 'jpg', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' }[media.mime];
  const path = `${partnershipId}/${crypto.randomUUID()}.${ext}`;
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw Object.assign(new Error('Please sign in to continue.'), { auth: true });

  // A plain request rather than the storage client, because only this reports upload progress
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${import.meta.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/chat-media/${path}`);
    xhr.setRequestHeader('Authorization', `Bearer ${data.session.access_token}`);
    xhr.setRequestHeader('apikey', import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    xhr.setRequestHeader('Content-Type', media.mime);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onerror = () => reject(Object.assign(new Error("Can't reach the server. Check your connection and try again."), { network: true }));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      if (xhr.status === 413) return reject(new Error('That file is too large. Photos can be up to 10 MB and videos up to 50 MB.'));
      return reject(new Error(`Upload failed (HTTP ${xhr.status}). Please try again.`));
    };
    xhr.send(media.blob);
  });

  try {
    return await sendMessage(partnershipId, 'media', { path, mime: media.mime, w: media.w, h: media.h, caption }, after);
  } catch (e) {
    await supabase.storage.from('chat-media').remove([path]);   // nothing points at it, so do not keep it
    throw e;
  }
}

// ---- Notifications -----------------------------------------------------

function deviceLabel(ua) {
  const has = (s) => ua.includes(s);
  const browser = has('Edg/') ? 'Edge' : has('OPR/') ? 'Opera' : has('Firefox/') ? 'Firefox' : has('Chrome/') ? 'Chrome' : has('Safari/') ? 'Safari' : 'Browser';
  const os = has('Windows') ? 'Windows' : has('Android') ? 'Android' : has('iPhone') || has('iPad') ? 'iPhone/iPad' : has('Mac OS') ? 'Mac' : has('Linux') ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}

/** { vapid_public, devices: [{ id, label, added, key }], mail_configured, worker_running } */
export async function getNotifyConfig() {
  const [status, rows] = await Promise.all([notify('status'), q(supabase.from('push_subscriptions').select('id, endpoint, user_agent, created_at').order('id'))]);
  const devices = await Promise.all(rows.map(async (r) => ({ id: r.id, label: r.user_agent ? deviceLabel(r.user_agent) : 'Device', added: r.created_at, key: await endpointKey(r.endpoint) })));
  return { ...status, devices };
}
/** `subscription` is what the browser's pushManager.subscribe() returned, as JSON. */
export async function subscribePush(subscription) {
  await rpc('subscribe_push', { p_endpoint: subscription.endpoint, p_p256dh: subscription.keys?.p256dh, p_auth: subscription.keys?.auth, p_user_agent: navigator.userAgent });
}
export async function unsubscribePush(endpoint) {
  await q(supabase.from('push_subscriptions').delete().eq('endpoint', endpoint));
}
export async function testPush() {
  return notify('test');
}
/** Emails today's summary now. `delivered` is 'email', or 'none' when the server has no email set up yet. */
export async function sendDigestPreview() {
  return notify('digest-preview');
}

// ---- Badges ------------------------------------------------------------

/** Asks the server to record a badge. The server works out the tier from the database and never trusts the client. */
export async function awardBadge(goalId) {
  const r = await rpc('award_badge', { p_goal: goalId });
  if (!r.created) return { created: false };
  return { created: true, review: { id: r.review.id, tier: r.review.reward_rank, pct: r.review.completion_percentage } };
}
