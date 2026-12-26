// A stand-in for src/api used only to take the screenshots on the home page (npm run shots). It answers every call
// with the sample data in ./sample.js, in memory, so the real screens can be shown without anyone's account.
// Never part of the app's build.
import { sample } from './sample.js';

const db = sample();
const wait = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 30));
const ok = () => wait({});

export class PagesNotReady extends Error { constructor() { super('Notes are not switched on yet.'); this.notReady = true; } }
export const REACTIONS = ['👍', '❤️', '🎉', '😂', '🙏', '🔥'];
export const chatMediaUrl = (m) => m.url;

export const getCurrentUser = () => wait(db.user);
export const snapshot = () => wait({ user: db.user, goals: db.goals, dayPlans: db.dayPlans, events: db.events, money: db.money, content: db.content, dbs: dbList(), categories: db.categories, journal: db.journal, reviews: db.reviews });
export const updateProfile = () => wait(db.user);
export const avatarUrl = async (u) => db.avatars[u?.id] ?? null;
export const getPartners = () => wait(db.partners);
export const getTogether = (id) => wait(db.together[id] ?? { goals: [], challenge: null, history: [], wins: 0, win_streak: 0 });
export const getPartnerView = () => wait(db.partnerView);
export const getMessages = () => wait({ messages: db.messages, chat_streak: db.partners.partners[0]?.chat_streak ?? null });
export const getChatWallpaper = () => wait({ wallpaper: null, set_by: null });
export const getGoalPage = (id) => wait(db.pages[id] ?? { blocks: [], updated_at: null });
export const getNotifyConfig = () => wait({ push: false, email: true, devices: [] });

// Goals, projects and their tasks, in memory: the same rules as supabase/schema.sql and projects.sql
const pctOf = (g) => (g.sub_plans.length ? Math.round((100 * g.sub_plans.filter((t) => t.done).length) / g.sub_plans.length) : 0);
const syncGoal = (g) => {
  if (!g || g.status === 'ARCHIVED') return;
  const pct = pctOf(g);
  if (g.sub_plans.length && pct === 100) { g.status = 'COMPLETED'; g.completed_at = g.completed_at ?? now(); } else if (pct < 100) { g.status = 'ACTIVE'; g.completed_at = null; }
};
const goalOfTask = (taskId) => db.goals.find((g) => g.sub_plans.some((t) => t.id === taskId));
export async function setTaskDone(goalId, taskId, done) {
  const g = db.goals.find((x) => x.id === goalId);
  const t = g?.sub_plans.find((x) => x.id === taskId);
  if (t) { t.done = done; t.doneAt = done ? now() : null; }
  syncGoal(g);
  return wait({ goal_id: goalId, goal_status: g?.status, streak: null, progress: { percentage: g ? pctOf(g) : 0 } });
}
let goalSeq = 700, taskSeq = 7000;
const newTask = (text, f = {}) => ({ id: ++taskSeq, text: text.trim(), done: false, estimate: f.estimate ?? null, doneAt: null, stage: f.stage ?? 'TODO',
  priority: f.priority ?? null, due: f.due ?? null, milestone: !!f.milestone, parentId: f.parentId ?? null });
export async function createGoal(input) {
  const g = { id: ++goalSeq, kind: input.kind === 'project' ? 'project' : 'goal', title: input.title.trim(), category_id: input.category_id ?? null, priority: input.priority ?? 'MEDIUM',
    timeframe: input.timeframe ?? 'WEEKLY', due_date: input.due_date ?? null, quote: input.quote ?? null, status: 'ACTIVE', focus_week: null, shared_with: [], best_tier_rank: 0,
    completed_at: null, created_at: now(), updated_at: now(), sub_plans: (input.tasks ?? []).map((t) => newTask(t)) };
  db.goals.unshift(g);
  return wait(g);
}
export async function updateGoal(id, fields) { const g = db.goals.find((x) => x.id === id); if (g) Object.assign(g, fields); return wait(g); }
export async function setGoalStatus(id, status) { const g = db.goals.find((x) => x.id === id); if (g) { g.status = status; if (status === 'ACTIVE') syncGoal(g); } return wait(g); }
export async function deleteGoal(id) { const i = db.goals.findIndex((x) => x.id === id); if (i >= 0) db.goals.splice(i, 1); return wait(null); }
export async function addTask(goalId, text, extra = {}) {
  const g = db.goals.find((x) => x.id === goalId);
  if (extra.parentId && !g.sub_plans.some((t) => t.id === extra.parentId && !t.parentId)) throw new Error('A subtask goes under a main task of the same project.');
  g.sub_plans.push(newTask(text, extra)); syncGoal(g);
  return wait(null);
}
export async function updateTask(taskId, f) {
  const g = goalOfTask(taskId);
  const t = g?.sub_plans.find((x) => x.id === taskId);
  if (!t) throw new Error('Task not found.');
  if (f.parentId && g.sub_plans.some((x) => x.parentId === taskId)) throw new Error('This task has subtasks of its own, so it cannot become a subtask.');
  if ((f.milestone ?? t.milestone) && (('parentId' in f) ? f.parentId : t.parentId)) throw new Error('A subtask cannot be a milestone.');
  Object.assign(t, f);
  return wait(null);
}
export async function deleteTask(taskId) {
  const g = goalOfTask(taskId);
  g.sub_plans = g.sub_plans.filter((t) => t.id !== taskId && t.parentId !== taskId); syncGoal(g);
  return wait({ goal_status: g.status });
}
export async function renameTask(taskId, text) { return updateTask(taskId, { text }); }
export async function setTaskEstimate(taskId, minutes) { return updateTask(taskId, { estimate: minutes === '' ? null : minutes }); }
export const awardBadge = () => wait({ created: false });
export async function markDayPlan(id, date, state) {
  const p = db.dayPlans.find((x) => x.id === id);
  if (p) { if (state) p.marks[date] = state; else delete p.marks[date]; }
  return wait({ streak: null });
}

// Pages: a small in-memory copy of what supabase/pages.sql does (versions, trash entries, restore, purge), so the
// screens can be tried and photographed without a database
const now = () => new Date().toISOString();
let pageSeq = 100;
const P = (id, parent_id, position, title, icon, blocks = []) => ({ id, parent_id, position, title, icon, blocks, mode: 'blocks', version: 1, deleted_at: null, deleted_with: null, is_favourite: false, favourite_pos: null, updated_at: now() });
const pages = [
  P(1, null, 1, 'Catering business', '🍲', [
    { id: 'c1', type: 'h', text: 'This month' }, { id: 'c2', type: 'todo', text: 'Price the jollof and waakye packs', done: true },
    { id: 'c3', type: 'todo', text: 'Ask three offices about Friday lunch orders', done: false },
    { id: 'c4', type: 'callout', text: 'Aim: 20 regular customers by March.' }]),
  P(2, 1, 1, 'Menu and prices', '📋', [{ id: 'm1', type: 'bullet', text: 'Jollof with chicken: GH₵ 60' }, { id: 'm2', type: 'bullet', text: 'Waakye special: GH₵ 45' }]),
  P(3, 1, 2, 'Suppliers', '🧺'),
  P(4, null, 2, 'Semester 2 revision', '📚', [{ id: 's1', type: 'p', text: 'Two hours a day, hardest course first.' }]),
  P(5, 4, 1, 'Data structures', null, [
    { id: 'd1', type: 'h1', text: 'Trees and graphs' },
    { id: 'd2', type: 'p', text: 'Revise **binary search trees** first, then *graph traversal*. Notes on [the course site](https://example.com/ds).' },
    { id: 'd3', type: 'h3', text: 'Order of work' },
    { id: 'd4', type: 'numbered', text: 'Insert and delete in a BST' }, { id: 'd5', type: 'numbered', text: 'Balancing: __AVL__ rotations', indent: 1 },
    { id: 'd6', type: 'numbered', text: 'BFS and DFS' },
    { id: 'd7', type: 'toggle', text: 'Past exam questions', open: false }, { id: 'd8', type: 'bullet', text: '2024 Q3: shortest path', indent: 1 },
    { id: 'd9', type: 'code', text: 'def bfs(g, s):\n    seen = {s}\n    queue = [s]' },
    { id: 'd10', type: 'quote', text: '~~Cram~~ Little and often.' }]),
  P(6, null, 3, 'Reading list', '📖'),
];
if (typeof window !== 'undefined') { window.__dayloMockPages = pages; window.__dayloMockDb = db; }   // lets a check script act as "another device"
const listRow = ({ blocks, version, mode, ...rest }) => rest;
const findPage = (id) => pages.find((p) => p.id === id);
export const listPages = () => wait(pages.map(listRow));
export async function getPage(id) { const p = findPage(id); if (!p) throw new Error('This page is no longer here.'); return wait(p); }
export async function createPage({ parent_id = null, position = 0, title = '', icon = null, blocks = [], mode = 'blocks' } = {}) {
  const p = { ...P(++pageSeq, parent_id, position, title, icon, blocks), mode }; pages.push(p); return wait(listRow(p));
}
export async function searchPages(query) {
  const words = String(query).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length) return wait([]);
  const plain = (p) => p.blocks.map((b) => b.text).join(' ');
  return wait(pages.filter((p) => !p.deleted_at).map((p) => {
    const text = `${p.title} ${plain(p)}`.toLowerCase();
    if (!words.every((w) => text.split(/[^\p{L}\p{N}]+/u).some((t) => t.startsWith(w)))) return null;
    const body = plain(p); const at = body.toLowerCase().indexOf(words[0]);
    const snippet = at < 0 ? body.slice(0, 80) : `${body.slice(Math.max(0, at - 30), at)}<<${body.slice(at, at + words[0].length)}>>${body.slice(at + words[0].length, at + 60)}`;
    return { id: p.id, title: p.title, icon: p.icon, parent_id: p.parent_id, snippet };
  }).filter(Boolean));
}
export async function setFavourite(id, on) {
  const p = findPage(id);
  const max = Math.max(0, ...pages.filter((x) => x.is_favourite).map((x) => x.favourite_pos ?? 0));
  Object.assign(p, { is_favourite: !!on, favourite_pos: on ? (p.is_favourite ? p.favourite_pos : max + 1) : null });
  return wait({ is_favourite: p.is_favourite, favourite_pos: p.favourite_pos });
}
export async function movePage(id, parentId, position) {
  let up = parentId;
  while (up != null) { if (up === id) throw new Error('A page cannot be moved inside itself.'); up = findPage(up)?.parent_id ?? null; }
  Object.assign(findPage(id), { parent_id: parentId, position });
  return wait(null);
}
export async function savePage(id, fields, version) {
  if (typeof window !== 'undefined' && window.__dayloMockOffline) { await wait(null); throw new Error('Failed to fetch'); }   // a check script can go "offline"
  const p = findPage(id);
  if (!p || p.deleted_at || p.version !== version) return wait({ conflict: true });
  Object.assign(p, fields, { version: p.version + 1, updated_at: now() });
  return wait({ version: p.version, updated_at: p.updated_at });
}
export async function overwritePage(id, title, blocks) { const p = findPage(id); Object.assign(p, { title, blocks, version: p.version + 1 }); return wait(p.version); }
const branch = (id) => [id, ...pages.filter((c) => c.parent_id === id && !c.deleted_at).flatMap((c) => branch(c.id))];
export async function trashPage(id) {
  const ids = branch(id); const at = now();
  ids.forEach((x) => Object.assign(findPage(x), { deleted_at: at, deleted_with: id }));
  return wait(ids.length);
}
export async function restorePage(id) {
  const p = findPage(id); const entry = p.deleted_with ?? id; let n = 0;
  pages.forEach((x) => { if (x.deleted_with === entry) { x.deleted_at = null; x.deleted_with = null; n += 1; } });
  return wait({ restored: n, placement: 'original' });
}
export async function purgePage(id) {
  const gone = pages.filter((x) => x.deleted_with === id).map((x) => x.id);
  gone.forEach((g) => pages.splice(pages.findIndex((x) => x.id === g), 1));
  return wait(gone.length);
}

// Everything else changes nothing
const noop = () => ok();
export const signup = noop, login = noop, googleSignIn = noop, logout = noop, requestPasswordReset = noop, resetPassword = noop;
export const uploadAvatar = noop, deleteAvatar = noop, reschedule = noop;
let eventSeq = 8000;
export async function createEvent(f) { const e = { id: ++eventSeq, ...f }; db.events.push(e); return wait(e); }
export async function updateEvent(id, f) { const e = db.events.find((x) => x.id === id); if (e) Object.assign(e, f); return wait(e); }
export async function deleteEvent(id) { const i = db.events.findIndex((x) => x.id === id); if (i >= 0) db.events.splice(i, 1); return wait(null); }
let planSeq = 9000;
export async function createDayPlan(f) {
  const p = { id: ++planSeq, title: f.title, date: f.date, start: f.start ?? null, minutes: f.minutes ?? null, repeat: f.repeat ?? 'NONE', days: f.days ?? [], until: f.until ?? null,
    private: !!f.private, subPlanId: null, marks: {}, kind: f.kind === 'habit' ? 'habit' : 'plan', icon: f.icon ?? null, perWeek: f.perWeek ?? null };
  db.dayPlans.push(p); return wait(p);
}
export async function updateDayPlan(id, f) {
  const p = db.dayPlans.find((x) => x.id === id);
  if (p) { const { kind, ...rest } = f; Object.assign(p, rest); }   // kind is fixed once made, as in the database
  return wait(p);
}
export async function deleteDayPlan(id) { const i = db.dayPlans.findIndex((x) => x.id === id); if (i >= 0) db.dayPlans.splice(i, 1); return wait(null); }
export const planWeek = noop;
export const createCategory = noop, updateCategory = noop, deleteCategory = noop;
export const saveJournal = noop, deleteJournal = noop, shareGoal = noop;
export const setChatWallpaper = noop, setPartnerPrefs = noop, uploadWallpaper = noop, removeWallpaperPhoto = noop;
export const wallpaperUrl = async () => null, partnerAction = () => wait(db.partners), saveGoalPage = noop;
export const getTeamGoalPage = noop, saveTeamPage = noop, addTeamComment = noop, deleteTeamComment = noop, reactToComment = noop;
export const liveTeamGoal = () => () => {};
export const saveTeamGoal = noop, markTeamPlan = noop, setTeamGoal = noop, setChallenge = noop, clearChallenge = noop, challengeCheckin = noop;
export const sendMessage = noop, sendMedia = noop, subscribePush = noop, unsubscribePush = noop, testPush = noop, sendDigestPreview = noop;

// Money, in memory (the same shapes src/api returns)
export const EMPTY_MONEY = { ready: false, currency: 'GHS', accounts: [], savings: [], tx: [], budgets: [] };
// ?money=new on the address shows Money as a first-time user sees it
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('money') === 'new') db.money = { ...EMPTY_MONEY, ready: true };
export const getMoney = () => wait(db.money);
let moneySeq = 7000;
const listOf = { account: 'accounts', savings: 'savings', tx: 'tx', budget: 'budgets' };
const mAdd = (kind, row) => { const r = { id: ++moneySeq, ...row }; db.money[listOf[kind]].push(r); return wait(r); };
const mSet = (kind, id, row) => { const r = db.money[listOf[kind]].find((x) => x.id === id); if (r) Object.assign(r, row); return wait(r); };
const mDel = (kind, id) => { const l = db.money[listOf[kind]]; const i = l.findIndex((x) => x.id === id); if (i >= 0) l.splice(i, 1); return wait(null); };
const amt = (v, what = 'Amount') => { const n = Math.round(Number(String(v ?? '').replace(/,/g, '')) * 100) / 100; if (!(n > 0)) throw new Error(`${what} must be more than zero.`); return n; };
const txRow = (f) => {
  if (!f.accountId) throw new Error('Choose an account.');
  if (f.kind === 'TRANSFER' && (!f.toAccountId || String(f.toAccountId) === String(f.accountId))) throw new Error('Choose a different account to move the money to.');
  if ((f.kind === 'SAVE' || f.kind === 'UNSAVE') && !f.savingsId) throw new Error('Choose a savings goal.');
  const cat = f.kind === 'INCOME' || f.kind === 'EXPENSE';
  return { kind: f.kind, amount: amt(f.amount), date: f.date, accountId: Number(f.accountId), toAccountId: f.kind === 'TRANSFER' ? Number(f.toAccountId) : null,
    savingsId: f.kind === 'SAVE' || f.kind === 'UNSAVE' ? Number(f.savingsId) : null, category: cat ? (String(f.category ?? '').trim() || 'Other') : null,
    note: String(f.note ?? '').trim() || null };
};
const accRow = (f) => {
  const name = String(f.name ?? '').trim();
  if (!name) throw new Error('Give the account a name.');
  if (db.money.accounts.some((a) => a.name.toLowerCase() === name.toLowerCase() && a.id !== f.id)) throw new Error('You already have an account with that name.');
  return { name, kind: f.kind ?? 'CASH', opening: Number(f.opening) || 0, ...(f.archived === undefined ? {} : { archived: !!f.archived }) };
};
const savRow = (f) => ({ name: String(f.name ?? '').trim(), target: amt(f.target, 'Target'), targetDate: f.targetDate || null, goalId: f.goalId ? Number(f.goalId) : null, icon: f.icon || null });
export const setCurrency = (code) => { db.money.currency = code; return ok(); };
export const createAccount = (f) => mAdd('account', { ...accRow(f), archived: false });
export const updateAccount = (id, f) => mSet('account', id, accRow({ ...f, id }));
export const archiveAccount = (id, on) => mSet('account', id, { archived: on });
export const deleteAccount = (id) => { db.money.tx = db.money.tx.filter((t) => t.accountId !== id && t.toAccountId !== id); return mDel('account', id); };
export const createTx = (f) => mAdd('tx', txRow(f));
export const updateTx = (id, f) => mSet('tx', id, txRow(f));
export const deleteTx = (id) => mDel('tx', id);
export const createSavings = (f) => mAdd('savings', { ...savRow(f), archived: false });
export const updateSavings = (id, f) => mSet('savings', id, savRow(f));
export const deleteSavings = (id) => { db.money.tx = db.money.tx.filter((t) => t.savingsId !== id); return mDel('savings', id); };
export const saveBudget = (id, f) => {
  const row = { category: String(f.category ?? '').trim(), limit: amt(f.limit, 'Monthly limit') };
  if (db.money.budgets.some((b) => b.category.toLowerCase() === row.category.toLowerCase() && b.id !== id)) throw new Error('That category already has a budget.');
  return id ? mSet('budget', id, row) : mAdd('budget', row);
};
export const deleteBudget = (id) => mDel('budget', id);

// Content planner, in memory. Posting sets the posted day the way the database trigger does.
let contentSeq = 9500;
const contentRow = (f, old = {}) => {
  const row = { ...old };
  for (const k of ['title', 'stage', 'platform', 'format', 'date', 'time', 'pillar', 'script', 'caption', 'hashtags', 'notes', 'link', 'postedOn', 'views', 'likes', 'comments', 'shares', 'saves']) {
    if (k in f) row[k] = f[k] === '' ? null : f[k];
  }
  if ('goalId' in f) row.goalId = f.goalId ? Number(f.goalId) : null;
  for (const k of ['views', 'likes', 'comments', 'shares', 'saves']) if (row[k] != null) row[k] = Number(row[k]);
  if (!String(row.title ?? '').trim()) throw new Error('Give it a title.');
  row.title = row.title.trim();
  for (const k of ['script', 'caption', 'hashtags', 'notes']) row[k] = row[k] ?? '';
  if (!row.date) row.time = null;
  const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  row.postedOn = row.stage === 'POSTED' ? (row.postedOn ?? row.date ?? today) : null;
  return row;
};
export const getContent = () => wait(db.content);
export const createContent = (f) => { const r = { id: ++contentSeq, stage: 'IDEA', platform: 'INSTAGRAM', format: 'POST', date: null, time: null, goalId: null, ...contentRow(f) }; db.content.push(r); return wait(r); };
export const updateContent = (id, f) => { const i = db.content.findIndex((x) => x.id === id); db.content[i] = contentRow(f, db.content[i]); return wait(db.content[i]); };
export const deleteContent = (id) => { const i = db.content.findIndex((x) => x.id === id); if (i >= 0) db.content.splice(i, 1); return wait(null); };

// Your own databases, in memory. ?dbs=new starts with none (a first visit).
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('dbs') === 'new') db.databases = { dbs: [], rows: [] };
let dbSeq = 50; let rowSeq = 9900;
const dbList = () => db.databases.dbs.map((d) => ({ ...d, rowCount: db.databases.rows.filter((r) => r.dbId === d.id).length }));
const isoNow = () => new Date().toISOString();
export const getDbs = () => wait(dbList());
export const createDb = (f) => {
  if (!String(f.name ?? '').trim()) throw new Error('Give the database a name.');
  const d = { id: ++dbSeq, name: f.name.trim(), icon: f.icon ?? null, description: f.description ?? '', properties: f.properties ?? [], views: f.views ?? {}, position: dbSeq, createdAt: isoNow(), updatedAt: isoNow() };
  db.databases.dbs.push(d); return wait({ ...d, rowCount: 0 });
};
export const updateDb = (id, f) => { const d = db.databases.dbs.find((x) => x.id === id); Object.assign(d, f, { updatedAt: isoNow() }); return wait(d); };
export const deleteDb = (id) => { db.databases.dbs = db.databases.dbs.filter((x) => x.id !== id); db.databases.rows = db.databases.rows.filter((r) => r.dbId !== id); return wait(null); };
export const getDbRows = (dbId) => wait(db.databases.rows.filter((r) => r.dbId === dbId));
const newRow = (dbId, f) => ({ id: ++rowSeq, dbId, title: String(f.title ?? '').trim(), cells: f.cells ?? {}, notes: f.notes ?? '', position: f.position ?? rowSeq, createdAt: isoNow(), updatedAt: isoNow() });
export const createDbRow = (dbId, f) => { const r = newRow(dbId, f); db.databases.rows.push(r); return wait(r); };
export const createDbRows = (dbId, list) => { list.forEach((f, i) => db.databases.rows.push(newRow(dbId, { position: i, ...f }))); return wait(null); };
export const updateDbRow = (id, f) => {
  const r = db.databases.rows.find((x) => x.id === id);
  for (const k of ['title', 'cells', 'notes', 'position']) if (k in f) r[k] = k === 'title' ? String(f.title ?? '').trim() : f[k];
  r.updatedAt = isoNow(); return wait(r);
};
export const deleteDbRow = (id) => { db.databases.rows = db.databases.rows.filter((x) => x.id !== id); return wait(null); };
