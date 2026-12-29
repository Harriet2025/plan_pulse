// Progress by area of life (School, Health…) for a day, week, month or year: what the dashboards' charts show.
// Pure functions over what the app already has (goals with steps, day plans and habits, events), unit-tested.
//   * A plan or habit belongs to an area by its own category, or else by the goal its step comes from.
//   * "Due" counts every day a plan or habit happens in the period, up to today. "Done" counts those ticked.
//   * Goal steps count when the goal is of that period (a week's goals for the week…) or, for a day, when ticked that day.
//   * Progress = (plans and habits done + goal steps done) ÷ (plans and habits due + goal steps), as a whole percent.

import { addDays, isoWeekday, localDate, occursOn, parseDay, periodEnd, periodStart } from './utils';

export const PERIOD_TABS = [
  { id: 'DAILY', label: 'Day' }, { id: 'WEEKLY', label: 'Week' }, { id: 'MONTHLY', label: 'Month' }, { id: 'YEARLY', label: 'Year' },
];

/** { from, to, today } as YYYY-MM-DD for the period holding `now`; `to` never goes past today. */
export function periodRange(period, now) {
  const today = localDate(now);
  const from = localDate(periodStart(period, now));
  const end = localDate(period === 'DAILY' ? now : periodEnd(period, now));
  return { from, to: end < today ? end : today, end, today };
}

/** Each day from `from` to `to`, inclusive. */
export function daysBetween(from, to) {
  const out = [];
  for (let d = parseDay(from); localDate(d) <= to; d = addDays(d, 1)) out.push(localDate(d));
  return out;
}

/** The area of a plan or habit: its own, or its goal's (when it was scheduled for a goal's step). */
export function planArea(plan, goals) {
  if (plan.categoryId) return plan.categoryId;
  if (!plan.subPlanId) return null;
  const g = goals.find((x) => x.sub_plans.some((t) => t.id === plan.subPlanId));
  return g?.category_id ?? null;
}

/** Plans and habits on one day: [{ plan, area, done }] (skipped days and "N a week" habits not done that day left out). */
function dayItems(dayPlans, goals, key, areaOf) {
  const out = [];
  for (const p of dayPlans) {
    if (!occursOn(p, key) || p.marks?.[key] === 'SKIPPED') continue;
    if (p.perWeek && p.marks?.[key] !== 'DONE') continue;
    out.push({ plan: p, area: areaOf(p), done: p.marks?.[key] === 'DONE' });
  }
  return out;
}

const goalInPeriod = (g, period, from) => g.timeframe === period
  && (g.status === 'ACTIVE' || (g.status === 'COMPLETED' && g.completed_at && localDate(new Date(g.completed_at)) >= from));

/**
 * Totals for one area (categoryId) or every area (null), for the period: { plansDue, plansDone, stepsTotal, stepsDone,
 * done, due, pct, minutesDone, habitsDue, habitsDone, goals: [goal] }.
 */
export function areaStats({ goals, dayPlans }, categoryId, period, now) {
  const { from, to } = periodRange(period, now);
  const cache = new Map();
  const areaOf = (p) => { if (!cache.has(p.id)) cache.set(p.id, planArea(p, goals)); return cache.get(p.id); };
  const mine = (area) => categoryId == null || area === categoryId;
  let plansDue = 0, plansDone = 0, minutesDone = 0, habitsDue = 0, habitsDone = 0;
  for (const key of daysBetween(from, to)) {
    for (const it of dayItems(dayPlans, goals, key, areaOf)) {
      if (!mine(it.area)) continue;
      plansDue += 1;
      if (it.done) { plansDone += 1; minutesDone += it.plan.minutes ?? 0; }
      if (it.plan.kind === 'habit') { habitsDue += 1; if (it.done) habitsDone += 1; }
    }
  }
  const areaGoals = goals.filter((g) => g.kind !== 'project' && (categoryId == null || g.category_id === categoryId));
  let stepsTotal = 0, stepsDone = 0;
  const inPeriod = period === 'DAILY' ? [] : areaGoals.filter((g) => goalInPeriod(g, period, from));
  for (const g of inPeriod) { stepsTotal += g.sub_plans.length; stepsDone += g.sub_plans.filter((t) => t.done).length; }
  if (period === 'DAILY') {
    for (const g of areaGoals) for (const t of g.sub_plans) if (t.done && t.doneAt && localDate(new Date(t.doneAt)) === to) { stepsDone += 1; stepsTotal += 1; }
  }
  const done = plansDone + stepsDone, due = plansDue + stepsTotal;
  return { plansDue, plansDone, stepsTotal, stepsDone, done, due, pct: due ? Math.round((100 * done) / due) : null, minutesDone, habitsDue, habitsDone, goals: inPeriod };
}

/**
 * What got done on each day of the period, split by area: [{ key, total, byArea: { [areaId | 'none']: n } }].
 * A year is grouped by month instead: key 'YYYY-MM'.
 */
export function doneByDay({ goals, dayPlans }, period, now, categoryId = null) {
  const { from, end, today } = periodRange(period, now);
  const cache = new Map();
  const areaOf = (p) => { if (!cache.has(p.id)) cache.set(p.id, planArea(p, goals)); return cache.get(p.id); };
  const stepDays = new Map();   // day -> [area]
  for (const g of goals) for (const t of g.sub_plans) {
    if (!t.done || !t.doneAt) continue;
    const k = localDate(new Date(t.doneAt));
    if (!stepDays.has(k)) stepDays.set(k, []);
    stepDays.get(k).push(g.category_id ?? null);
  }
  const span = period === 'DAILY' ? daysBetween(localDate(addDays(parseDay(today), -6)), today) : daysBetween(from, end);
  const days = span.map((key) => {
    const byArea = {};
    let total = 0;
    if (key <= today) {
      const add = (a) => { if (categoryId != null && a !== categoryId) return; const k = a ?? 'none'; byArea[k] = (byArea[k] ?? 0) + 1; total += 1; };
      for (const it of dayItems(dayPlans, goals, key, areaOf)) if (it.done) add(it.area);
      for (const a of stepDays.get(key) ?? []) add(a);
    }
    return { key, total, byArea, future: key > today };
  });
  if (period !== 'YEARLY') return days;
  const months = new Map();
  for (const d of days) {
    const m = d.key.slice(0, 7);
    if (!months.has(m)) months.set(m, { key: m, total: 0, byArea: {}, future: true });
    const x = months.get(m);
    x.total += d.total;
    if (!d.future) x.future = false;
    for (const [k, n] of Object.entries(d.byArea)) x.byArea[k] = (x.byArea[k] ?? 0) + n;
  }
  return [...months.values()];
}

/** Monday to Sunday of the week holding `now`, each with its timed and untimed plans and events. */
export function weekSchedule({ dayPlans, events, goals }, now, eventsOn, categoryId = null) {
  const monday = addDays(now, 1 - isoWeekday(now));
  return Array.from({ length: 7 }, (_, i) => {
    const key = localDate(addDays(monday, i));
    const items = [];
    for (const p of dayPlans) {
      if (!occursOn(p, key) || p.marks?.[key] === 'SKIPPED' || (p.perWeek && p.marks?.[key] !== 'DONE')) continue;
      const area = planArea(p, goals);
      if (categoryId != null && area !== categoryId) continue;
      items.push({ id: `p${p.id}`, kind: p.kind === 'habit' ? 'habit' : 'plan', title: p.title, time: p.start, area, done: p.marks?.[key] === 'DONE', plan: p });
    }
    for (const o of eventsOn(events, key)) {
      if (categoryId != null && o.ev.categoryId !== categoryId) continue;
      items.push({ id: `e${o.ev.id}`, kind: 'event', title: o.ev.title, time: o.ev.startTime, area: o.ev.categoryId ?? null, done: false });
    }
    items.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
    return { key, items };
  });
}

/** Goals and events with a date in the next `days` days (and goals already late): [{ key, title, kind, area, late }]. */
export function deadlines({ goals, events }, now, eventsOn, days = 14, categoryId = null) {
  const today = localDate(now);
  const out = [];
  for (const g of goals) {
    if (g.status !== 'ACTIVE' || !g.due_date || (categoryId != null && g.category_id !== categoryId)) continue;
    if (g.due_date > localDate(addDays(now, days))) continue;
    out.push({ id: `g${g.id}`, key: g.due_date, title: g.title, kind: g.kind === 'project' ? 'Project' : 'Goal', area: g.category_id ?? null, late: g.due_date < today, goal: g });
  }
  for (let n = 0; n <= days; n++) {
    const key = localDate(addDays(now, n));
    for (const o of eventsOn(events, key)) {
      if (!(o.first || n === 0) || (categoryId != null && o.ev.categoryId !== categoryId)) continue;
      out.push({ id: `e${o.ev.id}-${key}`, key, title: o.ev.title, kind: 'Event', area: o.ev.categoryId ?? null, late: false, time: o.ev.startTime });
    }
  }
  return out.sort((a, b) => a.key.localeCompare(b.key) || (a.time ?? '99').localeCompare(b.time ?? '99'));
}
