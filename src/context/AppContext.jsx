import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api';
import { CATEGORIES, TIERS, tierOf } from '../lib/constants';
import { playSound, setSoundEnabled } from '../lib/sound';
import { pushFlag } from '../lib/push';
import confetti from 'canvas-confetti';
import { computeRewards } from '../lib/rewards';
import { eventReminders, eventsOn } from '../lib/calendar';
import { addDays, callName, daysUntil, fmtSpan, localDate, periodEnd, plansOn, readInvite, readResetToken } from '../lib/utils';
import { clearDraft, clearUserDrafts, flushOpenEditors, listDrafts, tidyDrafts } from '../lib/drafts';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

/** Plain-language messages for what just happened to the streak (freeze spent, freeze earned, streak restarted). */
function streakMessages(streak) {
  return (streak?.events ?? []).map((e) => {
    if (e.type === 'freeze_used') return `A streak freeze covered ${e.count === 1 ? 'a missed day' : `${e.count} missed days`}, so your ${e.streak}-day streak is still alive.`;
    if (e.type === 'freeze_earned') return `${e.streak} days in a row. You earned a streak freeze, and it will cover one missed day.`;
    if (e.type === 'reset') return `Fresh start today. Your best streak is ${e.best} days, so you know you can do it.`;
    return null;
  }).filter(Boolean);
}

/** The page id in the address (#page=12), or null. */
const hashPage = () => { const m = /^#page=(\d{1,18})$/.exec(window.location.hash); return m ? Number(m[1]) : null; };
const clearPageHash = () => {
  if (hashPage() == null) return;
  try { window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search); } catch { /* ignore */ }
};

const NOTIFIED_KEY = 'auragoal.notified';
const getNotified = () => { try { return new Set(JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '[]')); } catch { return new Set(); } };
const saveNotified = (s) => { try { localStorage.setItem(NOTIFIED_KEY, JSON.stringify([...s].slice(-300))); } catch { /* ignore */ } };

export function AppProvider({ children }) {
  const [booted, setBooted] = useState(false);
  const [user, setUser] = useState(null);
  const [goals, setGoals] = useState([]);      // every goal the user has, any status
  const [events, setEvents] = useState([]);   // calendar events (src/lib/calendar.js)
  const [money, setMoney] = useState(api.EMPTY_MONEY);
  const [boards, setBoards] = useState(api.EMPTY_BOARDS);   // dashboards kept, their covers, quick notes (supabase/dashboards.sql)
  const [areaId, setAreaId] = useState(null);                // the area whose dashboard is open (view 'area')
  const [content, setContent] = useState(null);   // content planner items (src/lib/content.js), null when it isn't set up   // Money: { ready, currency, accounts, savings, tx, budgets } (src/lib/money.js)
  const [dayPlans, setDayPlans] = useState([]); // the user's day plans (stand-alone, can repeat), with done / skipped days
  const [categories, setCategories] = useState(CATEGORIES);   // built-in plus the user's own (from the server)
  const [journal, setJournal] = useState([]);    // private notes and reflections
  const [reflectGoal, setReflectGoal] = useState(null);   // the goal whose reflection is open, or null
  const [pendingReflect, setPendingReflect] = useState(null);
  const [nextOpen, setNextOpen] = useState(false);
  const [syncedAt, setSyncedAt] = useState(null);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));   // the "What should I do now?" window
  // The task being worked on with the focus timer: { id, kind, title, context, minutes, endsAt, ref }. Kept in this
  // browser so a reload does not lose it.
  const [focus, setFocusState] = useState(() => { try { return JSON.parse(localStorage.getItem('auragoal.focus') || 'null'); } catch { return null; } });
  const setFocus = (f) => { setFocusState(f); try { f ? localStorage.setItem('auragoal.focus', JSON.stringify(f)) : localStorage.removeItem('auragoal.focus'); } catch { /* ignore */ } };   // a goal just completed: its reflection opens after the badge
  const [reviews, setReviews] = useState([]);  // every badge earned

  // A push about a partner's message opens the app at #partners, and an emailed invite at #invite=...
  const [view, setView] = useState(() => (window.location.hash === '#partners' || readInvite() ? 'partners' : hashPage() ? 'pages' : 'active'));
  // The open page in Pages, also in the address (#page=12), so Back, Forward, reload and bookmarks work
  const [pageId, setPageId] = useState(hashPage);
  const openPage = (id) => {
    setGoalPage(null); setView('pages'); setPageId(id);
    if (hashPage() !== id) { try { window.history.pushState({ dayloPage: id }, '', `#page=${id}`); } catch { /* ignore */ } }
    window.scrollTo({ top: 0 });
  };
  /** Back to the page list (phones show the list and the page one at a time). */
  const closePage = () => {
    setPageId(null);
    if (hashPage() != null) { try { window.history.pushState({ dayloList: true }, '', window.location.pathname + window.location.search); } catch { /* ignore */ } }
  };
  useEffect(() => {
    const onPop = () => { const id = hashPage(); setPageId(id); if (id) setView('pages'); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => { if (view !== 'pages') { setPageId(null); clearPageHash(); } }, [view]);
  // The open project in Projects (null = the list); leaving the section closes it
  const [projectId, setProjectId] = useState(null);
  const openProject = (id) => { setGoalPage(null); setView('projects'); setProjectId(id); window.scrollTo({ top: 0 }); };
  useEffect(() => { if (view !== 'projects') setProjectId(null); }, [view]);
  // A content item to open in the content planner (from the Calendar or the Dashboard): { id, n }
  const [contentFocus, setContentFocus] = useState(null);
  const openArea = (id) => { setGoalPage(null); setAreaId(id); setView('area'); window.scrollTo({ top: 0 }); };
  const openContent = (id) => { setGoalPage(null); setView('content'); setContentFocus({ id, n: Date.now() }); };
  const [activeCat, setActiveCat] = useState('all');
  // The goals list shows one period at a time (WEEKLY / MONTHLY / YEARLY), never all mixed together. Remembered per device.
  const [horizonFilter, setHorizonState] = useState(() => {
    try { const v = localStorage.getItem('auragoal.goalPeriod'); return ['WEEKLY', 'MONTHLY', 'YEARLY'].includes(v) ? v : 'WEEKLY'; } catch { return 'WEEKLY'; }
  });
  const setHorizonFilter = (v) => { setHorizonState(v); try { localStorage.setItem('auragoal.goalPeriod', v); } catch { /* ignore */ } };
  const [search, setSearch] = useState('');
  const [prio, setPrio] = useState('all');
  const [soundOn, setSoundOn] = useState(true);

  const [goalModal, setGoalModal] = useState(null);   // null, or { draft } when the New Goal sheet is open
  // The guided wind-down for a day, week, month or year: { horizon, key: 'YYYY-MM-DD' (a day in that period) }
  const [windDown, setWindDown] = useState(null);
  // A goal's page, open over the current section: { kind: 'own' | 'team', id, pid (the partnership, for a shared goal) }
  const [goalPage, setGoalPage] = useState(null);
  const openGoalPage = (kind, id, pid = null) => {
    setGoalPage({ kind, id, pid });
    try { window.history.pushState({ auragoalPage: true }, ''); } catch { /* ignore */ }
    window.scrollTo({ top: 0 });
  };
  const closeGoalPage = () => {
    if (window.history.state?.auragoalPage) window.history.back(); else setGoalPage(null);
  };
  useEffect(() => {
    const onPop = () => setGoalPage(null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => { setGoalPage(null); }, [view]);   // picking a section in the menu leaves the page
  const [lighten, setLighten] = useState(null);       // null, or { date } when the "lighten this day" panel is open
  const [calendarFocus, setCalendarFocus] = useState(null); // asks the calendar to show a particular day
  const [weekPlanOpen, setWeekPlanOpen] = useState(false);   // the weekly planning ritual
  const [plannerAt, setPlannerAt] = useState(null);   // the Planner's tab and period: { horizon, key }, null = today
  const [freshId, setFreshId] = useState(null);       // newly created goal opens expanded
  const [focusReq, setFocusReq] = useState(null);     // ask a card to scroll into view and open
  const [linger, setLinger] = useState(() => new Set()); // just-completed goals stay in the feed for a moment
  const [toastMsg, setToastMsg] = useState(null);
  const [rewardQueue, setRewardQueue] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [partners, setPartners] = useState({ partners: [], incoming: [], outgoing: [] });   // accountability partners and invites

  useEffect(() => setSoundEnabled(soundOn), [soundOn]);

  // ---- Data
  const refresh = useCallback(async () => {
    const s = await api.snapshot();
    setUser(s.user); setGoals(s.goals); setDayPlans(s.dayPlans); setEvents(s.events ?? []); setMoney(s.money ?? api.EMPTY_MONEY); setContent(s.content ?? null); setBoards(s.boards ?? api.EMPTY_BOARDS); setReviews(s.reviews); setJournal(s.journal);
    setSyncedAt(new Date());   // when the data on screen was last fetched (shown while offline)
    // Built-in categories keep the palette's colours (src/lib/constants.js); personal ones use the colour the user picked
    if (s.categories) setCategories(s.categories.map((c) => (c.personal ? c : { ...c, color: CATEGORIES.find((k) => k.id === c.id)?.color ?? c.color })));
    // Tell the server this browser's time zone, so reminders, the morning email and streak days follow the user's
    // clock (the server's own clock can be in a different zone)
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && s.user.timezone !== tz) {
      try { setUser(await api.updateProfile({ timezone: tz })); } catch { /* keep using the server's zone */ }
    }
  }, []);

  // Ask the server who is signed in. If it is unreachable, the sign-in screen explains why.
  const [bootError, setBootError] = useState('');
  const [recovering, setRecovering] = useState(false);   // opened from Supabase's own reset link: only the new-password form
  const endRecovery = useCallback(() => { setRecovering(false); api.logout().catch(() => {}); }, []);
  const boot = useCallback(async () => {
    setBootError('');
    try {
      // A reset link never shows whoever was signed in on this device before: sign them out first, then the link decides
      if (readResetToken()) { await api.logout().catch(() => {}); setBooted(true); return; }
      const current = await api.getCurrentUser();
      if (current && await api.openedFromRecoveryLink()) { setRecovering(true); setBooted(true); return; }
      if (current) {
        await refresh();
        // Signed up from a partner invite: confirming their email brings them back here, to the invite
        if (localStorage.getItem('auragoal.openPartners')) { localStorage.removeItem('auragoal.openPartners'); setView('partners'); }
      }
    } catch (e) {
      if (e.auth) await api.logout().catch(() => {}); else setBootError(e.message);
    }
    setBooted(true);
  }, [refresh]);
  useEffect(() => { boot(); }, [boot]);

  // toast(msg) or toast(msg, { action: { label, onClick } }). A toast with an action (like Undo) stays up longer.
  const toast = useCallback((msg, opts = {}) => setToastMsg({ msg, id: Date.now() + Math.random(), action: opts.action ?? null }), []);
  const dismissToast = useCallback(() => setToastMsg(null), []);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), toastMsg.action ? 7000 : String(toastMsg.msg).length > 80 ? 6000 : 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const run = useCallback(async (fn) => {
    try {
      return await fn();
    } catch (e) {
      if (e.auth) { setUser(null); return undefined; } // session expired: back to the sign-in screen
      toast(e.message);
      return undefined;
    }
  }, [toast]);

  // ---- Auth
  const signIn = async (mode, fields) => {
    const invited = readInvite();   // read first: Partners clears the link as soon as it opens
    const u = mode === 'signup' ? await api.signup(fields) : await api.login(fields);
    if (!u) return true;            // they have to confirm their email first
    await refresh();
    setView(invited ? 'partners' : 'active'); setActiveCat('all'); setSearch(''); setPrio('all');
    toast(mode === 'signup' ? `Welcome, ${callName(u)}!` : `Welcome back, ${callName(u)}.`);
  };
  // "Continue with Google": same landing as an email sign-in once Supabase has started the session
  const signInWithGoogle = async (idToken, nonce) => {
    const invited = readInvite();
    const u = await api.googleSignIn(idToken, nonce);
    await refresh();
    setView(invited ? 'partners' : 'active'); setActiveCat('all'); setSearch(''); setPrio('all');
    toast(`Welcome, ${callName(u)}.`);
  };
  // Pages drafts (docs/pages-phase-1.md, 6.1): open pages save first; anything that still can't be saved (offline,
  // or changed elsewhere) is only discarded if you agree. Returns false if you chose to stay signed in.
  // Whoever signs in: other people's drafts on this device go, unread, and so do drafts older than 30 days
  useEffect(() => { if (user?.id) tidyDrafts(user.id); }, [user?.id]);
  const signOut = async () => {
    const uid = user?.id;
    if (uid) {
      await flushOpenEditors();
      let left = 0;
      for (const { pageId, draft } of listDrafts(uid)) {
        try {
          const r = await api.savePage(pageId, { title: draft.title, icon: draft.icon, blocks: draft.blocks, mode: draft.mode }, draft.baseVersion);
          if (r.conflict) left += 1; else clearDraft(uid, pageId);
        } catch { left += 1; }
      }
      if (left && !window.confirm(`${left === 1 ? '1 page has' : `${left} pages have`} changes that aren't saved. Sign out and discard them?`)) return false;
      clearUserDrafts(uid);
    }
    await api.logout();
    setUser(null); setGoals([]); setDayPlans([]); setEvents([]); setMoney(api.EMPTY_MONEY); setContent(null); setReviews([]); setJournal([]); setCategories(CATEGORIES); setPartners({ partners: [], incoming: [], outgoing: [] }); setRewardQueue([]); setGoalModal(null); setLighten(null);
    setPageId(null); clearPageHash();
  };

  // ---- Profile. These throw, so the settings forms can show the server's message next to the field.
  // An expired session sends the user back to the sign-in screen
  const guard = async (fn) => { try { setUser(await fn()); } catch (e) { if (e.auth) setUser(null); throw e; } };
  const updateProfile = (fields) => guard(() => api.updateProfile(fields));
  const uploadAvatar = (blob) => guard(() => api.uploadAvatar(blob));
  const removeAvatar = () => guard(() => api.deleteAvatar());

  // ---- Goals and tasks
  const createGoal = async (input) => {
    const g = await api.createGoal(input);
    await refresh();
    setFreshId(g.id); setGoalModal(null);
    if (['WEEKLY', 'MONTHLY', 'YEARLY'].includes(input.timeframe)) setHorizonFilter(input.timeframe);   // show the list it went into
    setView((v) => (v === 'planner' || v === 'goals' ? v : 'active'));   // a goal made in the Planner stays there, in its period
    toast('Goal saved.');
  };

  const toggleTask = (goalId, taskId, want) => run(async () => {
    const res = await api.setTaskDone(goalId, taskId, want);
    playSound(want ? 'check' : 'uncheck');
    const messages = [];
    if (res.goal_status === 'COMPLETED') {
      // A finished goal moves to History; the card leaves the feed after a short moment
      setLinger((s) => new Set(s).add(goalId));
      messages.push(goals.find((g) => g.id === goalId)?.kind === 'project' ? 'Project complete! Well done.' : 'Goal complete! It now lives in History.');
      setTimeout(() => setLinger((s) => { const n = new Set(s); n.delete(goalId); return n; }), 2200);
    }
    messages.push(...streakMessages(res.streak));
    messages.forEach((m, i) => setTimeout(() => toast(m), i * 3000));   // one toast shows at a time, so queue them
    await refresh();
    // Earned badges are kept if you uncheck, so only a check can award one
    if (want && tierOf(res.progress.percentage) > 0) {
      const rv = await api.awardBadge(goalId);
      if (rv.created) {
        const goal = goals.find((g) => g.id === goalId);
        await refresh();
        setRewardQueue((q) => [...q, { id: rv.review.id, title: goal?.title ?? '', rank: Math.min(3, rv.review.tier), pct: rv.review.pct }]);
      }
    }
    // Invite a reflection on the finished goal (it opens once any badge has been celebrated)
    if (res.goal_status === 'COMPLETED' && want) setPendingReflect(goalId);
  });

  /**
   * Applies a batch of changes from the Catch up page, then offers to undo them. `undo` is the same batch pointing
   * back at the old values. Returns true when it worked.
   */
  const rescheduleItems = (actions, undo, message) => run(async () => {
    await api.reschedule(actions);
    playSound('check');
    await refresh();
    toast(message, {
      action: {
        label: 'Undo',
        onClick: () => run(async () => { await api.reschedule(undo); await refresh(); toast('Put back the way it was.'); }),
      },
    });
    return true;
  });

  const addTask = (goalId, text, extra = {}) => run(async () => { await api.addTask(goalId, text, extra); await refresh(); playSound('check'); return true; });

  // ---- Projects (goals with kind 'project'; their tasks are the goal's steps). Each returns true (or the id) when it worked.
  const createProject = (fields, tasks = []) => run(async () => {
    const g = await api.createGoal({ ...fields, kind: 'project', tasks });
    await refresh(); playSound('check'); toast('Project created.');
    openProject(g.id);
    return g.id;
  });
  const updateProject = (id, fields, message = 'Project updated.') => run(async () => { await api.updateGoal(id, fields); await refresh(); if (message) toast(message); return true; });
  /** Changes a task's name, stage, priority, due date, milestone flag, main task or estimate (not its tick). */
  const updateTask = (taskId, fields, message = null) => run(async () => { await api.updateTask(taskId, fields); await refresh(); if (message) toast(message); return true; });
  /** Moves a task to a board column; Done ticks it (points, streak), leaving Done unticks it. */
  const moveTask = async (goalId, task, column) => {
    if (column === 'DONE') { if (!task.done) await toggleTask(goalId, task.id, true); return; }
    if (task.stage !== column) await run(async () => { await api.updateTask(task.id, { stage: column }); if (!task.done) await refresh(); });
    if (task.done) await toggleTask(goalId, task.id, false);
  };

  // ---- Day plans. Each returns true when it worked.
  const addDayPlan = (fields, message = 'Added to your day.') => run(async () => { await api.createDayPlan(fields); await refresh(); playSound('check'); toast(message); return true; });
  const editDayPlan = (id, fields, message = 'Plan updated.') => run(async () => { await api.updateDayPlan(id, fields); await refresh(); toast(message); return true; });
  /** Ticks one day of a plan off (or back on). Finishing one keeps the streak going, like a goal's plan. */
  const toggleDayPlan = (id, date, done) => run(async () => {
    const res = await api.markDayPlan(id, date, done ? 'DONE' : null);
    playSound(done ? 'check' : 'uncheck');
    streakMessages(res.streak).forEach((m, i) => setTimeout(() => toast(m), i * 3000));
    await refresh();
    return true;
  });
  // ---- Dashboards: each returns true when it worked. Only the dashboards' own data is fetched again.
  const boardRun = (fn, message) => run(async () => { setBoards(await fn()); if (message) toast(message); return true; });
  const boardFor = (board, categoryId = null) => boards.list.find((b) => b.board === board && (board !== 'area' || b.categoryId === categoryId)) ?? null;
  const boardActions = {
    boardFor,
    addArea: (categoryId) => run(async () => { setBoards(await api.addBoard('area', categoryId)); openArea(categoryId); return true; }),
    addMoneyBoard: () => run(async () => { setBoards(await api.addBoard('money')); setView('money'); return true; }),
    removeArea: (id) => boardRun(() => api.removeBoard(id), 'Dashboard removed. Its goals, plans and notes stay.'),
    /** Sets a dashboard's cover ({ cover?, coverY? }), keeping the board first if it isn't kept yet. An old photo is deleted. */
    setCover: (board, categoryId, fields) => run(async () => {
      let b = boardFor(board, categoryId);
      if (!b) { const all = await api.addBoard(board, categoryId); b = all.list.find((x) => x.board === board && (board !== 'area' || x.categoryId === categoryId)); }
      const next = await api.updateBoard(b.id, fields);
      if ('cover' in fields && b.cover && b.cover !== fields.cover) api.deleteCoverPhoto(b.cover).catch(() => {});
      setBoards(next);
      return true;
    }),
    uploadCover: (file) => api.uploadCover(file),
    addNote: (categoryId, body) => boardRun(() => api.addNote(categoryId, body)),
    updateNote: (id, fields) => boardRun(() => api.updateNote(id, fields)),
    deleteNote: (id) => boardRun(() => api.deleteNote(id)),
  };
  /** Ticks or unticks one dose of a habit ("3 of 8 sachets"). The last dose of the day marks the habit done. */
  const toggleDose = (id, date, slot, done) => run(async () => {
    const res = await api.markDose(id, date, slot, done);
    playSound(done ? 'check' : 'uncheck');
    if (done && res.done === res.total) toast(`All ${res.total} done today. Well done!`);
    streakMessages(res.streak).forEach((m, i) => setTimeout(() => toast(m), (i + 1) * 3000));
    await refresh();
    return true;
  });
  /** Takes one day out of a repeating plan; the rest of the series stays. Offers Undo. */
  const skipDayPlan = (id, date) => run(async () => {
    await api.markDayPlan(id, date, 'SKIPPED');
    await refresh();
    toast('Removed from this day.', { action: { label: 'Undo', onClick: () => run(async () => { await api.markDayPlan(id, date, null); await refresh(); }) } });
    return true;
  });
  const deleteDayPlan = (id, message = 'Plan deleted.') => run(async () => { await api.deleteDayPlan(id); await refresh(); toast(message); return true; });
  // ---- Money. Each returns true (or the saved row) when it worked. Only Money's own data is fetched again.
  const moneyRun = (fn, message) => run(async () => {
    const r = await fn();
    setMoney(await api.getMoney());
    if (message) toast(message);
    return r ?? true;
  });
  const moneyActions = {
    setCurrency: (code) => moneyRun(() => api.setCurrency(code), 'Currency saved.'),
    setTithe: (f) => moneyRun(() => api.setTithe(f), f.percent ? 'Tithe tracker saved.' : 'Tithe tracker turned off.'),
    createAccount: (f) => moneyRun(() => api.createAccount(f), 'Account added.'),
    updateAccount: (id, f) => moneyRun(() => api.updateAccount(id, f), 'Account saved.'),
    archiveAccount: (id, on) => moneyRun(() => api.archiveAccount(id, on), on ? 'Account archived. Its history stays.' : 'Account back in use.'),
    deleteAccount: (id) => moneyRun(() => api.deleteAccount(id), 'Account and its entries deleted.'),
    createTx: (f) => moneyRun(() => api.createTx(f), 'Saved.'),
    updateTx: (id, f) => moneyRun(() => api.updateTx(id, f), 'Entry updated.'),
    deleteTx: (id) => moneyRun(() => api.deleteTx(id), 'Entry deleted.'),
    createSavings: (f) => moneyRun(() => api.createSavings(f), 'Savings goal added.'),
    updateSavings: (id, f) => moneyRun(() => api.updateSavings(id, f), 'Savings goal saved.'),
    deleteSavings: (id) => moneyRun(() => api.deleteSavings(id), 'Savings goal deleted. Its money is back in your accounts.'),
    saveBudget: (id, f) => moneyRun(() => api.saveBudget(id, f), 'Budget saved.'),
    deleteBudget: (id) => moneyRun(() => api.deleteBudget(id), 'Budget removed.'),
  };

  // ---- Content planner. Each returns the saved item (or true) when it worked.
  const contentRun = (fn, message) => run(async () => {
    const r = await fn();
    setContent(await api.getContent());
    if (message) toast(message);
    return r ?? true;
  });
  const createContent = (f, message = 'Added.') => contentRun(() => api.createContent(f), message);
  const updateContent = (id, f, message = 'Saved.') => contentRun(() => api.updateContent(id, f), message);
  const deleteContent = (id) => contentRun(() => api.deleteContent(id), 'Deleted.');

  // ---- Calendar events. Each returns true when it worked.
  const addEvent = (fields) => run(async () => { await api.createEvent(fields); await refresh(); toast('Added to your calendar.'); return true; });
  const editEvent = (id, fields) => run(async () => { await api.updateEvent(id, fields); await refresh(); toast('Event updated.'); return true; });
  const deleteEvent = (id) => run(async () => { await api.deleteEvent(id); await refresh(); toast('Event deleted.'); return true; });
  // Photos on an event, as memories. Several at once: each is added in turn, and one that fails doesn't stop the rest
  const addEventPhotos = (eventId, files) => run(async () => {
    let added = 0, failed = null;
    for (const f of files) { try { await api.addEventPhoto(eventId, f); added += 1; } catch (e) { failed = e.message; } }
    await refresh();
    if (failed) toast(added ? `${added} added. One didn't: ${failed}` : failed);
    else toast(added === 1 ? 'Photo added.' : `${added} photos added.`);
    return added > 0;
  });
  const deleteEventPhoto = (photo) => run(async () => { await api.deleteEventPhoto(photo); await refresh(); toast('Photo deleted.'); return true; });
  const captionEventPhoto = (id, caption) => run(async () => { await api.captionEventPhoto(id, caption); await refresh(); return true; });
  /** Saves the weekly planning ritual: focus goals and their plans' days. */
  const planWeek = (monday, focus, plans) => run(async () => {
    const n = await api.planWeek(monday, focus, plans);
    await refresh(); playSound('check');
    toast(n ? `Your week is planned: ${n} plan${n === 1 ? '' : 's'} added.` : 'Your week is planned.');
    return true;
  });

  /** Who can see a goal: the full list of partner ids ([] = only you). */
  const shareGoal = (id, partnerIds, quiet = false) => run(async () => {
    const g = await api.shareGoal(id, partnerIds);
    setGoals((gs) => gs.map((x) => (x.id === id ? g : x)));
    refreshPartners();
    if (!quiet) {
      const names = partners.partners.filter((p) => partnerIds.includes(p.id)).map((p) => p.partner.display_name.trim().split(/\s+/)[0]);
      toast(names.length ? `Shared with ${names.join(' and ')}.` : 'Private: only you can see this goal.');
    }
    return true;
  });

  // ---- Accountability partners
  const refreshPartners = useCallback(async () => {
    try { setPartners(await api.getPartners()); } catch (e) { if (e.auth) setUser(null); }
  }, []);
  /** invite ({ email }), accept / decline / remove ({ id }). Returns the server's message, or undefined on failure. */
  const partnerAction = (action, fields) => run(async () => {
    const r = await api.partnerAction(action, fields);
    setPartners({ partners: r.partners, incoming: r.incoming, outgoing: r.outgoing });
    return r.message ?? true;
  });
  // The list (and its unread counts) stays fresh while the app is open
  useEffect(() => {
    if (!user) return undefined;
    refreshPartners();
    const t = setInterval(refreshPartners, 20000);
    return () => clearInterval(t);
  }, [user?.id, refreshPartners]); // eslint-disable-line react-hooks/exhaustive-deps
  const unreadTotal = partners.partners.reduce((n, p) => n + p.unread, 0) + partners.incoming.length;

  // Shared goals with every partner, for the dashboard: [{ ...goal, partnershipId, partnerName, mine: { done, total } }].
  // "mine" counts the plans that are yours to do (together, each of us, or yours alone).
  const [sharedGoals, setSharedGoals] = useState([]);
  const [partnerOpen, setPartnerOpen] = useState(null);   // { id, tab }: open this partner at this tab (from the dashboard)
  const partnerList = useRef([]);
  partnerList.current = partners.partners;
  const partnerKey = partners.partners.map((p) => p.id).join(',');
  const refreshShared = useCallback(async () => {
    const list = partnerList.current;
    if (!list.length) { setSharedGoals([]); return; }
    const views = await Promise.all(list.map((e) => api.getTogether(e.id).then((v) => ({ e, v })).catch(() => null)));
    setSharedGoals(views.filter(Boolean).flatMap(({ e, v }) => (v.goals ?? []).filter((g) => g.status === 'ACTIVE').map((g) => {
      const mineList = (g.plans ?? []).filter((x) => x.who !== 'THEM');
      return { ...g, partnershipId: e.id, partnerName: e.partner.display_name,
        mine: { total: mineList.length, done: mineList.filter((x) => (x.who === 'TOGETHER' ? x.done : x.me_done || x.done)).length } };
    })));
  }, []);
  useEffect(() => {
    if (!user) { setSharedGoals([]); return undefined; }
    refreshShared();
    const t = setInterval(refreshShared, 60000);
    return () => clearInterval(t);
  }, [user?.id, partnerKey, refreshShared]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Ticks (or unticks) your part of a shared goal's plan. Returns the new Together view, or undefined on failure. */
  const markTeamPlan = (planId, done) => run(async () => {
    const res = await api.markTeamPlan(planId, done);
    playSound(done ? 'check' : 'uncheck');
    const messages = res.finished ? ['You finished it together! 🎉'] : [];
    messages.push(...streakMessages(res.streak));
    messages.forEach((m, i) => setTimeout(() => toast(m), i * 3000));
    if (done) refresh();   // the streak in the header
    refreshShared();
    return res;
  });

  /** Edits a goal's title, category, priority, period, finish-by date or quote. Throws, so the form can show the message. */
  const updateGoal = async (id, fields) => {
    try { await api.updateGoal(id, fields); } catch (e) { if (e.auth) setUser(null); throw e; }
    await refresh(); setGoalModal(null); toast('Goal updated.');
    if (['WEEKLY', 'MONTHLY', 'YEARLY'].includes(fields.timeframe)) setHorizonFilter(fields.timeframe);
  };
  const setTaskEstimate = (taskId, minutes) => run(async () => { await api.setTaskEstimate(taskId, minutes); await refresh(); return true; });
  const renameTask = (taskId, text) => run(async () => { await api.renameTask(taskId, text); await refresh(); return true; });

  // ---- Personal categories. Each returns true (or the new id) when it worked.
  const createCategory = (name, color) => run(async () => { const r = await api.createCategory(name, color); setCategories(r.categories); toast(`Added "${name}".`); return r.id; });
  const updateCategory = (id, fields) => run(async () => { const r = await api.updateCategory(id, fields); setCategories(r.categories); return true; });
  const deleteCategory = (id) => run(async () => {
    const r = await api.deleteCategory(id); setCategories(r.categories); await refresh();
    if (String(activeCat) === String(id)) setActiveCat('all');
    toast('Category deleted. Its goals are now under Others.'); return true;
  });

  // ---- Journal
  const saveJournal = (entry) => run(async () => { const e = await api.saveJournal(entry); await refresh(); toast('Saved to your journal.'); return e; });
  const deleteJournal = (id) => run(async () => { await api.deleteJournal(id); await refresh(); toast('Entry deleted.'); return true; });

  /** Deletes a goal for good (the card asks twice first). */
  const deleteGoal = (id) => run(async () => { await api.deleteGoal(id); await refresh(); toast('Goal deleted.'); return true; });
  /** Removes one plan from a goal. */
  const deleteTask = (taskId) => run(async () => {
    const r = await api.deleteTask(taskId);
    await refresh();
    toast(r.goal_status === 'COMPLETED' ? 'Plan removed. Every plan left is done, so the goal is complete!' : 'Plan removed.');
    return true;
  });

  const archiveGoal = (id) => run(async () => { await api.setGoalStatus(id, 'ARCHIVED'); await refresh(); toast('Archived. You can restore it from History.'); });
  // A goal that was not reached gets another go: a new goal for the current period with the steps still to do. The
  // first try is archived, so it stays in the Goals book (marked not reached) instead of being thrown away.
  const tryAgainGoal = (g) => run(async () => {
    await api.createGoal({
      title: g.title, category_id: g.category_id, priority: g.priority, timeframe: g.timeframe, quote: g.quote,
      due_date: localDate(periodEnd(g.timeframe, new Date())), tasks: g.sub_plans.filter((t) => !t.done).map((t) => t.text),
    });
    if (g.status === 'ACTIVE') await api.setGoalStatus(g.id, 'ARCHIVED');
    await refresh();
    toast(`Added again for this ${{ WEEKLY: 'week', MONTHLY: 'month', YEARLY: 'year' }[g.timeframe] ?? 'week'}, with the steps still to do. The first try stays in your book.`);
    return true;
  });
  const restoreGoal = (id) => run(async () => {
    const g = await api.setGoalStatus(id, 'ACTIVE');
    await refresh();
    toast(g.status === 'COMPLETED' ? 'Restored as a completed goal.' : 'Restored to Active Goals.');
  });

  // ---- Derived
  const activeGoals = useMemo(() => goals.filter((g) => g.status === 'ACTIVE' || linger.has(g.id)), [goals, linger]);

  const visibleGoals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeGoals.filter((g) => {
      if (g.kind === 'project') return false;   // projects have their own section and Dashboard card
      if (activeCat !== 'all' && g.category_id !== Number(activeCat)) return false;
      if (g.timeframe !== horizonFilter) return false;
      if (prio !== 'all' && g.priority !== prio) return false;
      if (q && !(`${g.title} ${g.sub_plans.map((t) => t.text).join(' ')}`).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeGoals, activeCat, horizonFilter, search, prio]);

  // Things that slipped: goals past their due date, and one-off day plans from an earlier day that were not done.
  // A missed day of a repeating plan does not count (the next one is already coming), and today never does.
  const slipped = useMemo(() => {
    const items = [];
    for (const g of goals) {
      if (g.status !== 'ACTIVE' || !g.due_date || daysUntil(g.due_date) >= 0) continue;
      const cat = categories.find((x) => x.id === g.category_id);
      items.push({
        key: `g${g.id}`, kind: 'goal', goalId: g.id, color: cat?.color ?? '#4A78D4', category: cat?.name, title: g.title, timeframe: g.timeframe,
        due_date: g.due_date, daysLate: -daysUntil(g.due_date), done: g.sub_plans.filter((t) => t.done).length, total: g.sub_plans.length, weight: 30,
      });
    }
    for (const p of dayPlans) {
      if (p.repeat !== 'NONE' || p.marks[p.date] || daysUntil(p.date) >= 0) continue;
      items.push({
        key: `p${p.id}`, kind: 'plan', planId: p.id, color: '#4A78D4', title: p.title, date: p.date, start: p.start, minutes: p.minutes,
        span: fmtSpan(p.start, p.minutes), daysLate: -daysUntil(p.date), weight: p.minutes ?? 30,
      });
    }
    return items.sort((x, y) => y.daysLate - x.daysLate || x.key.localeCompare(y.key));
  }, [goals, dayPlans, categories, now]);

  // ---- Everyday rewards: points, level, perfect days, weekly medals (src/lib/rewards.js)
  const rewards = useMemo(() => computeRewards(goals, dayPlans, now), [goals, dayPlans, now]);
  const seenRewards = useRef(null);
  useEffect(() => {
    if (!user) { seenRewards.current = null; return; }
    const prev = seenRewards.current;
    seenRewards.current = rewards;
    if (!prev) return;   // the first numbers after signing in are not news
    const shout = [];
    const burst = (n, colors) => confetti({ particleCount: n, spread: 100, startVelocity: 40, origin: { x: 0.5, y: 0.6 }, colors, disableForReducedMotion: true, zIndex: 100 });
    if (rewards.today.perfect && !prev.today.perfect) {
      burst(90, ['#facc15', '#4A78D4', '#70C5E8', '#65B98A']); playSound('fanfare', 1);
      shout.push(`⭐ Perfect day! Every plan for today is done. +25 points`);
    }
    const m = rewards.week.medal, pm = prev.week.medal;
    if (m && rewards.week.start === prev.week.start && m.rank > (pm?.rank ?? 0)) {
      setTimeout(() => { burst(160, ['#cd7f32', '#a9b4c4', '#facc15', '#4A78D4']); playSound('fanfare', m.rank); }, 900);
      shout.push(`${m.emoji} ${m.name}! ${rewards.week.perfect} perfect days this week. +${m.points} points`);
    }
    if (rewards.level.n > prev.level.n) shout.push(`🎉 Level up! You're now Level ${rewards.level.n}: ${rewards.level.name}`);
    shout.forEach((msg, i) => setTimeout(() => toast(msg), i * 3200));
  }, [rewards, user, toast]);

  // Connection: nothing is cached on the device, so when it comes back (or when the app is reopened after a while,
  // for example an installed app brought back from the background) the data is fetched fresh, never left stale.
  useEffect(() => {
    const goOnline = () => { setOnline(true); if (user) refresh().then(() => toast('Back online. Everything is up to date.')).catch(() => {}); };
    const goOffline = () => setOnline(false);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && user && navigator.onLine && (!syncedAt || Date.now() - syncedAt.getTime() > 60000)) refresh().catch(() => {});
    };
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.removeEventListener('online', goOnline); window.removeEventListener('offline', goOffline); document.removeEventListener('visibilitychange', onVisible); };
  }, [user, syncedAt, refresh, toast]);

  // A just-completed goal's reflection opens once the badge pop-up (if any) is out of the way
  useEffect(() => {
    if (!pendingReflect || rewardQueue.length || reflectGoal || goalModal) return undefined;
    const t = setTimeout(() => { setReflectGoal(pendingReflect); setPendingReflect(null); }, 900);
    return () => clearTimeout(t);
  }, [pendingReflect, rewardQueue.length, reflectGoal, goalModal]);

  // Rewards shown in the header exclude badges still waiting to be claimed
  const rewardsTotal = Math.max(0, reviews.length - rewardQueue.length);

  // ---- Notifications: timed day plans today and in the next two days, goals ending within 3 days
  useEffect(() => {
    if (!user) return;
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, [user]);

  const notif = useMemo(() => {
    const today = localDate(now);
    const timed = [0, 1, 2].flatMap((n) => {
      const key = localDate(addDays(now, n));
      return plansOn(dayPlans, key).filter((x) => x.start && !x.done).map((x) => ({
        id: `${x.plan.id}@${key}`, plan_id: x.plan.id, title: x.plan.title, key, at: new Date(`${key}T${x.start}`), span: fmtSpan(x.start, x.minutes),
      }));
    });
    const deadlines = goals
      .filter((g) => g.status === 'ACTIVE' && g.due_date)
      .map((g) => ({ goal_id: g.id, title: g.title, due_date: g.due_date, days_left: daysUntil(g.due_date) }))
      .filter((x) => x.days_left <= 3)
      .sort((x, y) => x.days_left - y.days_left);
    // Events in the next three days, and event reminders whose time has come (in the last 15 minutes)
    const upcomingEvents = [0, 1, 2].flatMap((n) => {
      const key = localDate(addDays(now, n));
      return eventsOn(events, key).filter((o) => o.first && (o.allDay || new Date(`${key}T${o.ev.startTime}`) > now))
        .map((o) => ({ id: `ev${o.ev.id}@${key}`, title: o.ev.title, key, time: o.ev.startTime, location: o.ev.location }));
    });
    return {
      events: upcomingEvents,
      eventAlerts: eventReminders(events, new Date(now.getTime() - 15 * 60000), now),
      due: timed.filter((r) => r.key === today && r.at <= now),   // started and not ticked off yet
      soon: timed.filter((r) => r.at > now),
      urgent: deadlines.filter((x) => x.days_left <= 1),
      later: deadlines.filter((x) => x.days_left > 1),
    };
  }, [goals, dayPlans, events, now]);

  // Alert once per reminder (remembered in this browser) when its time arrives
  const alerted = useRef(false);
  useEffect(() => {
    if (!user) { alerted.current = false; return; }
    const seen = getNotified();
    // Only plans that started in the last 15 minutes: opening the app in the evening does not ring for the morning
    const fresh = notif.due.filter((r) => now - r.at < 15 * 60000 && !seen.has(r.id));
    // Event reminders only show here, while Daylo is open (the server's pushes cover plans)
    const evFresh = notif.eventAlerts.filter((r) => !seen.has(r.id));
    if (evFresh.length) {
      evFresh.forEach((r) => seen.add(r.id));
      saveNotified(seen);
      playSound('bell');
      const when = (r) => (r.startAt <= now ? 'now' : `at ${r.startAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`);
      toast(evFresh.length === 1 ? `Coming up: ${evFresh[0].title}, ${when(evFresh[0])}` : `${evFresh.length} events are coming up`);
      if ('Notification' in window && Notification.permission === 'granted') {
        evFresh.slice(0, 3).forEach((r) => { try { new Notification(r.title, { body: `Starts ${when(r)} · Daylo` }); } catch { /* ignore */ } });
      }
    }
    if (!fresh.length) return;
    fresh.forEach((r) => seen.add(r.id));
    saveNotified(seen);
    playSound('bell');
    toast(fresh.length === 1 ? `Time for: ${fresh[0].title}` : `${fresh.length} plans are starting`);
    // A device that gets server pushes shows its own notification, so the page skips it to avoid a double
    if ('Notification' in window && Notification.permission === 'granted' && !pushFlag.get()) {
      fresh.slice(0, 3).forEach((r) => { try { new Notification(r.title, { body: `${r.span} · Daylo` }); } catch { /* ignore */ } });
    }
  }, [notif.due, notif.eventAlerts, user, toast]); // eslint-disable-line react-hooks/exhaustive-deps

  const openGoal = (id) => {
    const goal = activeGoals.find((g) => g.id === id);
    if (!goal) { toast('That goal is not in your active list.'); return; }
    if (goal.kind === 'project') { openProject(id); return; }
    setSearch(''); setPrio('all'); setActiveCat('all'); setHorizonFilter(goal.timeframe); setView('active');
    setFocusReq({ id, n: Date.now() });
  };

  const value = {
    booted, bootError, boot, recovering, endRecovery, user, goals, reviews, categories, online, syncedAt, refresh,
    createCategory, updateCategory, deleteCategory, updateGoal, renameTask, setTaskEstimate,
    nextOpen, openNext: () => setNextOpen(true), closeNext: () => setNextOpen(false), focus, setFocus,
    journal, saveJournal, deleteJournal, reflectGoal, openReflection: (id) => setReflectGoal(id), closeReflection: () => setReflectGoal(null),
    openGoalEditor: (goal) => setGoalModal({ draft: { edit: goal } }),
    view, setView, activeCat, setActiveCat, horizonFilter, setHorizonFilter, search, setSearch, prio, setPrio,
    soundOn, setSoundOn, goalModal, openGoalModal: (draft = null) => setGoalModal({ draft }), closeGoalModal: () => setGoalModal(null),
    projectId, openProject, closeProject: () => setProjectId(null), createProject, updateProject, updateTask, moveTask,
    freshId, focusReq, consumeFocus: () => setFocusReq(null), openGoal, goalPage, openGoalPage, closeGoalPage, pageId, openPage, closePage,
    windDown, openWindDown: (horizon, key) => setWindDown({ horizon, key }), closeWindDown: () => setWindDown(null),
    lighten, openLighten: (date) => setLighten({ date }), closeLighten: () => setLighten(null),
    calendarFocus, consumeCalendarFocus: () => setCalendarFocus(null),
    openCalendarDay: (key) => { setView('calendar'); setCalendarFocus({ key, n: Date.now() }); },
    plannerAt, setPlannerAt,
    openPlanner: (horizon, key) => { setPlannerAt({ horizon, key }); setView('planner'); },
    openDay: (key) => { setPlannerAt({ horizon: 'DAILY', key }); setView('planner'); },
    partners, refreshPartners, setPartners, partnerAction, unreadTotal, sharedGoals, refreshShared, partnerOpen,
    openPartner: (id, tab = 'chat') => { setPartnerOpen({ id, tab }); setView('partners'); }, consumePartnerOpen: () => setPartnerOpen(null), shareGoal, markTeamPlan,
    events, addEvent, editEvent, deleteEvent, addEventPhotos, deleteEventPhoto, captionEventPhoto,
    money, ...moneyActions, boards, ...boardActions, areaId, openArea,
    content, createContent, updateContent, deleteContent, contentFocus, openContent, consumeContentFocus: () => setContentFocus(null),
    dayPlans, addDayPlan, editDayPlan, toggleDayPlan, toggleDose, skipDayPlan, deleteDayPlan, planWeek,
    weekPlanOpen, openWeekPlan: () => setWeekPlanOpen(true), closeWeekPlan: () => setWeekPlanOpen(false),
    activeGoals, visibleGoals, rewardsTotal, rewards, notif, now, slipped, rescheduleItems,
    toastMsg, toast, dismissToast, rewardQueue, claimReward: () => {
      const item = rewardQueue[0];
      if (!item) return;
      setRewardQueue((q) => q.slice(1));
      toast(`${TIERS[item.rank].name} badge saved. Rewards: ${reviews.length - rewardQueue.length + 1}`);
    },
    updateProfile, uploadAvatar, removeAvatar,
    signIn, signInWithGoogle, signOut, createGoal, toggleTask, addTask, archiveGoal, tryAgainGoal, deleteGoal, deleteTask, restoreGoal,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
