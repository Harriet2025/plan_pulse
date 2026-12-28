// Habits (supabase/habits.sql): repeating day plans with kind 'habit'. Their check-ins are the plan's marks, so this
// file only works things out from them: what is due, streaks, completion and history. Pure functions, unit-tested.
//   * A day habit (every day, or chosen weekdays) is due on the days it repeats; its streak counts those days.
//   * A weekly-target habit ("3 times a week", perWeek) can be done on any day; it succeeds week by week.
// Today never breaks a streak: there is still time.

import { addDays, isoWeekday, localDate, occursOn, parseDay, repeatText } from './utils';

export const isHabit = (p) => p.kind === 'habit';
export const habitsOf = (dayPlans) => dayPlans.filter(isHabit);
export const doneOn = (h, key) => h.marks?.[key] === 'DONE';
const mondayOf = (d) => addDays(d, 1 - isoWeekday(d));
const started = (h, key) => key >= h.date && (!h.until || key <= h.until);

/** Due on this day: a day habit on its repeat days; a weekly-target habit on any day. Skipped days are not due. */
export const dueOn = (h, key) => occursOn(h, key) && h.marks?.[key] !== 'SKIPPED';

/** How many times it was done in the Monday-to-Sunday week that holds `d`. */
export function doneInWeek(h, d) {
  const m = mondayOf(d);
  let n = 0;
  for (let i = 0; i < 7; i++) if (doneOn(h, localDate(addDays(m, i)))) n += 1;
  return n;
}

/** "Every day", "Mon, Wed, Fri", "3 times a week"… */
export const scheduleText = (h) => (h.perWeek ? (h.perWeek === 1 ? 'Once a week' : `${h.perWeek} times a week`) : repeatText(h));

/** The current streak: { count, unit: 'day' | 'week' }. */
export function streak(h, today = new Date()) {
  const todayKey = localDate(today);
  if (h.perWeek) {
    let n = 0;
    let m = mondayOf(today);
    if (doneInWeek(h, m) >= h.perWeek) n += 1;           // this week counts once it is met
    m = addDays(m, -7);
    while (localDate(addDays(m, 6)) >= h.date && doneInWeek(h, m) >= h.perWeek) { n += 1; m = addDays(m, -7); }
    return { count: n, unit: 'week' };
  }
  let n = 0;
  let d = today;
  for (let guard = 0; guard < 4000; guard += 1, d = addDays(d, -1)) {
    const k = localDate(d);
    if (k < h.date) break;
    if (!dueOn(h, k)) continue;
    if (doneOn(h, k)) n += 1;
    else if (k !== todayKey) break;
  }
  return { count: n, unit: 'day' };
}

/** The longest streak since the habit started, in the same unit. */
export function bestStreak(h, today = new Date()) {
  const todayKey = localDate(today);
  let best = 0, run = 0;
  if (h.perWeek) {
    for (let m = mondayOf(parseDay(h.date)); localDate(m) <= todayKey; m = addDays(m, 7)) {
      const met = doneInWeek(h, m) >= h.perWeek;
      const current = localDate(m) === localDate(mondayOf(today));
      if (met) { run += 1; best = Math.max(best, run); } else if (!current) run = 0;
    }
    return { count: best, unit: 'week' };
  }
  for (let d = parseDay(h.date); localDate(d) <= todayKey; d = addDays(d, 1)) {
    const k = localDate(d);
    if (!dueOn(h, k)) continue;
    if (doneOn(h, k)) { run += 1; best = Math.max(best, run); } else if (k !== todayKey) run = 0;
  }
  return { count: best, unit: 'day' };
}

/** Check-ins up to today. */
export const totalDone = (h, today = new Date()) => Object.entries(h.marks ?? {}).filter(([k, s]) => s === 'DONE' && k <= localDate(today)).length;

/**
 * How much of the last `days` days was done, as a whole percentage (null when nothing was due yet).
 * Day habits: done ÷ due days (today only counts once done). Weekly targets: done ÷ (target × weeks), at most 100.
 */
export function completion(h, today = new Date(), days = 30) {
  const todayKey = localDate(today);
  const from = [h.date, localDate(addDays(today, -(days - 1)))].sort()[1];
  if (from > todayKey) return null;
  let done = 0, due = 0, span = 0;
  for (let d = parseDay(from); localDate(d) <= todayKey; d = addDays(d, 1)) {
    const k = localDate(d);
    span += 1;
    if (h.perWeek) { if (doneOn(h, k)) done += 1; continue; }
    if (!dueOn(h, k)) continue;
    if (doneOn(h, k)) { done += 1; due += 1; } else if (k !== todayKey) due += 1;
  }
  if (h.perWeek) {
    const expected = (h.perWeek * span) / 7;
    return expected > 0 ? Math.min(100, Math.round((done / expected) * 100)) : null;
  }
  return due ? Math.round((done / due) * 100) : null;
}

/**
 * The last `weeks` weeks as columns of 7 days (Monday first): { key, state }, where state is
 * 'done' | 'missed' | 'open' (due today, not done yet) | 'free' (not a day it repeats) | 'future' | 'before'.
 */
export function history(h, today = new Date(), weeks = 12) {
  const todayKey = localDate(today);
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, i) => {
    const key = localDate(addDays(first, w * 7 + i));
    let state;
    if (key > todayKey) state = 'future';
    else if (!started(h, key)) state = 'before';
    else if (doneOn(h, key)) state = 'done';
    else if (h.perWeek || !dueOn(h, key)) state = 'free';
    else state = key === todayKey ? 'open' : 'missed';
    return { key, state };
  }));
}

/** Per week for the last `weeks` weeks: { monday, done, target } (target: the weekly goal, or the days it repeats). */
export function weeklyCounts(h, today = new Date(), weeks = 12) {
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) => {
    const m = addDays(first, w * 7);
    let target = h.perWeek ?? 0;
    if (!h.perWeek) for (let i = 0; i < 7; i++) { const k = localDate(addDays(m, i)); if (dueOn(h, k)) target += 1; }
    return { monday: localDate(m), done: doneInWeek(h, m), target };
  });
}

/** Streak milestones, and which have been reached (by the best streak). */
export function milestones(h, today = new Date()) {
  const best = bestStreak(h, today);
  const marks = best.unit === 'week' ? [4, 12, 26, 52] : [7, 30, 100, 365];
  return marks.map((n) => ({ n, unit: best.unit, reached: best.count >= n }));
}

/** Habits still to do today: day habits due and not done, weekly ones not done today and not yet met this week. */
export function openToday(habits, today = new Date()) {
  const k = localDate(today);
  return habits.filter((h) => started(h, k) && dueOn(h, k) && !doneOn(h, k) && !(h.perWeek && doneInWeek(h, today) >= h.perWeek));
}

// ---- Doses (supabase/habit_doses.sql): a habit taken several times a day at set times ("8 sachets of water")
export const hasDoses = (h) => !!h.doseTimes?.length;
/** Which doses were ticked on a day, as a Set of slot numbers (only slots that still exist). */
export const dosesOn = (h, key) => new Set((h.doses?.[key] ?? []).filter((s) => s < (h.doseTimes?.length ?? 0)));
/** { done, total } for a day. A habit marked done by hand counts as all doses taken. */
export function doseProgress(h, key) {
  const total = h.doseTimes?.length ?? 0;
  return { done: doneOn(h, key) ? total : dosesOn(h, key).size, total };
}
/** The next dose not ticked yet today: { slot, time, late } (late: its time has passed), or null. */
export function nextDose(h, key, nowMinutes) {
  const taken = dosesOn(h, key);
  if (doneOn(h, key)) return null;
  const i = (h.doseTimes ?? []).findIndex((_, s) => !taken.has(s));
  if (i < 0) return null;
  const t = h.doseTimes[i];
  return { slot: i, time: t, late: Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) < nowMinutes };
}
/** "sachet" → "sachets" when there is more than one. */
export const doseWord = (h, n) => { const w = h.doseLabel || 'time'; return n === 1 ? w : /s$/.test(w) ? w : `${w}s`; };
/** Evenly spaced times from `from` to `to` (HH:MM), `count` of them: 8 from 07:00 to 21:00 → 07:00, 09:00, ... */
export function spreadTimes(count, from = '07:00', to = '21:00') {
  const a = Number(from.slice(0, 2)) * 60 + Number(from.slice(3, 5));
  const b = Math.max(a, Number(to.slice(0, 2)) * 60 + Number(to.slice(3, 5)));
  const n = Math.max(1, Math.min(24, count));
  const step = n === 1 ? 0 : (b - a) / (n - 1);
  const out = Array.from({ length: n }, (_, i) => { const m = Math.round((a + step * i) / 5) * 5; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
  return [...new Set(out)];
}
/** The last dose ticked on a day (to undo it), or null. */
export const lastDose = (h, key) => { const s = [...dosesOn(h, key)]; return s.length ? Math.max(...s) : null; };
