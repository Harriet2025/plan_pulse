// The calendar's maths: when events happen, what is on a day, and how timed items share a day's time grid.
// Pure functions, unit-tested in calendar.test.js. Dates are 'YYYY-MM-DD' strings in local time.
//
// An event (supabase/calendar_events.sql): { id, title, start, end, startTime, endTime, repeat, until, categoryId,
//   location, notes, remind }. start/end are the first and last day; repeat is NONE / WEEKLY / MONTHLY / YEARLY and
//   moves the whole span; until is the last day an occurrence may START.

import { addDays, clockToMinutes, localDate, parseDay, plansOn } from './utils';

const DAY = 86400000;
/** Whole days from a to b (b - a), safe across clock changes. */
export const dayDiff = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / DAY);
const ymd = (k) => [Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10))];
const shiftKey = (k, n) => localDate(addDays(parseDay(k), n));
const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
/** The same day of the month in year y, month m (0-11), clamped to the month's last day (31st → 30th, 29 Feb → 28th). */
const sameDayIn = (y, m, day) => localDate(new Date(y, m, Math.min(day, daysInMonth(y, m))));

/** The first day of the occurrence of `ev` that covers `key`, or null when it doesn't happen that day. */
export function occurrenceStart(ev, key) {
  const span = dayDiff(ev.start, ev.end);
  const ok = (s) => s && s >= ev.start && key >= s && dayDiff(s, key) <= span && (!ev.until || s <= ev.until) ? s : null;
  if (key < ev.start) return null;
  if (ev.repeat === 'WEEKLY') return ok(shiftKey(key, -(dayDiff(ev.start, key) % 7)));
  if (ev.repeat === 'MONTHLY' || ev.repeat === 'YEARLY') {
    const [y, m] = ymd(key);
    const [, sm, sd] = ymd(ev.start);
    // The occurrence that covers key started this month (year) or the one before
    const cands = ev.repeat === 'MONTHLY'
      ? [sameDayIn(y, m, sd), sameDayIn(m ? y : y - 1, m ? m - 1 : 11, sd)]
      : [sameDayIn(y, sm, sd), sameDayIn(y - 1, sm, sd)];
    for (const s of cands) { const r = ok(s); if (r) return r; }
    return null;
  }
  return ok(ev.start);
}
export const eventOn = (ev, key) => occurrenceStart(ev, key) !== null;

const minutesOf = (t) => (t ? clockToMinutes(t) : null);

/** A day's events: [{ ev, key, from, to, allDay, first, last, days }], timed ones carry from/to in minutes that day. */
export function eventsOn(events, key) {
  const out = [];
  for (const ev of events) {
    const s = occurrenceStart(ev, key);
    if (s === null) continue;
    const span = dayDiff(ev.start, ev.end), e = shiftKey(s, span);
    const first = key === s, last = key === e;
    const allDay = !ev.startTime;
    let from = null, to = null;
    if (!allDay) {
      // A timed event over several days runs from its start time on the first day to its end time on the last
      from = first ? minutesOf(ev.startTime) : 0;
      to = last ? (ev.endTime ? minutesOf(ev.endTime) : Math.min(24 * 60, from + 60)) : 24 * 60;
      if (to <= from) to = Math.min(24 * 60, from + 30);
    }
    out.push({ ev, key, start: s, end: e, from, to, allDay, first, last, days: span + 1 });
  }
  return out.sort((a, b) => (a.allDay === b.allDay ? (a.from ?? 0) - (b.from ?? 0) || a.ev.title.localeCompare(b.ev.title) : a.allDay ? -1 : 1));
}

/** The kinds a calendar item can be; filters switch them on and off. */
export const KINDS = [
  { id: 'event', label: 'Events' },
  { id: 'plan', label: 'Plans' },
  { id: 'habit', label: 'Habits' },
  { id: 'goal', label: 'Goal deadlines' },
  { id: 'task', label: 'Tasks & milestones' },
  { id: 'content', label: 'Content' },
];
/** The kinds the calendar had before tasks were added: saved filters from then get the new kinds switched on. */
export const FIRST_KINDS = ['event', 'plan', 'habit', 'goal'];

/**
 * Everything on a day, as calendar items: { id, kind, title, color, allDay, from, to, done, ... }.
 * kinds: a Set of KINDS ids to include. category: a category id to keep (goals and events), or null for all.
 */
export function itemsOn({ key, goals, dayPlans, events, categories, kinds, category = null, now = new Date(), content = [] }) {
  const out = [];
  const catOf = (id) => categories.find((c) => c.id === id);
  const keepCat = (id) => category === null || id === category;
  if (kinds.has('event')) {
    for (const o of eventsOn(events, key)) {
      if (!keepCat(o.ev.categoryId)) continue;
      const cat = catOf(o.ev.categoryId);
      out.push({ id: `e${o.ev.id}@${key}`, kind: 'event', title: o.ev.title, color: cat?.color ?? '#0E7C86', category: cat?.name,
        allDay: o.allDay, from: o.from, to: o.to, first: o.first, last: o.last, days: o.days, dayNo: dayDiff(o.start, key) + 1, event: o.ev, location: o.ev.location });
    }
  }
  if ((kinds.has('plan') || kinds.has('habit')) && category === null) {
    for (const x of plansOn(dayPlans, key)) {
      const habit = x.plan.kind === 'habit';
      if (!kinds.has(habit ? 'habit' : 'plan')) continue;
      const from = x.start ? clockToMinutes(x.start) : null;
      const to = from === null ? null : Math.min(24 * 60, from + (x.minutes ?? 30));
      const ends = x.start ? parseDay(key).getTime() + to * 60000 : parseDay(key).getTime() + DAY - 1;
      out.push({ id: `p${x.plan.id}@${key}`, kind: habit ? 'habit' : 'plan', title: habit && x.plan.icon ? `${x.plan.icon} ${x.plan.title}` : x.plan.title,
        color: habit ? '#16A34A' : '#4A78D4', allDay: from === null, from, to, done: x.done, overdue: !x.done && ends < now.getTime(), plan: x.plan, repeats: x.plan.repeat !== 'NONE' });
    }
  }
  if (kinds.has('goal')) {
    for (const g of goals) {
      if (g.status === 'ARCHIVED' || g.due_date !== key || !keepCat(g.category_id)) continue;
      const cat = catOf(g.category_id);
      const done = g.status === 'COMPLETED';
      out.push({ id: `g${g.id}`, kind: 'goal', title: g.title, color: cat?.color ?? '#B45309', category: cat?.name, allDay: true, from: null, to: null,
        done, overdue: !done && key < localDate(now), goal: g });
    }
  }
  // Goal and project tasks with a due date (supabase/projects.sql); milestones are marked
  if (kinds.has('task')) {
    for (const g of goals) {
      if (g.status === 'ARCHIVED' || !keepCat(g.category_id)) continue;
      for (const t of g.sub_plans ?? []) {
        if (t.due !== key) continue;
        out.push({ id: `t${t.id}`, kind: 'task', title: t.text, color: t.milestone ? '#7C3AED' : '#C2410C', allDay: true, from: null, to: null,
          done: t.done, overdue: !t.done && key < localDate(now), task: t, goal: g, milestone: t.milestone });
      }
    }
  }
  // Planned posts from the content planner (supabase/content.sql), on their day; posted ones on the day they went out
  if (kinds.has('content') && category === null) {
    for (const c of content ?? []) {
      const posted = c.stage === 'POSTED';
      if ((posted ? (c.postedOn ?? c.date) : c.date) !== key) continue;
      const from = c.time && !posted ? clockToMinutes(c.time) : null;
      out.push({ id: `c${c.id}`, kind: 'content', title: c.title, color: '#DB2777', allDay: from === null, from, to: from === null ? null : Math.min(24 * 60, from + 30),
        done: posted, overdue: !posted && key < localDate(now), content: c });
    }
  }
  const rank = { goal: 0, task: 1, content: 1.5, event: 2, plan: 3, habit: 4 };
  return out.sort((a, b) => (a.allDay === b.allDay ? (a.from ?? 0) - (b.from ?? 0) || rank[a.kind] - rank[b.kind] : a.allDay ? -1 : 1));
}

/**
 * Side-by-side columns for timed items that overlap: adds { col, cols } to each (a copy).
 * Items that touch in a chain share one group, so their widths match.
 */
export function layoutTimed(items) {
  const list = items.filter((i) => !i.allDay).map((i) => ({ ...i })).sort((a, b) => a.from - b.from || b.to - a.to);
  let group = [], groupEnd = -1, ends = [];
  const close = () => { const n = Math.max(1, ends.length); group.forEach((i) => { i.cols = n; }); group = []; ends = []; };
  for (const it of list) {
    if (it.from >= groupEnd && group.length) close();
    let col = ends.findIndex((end) => end <= it.from);
    if (col === -1) { col = ends.length; ends.push(it.to); } else ends[col] = it.to;
    it.col = col;
    group.push(it);
    groupEnd = Math.max(groupEnd, it.to);
  }
  close();
  return list;
}

/** Monday-first days of the week holding `d`. */
export const weekOf = (d) => { const m = addDays(d, -((d.getDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => addDays(m, i)); };

/** The 5 or 6 Monday-first weeks that cover a month, as arrays of Date. */
export function monthWeeks(year, month) {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const weeks = Math.ceil((offset + daysInMonth(year, month)) / 7);
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => new Date(year, month, 1 - offset + w * 7 + d)));
}

/** Moves the anchor date by n views (days, weeks, months or years). */
export function shiftAnchor(view, d, n) {
  if (view === 'day') return addDays(d, n);
  if (view === 'week') return addDays(d, 7 * n);
  if (view === 'month') return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), daysInMonth(d.getFullYear(), d.getMonth() + n)));
  return new Date(d.getFullYear() + n, d.getMonth(), Math.min(d.getDate(), daysInMonth(d.getFullYear() + n, d.getMonth())));
}

/** The heading for a view: "2026", "November 2026", "9 – 15 Nov 2026", "Wednesday 11 November 2026". */
export function viewTitle(view, d) {
  if (view === 'year') return String(d.getFullYear());
  if (view === 'month') return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  if (view === 'day') return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const w = weekOf(d), a = w[0], b = w[6];
  const sameMonth = a.getMonth() === b.getMonth();
  return `${a.toLocaleDateString(undefined, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} – ${b.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

/** An event's form values → the API's fields, with the problem (if any) to show instead of saving. */
export function eventFields(f) {
  const title = f.title.trim();
  if (!title) return { problem: 'Give the event a name.' };
  if (!f.start) return { problem: 'Pick the day it starts.' };
  const end = f.end || f.start;
  if (end < f.start) return { problem: 'It cannot end before it starts.' };
  if (dayDiff(f.start, end) > 366) return { problem: 'An event can last a year at most.' };
  if (f.repeat !== 'NONE' && dayDiff(f.start, end) >= 7) return { problem: 'A repeating event must last less than a week.' };
  const timed = !f.allDay;
  if (timed && !f.startTime) return { problem: 'Pick a start time, or make it all day.' };
  if (timed && f.endTime && end === f.start && f.endTime <= f.startTime) return { problem: 'It has to end after it starts.' };
  if (f.repeat !== 'NONE' && f.until && f.until < f.start) return { problem: 'It cannot stop repeating before it starts.' };
  return {
    fields: {
      title, start: f.start, end, startTime: timed ? f.startTime : null, endTime: timed && f.endTime ? f.endTime : null,
      repeat: f.repeat, until: f.repeat !== 'NONE' && f.until ? f.until : null, categoryId: f.categoryId ?? null,
      location: f.location?.trim() || null, notes: f.notes?.trim() || null, remind: timed && f.remind !== '' && f.remind != null ? Number(f.remind) : null,
    },
  };
}

/** Event reminders in [from, to]: [{ id, title, at, key, startAt }], one per occurrence. */
export function eventReminders(events, from, to) {
  const out = [];
  for (let d = parseDay(localDate(from)); d <= to; d = addDays(d, 1)) {
    const key = localDate(d);
    for (const o of eventsOn(events.filter((e) => e.remind != null && e.startTime), key)) {
      if (!o.first) continue;
      const startAt = new Date(`${key}T${o.ev.startTime}`);
      const at = new Date(startAt.getTime() - o.ev.remind * 60000);
      if (at >= from && at <= to) out.push({ id: `ev${o.ev.id}@${key}`, title: o.ev.title, at, key, startAt });
    }
  }
  return out;
}

/** "10:30" → "10:30 AM" in the user's style. */
export const clock = (t) => (t ? new Date(`2000-01-01T${t}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '');
export const minutesClock = (m) => clock(`${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
