import { describe, expect, it } from 'vitest';
import { areaStats, daysBetween, deadlines, doneByDay, periodRange, planArea, planAreas, weekSchedule } from './areas';

// Wednesday 23 December 2026, noon
const now = new Date(2026, 11, 23, 12);
const plan = (f) => ({ id: 1, title: 'x', date: '2026-12-01', start: null, minutes: 30, repeat: 'NONE', days: [], until: null, marks: {}, kind: 'plan', perWeek: null, categoryId: null, subPlanId: null, ...f });
const goal = (f) => ({ id: 1, title: 'g', kind: 'goal', status: 'ACTIVE', timeframe: 'WEEKLY', category_id: 1, due_date: null, completed_at: null, sub_plans: [], ...f });
const noEvents = () => [];

describe('periods', () => {
  it('a week runs Monday to today', () => {
    expect(periodRange('WEEKLY', now)).toMatchObject({ from: '2026-12-21', to: '2026-12-23', end: '2026-12-27' });
    expect(periodRange('DAILY', now)).toMatchObject({ from: '2026-12-23', to: '2026-12-23' });
    expect(periodRange('YEARLY', now).from).toBe('2026-01-01');
  });
  it('lists the days between', () => expect(daysBetween('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']));
});

describe('areas', () => {
  const goals = [goal({ id: 5, category_id: 1, sub_plans: [{ id: 50, done: true, doneAt: '2026-12-22T10:00:00' }, { id: 51, done: false }] })];
  it('a plan takes its own area, or its goal step\'s', () => {
    expect(planArea(plan({ categoryId: 3 }), goals)).toBe(3);
    expect(planArea(plan({ subPlanId: 51 }), goals)).toBe(1);
    expect(planArea(plan({}), goals)).toBeNull();
  });
  it('counts plans due and done this week, with goal steps', () => {
    const dayPlans = [
      plan({ id: 1, repeat: 'DAILY', categoryId: 1, kind: 'habit', marks: { '2026-12-21': 'DONE', '2026-12-23': 'DONE' } }),
      plan({ id: 2, date: '2026-12-22', categoryId: 2, marks: { '2026-12-22': 'DONE' } }),
    ];
    const s = areaStats({ goals, dayPlans }, 1, 'WEEKLY', now);
    expect(s).toMatchObject({ plansDue: 3, plansDone: 2, habitsDue: 3, habitsDone: 2, stepsTotal: 2, stepsDone: 1, done: 3, due: 5, pct: 60, minutesDone: 60 });
    expect(areaStats({ goals, dayPlans }, null, 'WEEKLY', now)).toMatchObject({ plansDue: 4, plansDone: 3 });
    expect(areaStats({ goals: [], dayPlans: [] }, 1, 'WEEKLY', now).pct).toBeNull();
  });
  it('a plan can be in several areas: it counts fully in each, and is shared in the split', () => {
    const p = plan({ id: 7, date: '2026-12-22', areaIds: [2, 4], categoryId: 2, marks: { '2026-12-22': 'DONE' } });
    expect(planAreas(p, goals)).toEqual([2, 4]);
    expect(areaStats({ goals: [], dayPlans: [p] }, 2, 'WEEKLY', now)).toMatchObject({ plansDue: 1, plansDone: 1 });
    expect(areaStats({ goals: [], dayPlans: [p] }, 4, 'WEEKLY', now)).toMatchObject({ plansDue: 1, plansDone: 1 });
    expect(areaStats({ goals: [], dayPlans: [p] }, 3, 'WEEKLY', now).plansDue).toBe(0);
    const day = doneByDay({ goals: [], dayPlans: [p] }, 'WEEKLY', now).find((d) => d.key === '2026-12-22');
    expect(day.total).toBe(1);
    expect(day.byArea).toEqual({ 2: 0.5, 4: 0.5 });
    const wk = weekSchedule({ dayPlans: [p], events: [], goals: [] }, now, noEvents, 4);
    expect(wk.find((d) => d.key === '2026-12-22').items.map((i) => i.title)).toEqual(['x']);
  });
  it('a day counts only steps ticked that day', () => {
    const s = areaStats({ goals, dayPlans: [] }, 1, 'DAILY', new Date(2026, 11, 22, 12));
    expect(s).toMatchObject({ stepsDone: 1, stepsTotal: 1, pct: 100 });
  });
  it('splits what got done each day by area, and a year by month', () => {
    const dayPlans = [plan({ id: 1, date: '2026-12-21', categoryId: 2, marks: { '2026-12-21': 'DONE' } })];
    const week = doneByDay({ goals, dayPlans }, 'WEEKLY', now);
    expect(week).toHaveLength(7);
    expect(week[0]).toMatchObject({ key: '2026-12-21', total: 1, byArea: { 2: 1 } });
    expect(week[1]).toMatchObject({ total: 1, byArea: { 1: 1 } });
    expect(week[6].future).toBe(true);
    const year = doneByDay({ goals, dayPlans }, 'YEARLY', now);
    expect(year).toHaveLength(12);
    expect(year[11]).toMatchObject({ key: '2026-12', total: 2 });
    expect(doneByDay({ goals, dayPlans }, 'WEEKLY', now, 2)[1].total).toBe(0);
  });
  it('builds the week\'s schedule and the deadlines', () => {
    const dayPlans = [plan({ id: 1, repeat: 'WEEKLY', days: [1, 3], start: '09:00', categoryId: 1 })];
    const wk = weekSchedule({ dayPlans, events: [], goals }, now, noEvents);
    expect(wk.map((d) => d.items.length)).toEqual([1, 0, 1, 0, 0, 0, 0]);
    expect(weekSchedule({ dayPlans, events: [], goals }, now, noEvents, 2).every((d) => !d.items.length)).toBe(true);
    const dl = deadlines({ goals: [goal({ id: 9, due_date: '2026-12-20' }), goal({ id: 10, due_date: '2027-03-01' })], events: [] }, now, noEvents);
    expect(dl.map((d) => [d.id, d.late])).toEqual([['g9', true]]);
  });
});
