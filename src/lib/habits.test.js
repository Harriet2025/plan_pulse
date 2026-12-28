import { describe, expect, it } from 'vitest';
import { bestStreak, completion, doseProgress, doseWord, nextDose, spreadTimes, doneInWeek, dueOn, history, milestones, openToday, scheduleText, streak, totalDone, weeklyCounts } from './habits';
import { plansOn } from './utils';

// Wednesday 23 December 2026
const TODAY = new Date(2026, 11, 23);
const D = (n) => { const d = new Date(2026, 11, 23 + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const done = (...ns) => Object.fromEntries(ns.map((n) => [D(n), 'DONE']));
const H = (f) => ({ id: 1, kind: 'habit', title: 'h', date: D(-60), repeat: 'DAILY', days: [], until: null, perWeek: null, marks: {}, ...f });

describe('day habits', () => {
  const water = H({ marks: done(-1, -2, -3, -5, -6) });
  it('count a streak back from yesterday while today is still open', () => {
    expect(streak(water, TODAY)).toEqual({ count: 3, unit: 'day' });
    expect(streak({ ...water, marks: { ...water.marks, ...done(0) } }, TODAY).count).toBe(4);
  });
  it('a missed day breaks it; the best is remembered', () => {
    const h = H({ marks: done(-10, -9, -8, -7, -6, -4, -1) });
    expect(streak(h, TODAY).count).toBe(1);
    expect(bestStreak(h, TODAY).count).toBe(5);
  });
  it('days it does not repeat on do not break a weekday habit', () => {
    // Mon–Fri. 23 Dec 2026 is a Wednesday: Mon 21, Tue 22, then Fri 18, Thu 17 …
    const h = H({ repeat: 'WEEKLY', days: [1, 2, 3, 4, 5], marks: done(-1, -2, -5, -6) });
    expect(streak(h, TODAY).count).toBe(4);
  });
  it('skipped days are not due and do not break it', () => {
    const h = H({ marks: { ...done(-1, -3), [D(-2)]: 'SKIPPED' } });
    expect(dueOn(h, D(-2))).toBe(false);
    expect(streak(h, TODAY).count).toBe(2);
  });
  it('completion counts due days; today only once done', () => {
    const h = H({ date: D(-9), marks: done(-9, -8, -7, -6, -5) });   // 10 days incl. today, 9 due so far, 5 done
    expect(completion(h, TODAY, 30)).toBe(56);
    expect(completion(H({ date: D(1) }), TODAY)).toBe(null);
  });
  it('history marks done, missed, free, open and future days', () => {
    const h = H({ repeat: 'WEEKLY', days: [1, 3, 5], date: D(-14), marks: done(-2) });   // Mon 21 done
    const last = history(h, TODAY, 2)[1];   // this week, Monday 21 …
    expect(last.map((c) => c.state)).toEqual(['done', 'free', 'open', 'future', 'future', 'future', 'future']);
    const before = history(h, TODAY, 4)[0];
    expect(before.every((c) => c.state === 'before')).toBe(true);
  });
  it('weekly counts give done and how many days were due', () => {
    const h = H({ repeat: 'WEEKLY', days: [1, 3, 5], marks: done(-2, -5, -7) });
    const [prev, cur] = weeklyCounts(h, TODAY, 2);
    expect(prev).toMatchObject({ done: 2, target: 3 });
    expect(cur).toMatchObject({ done: 1, target: 3 });
  });
  it('milestones follow the best streak', () => {
    const h = H({ marks: done(...Array.from({ length: 8 }, (_, i) => -i - 1)) });
    expect(milestones(h, TODAY).map((m) => m.reached)).toEqual([true, false, false, false]);
  });
});

describe('weekly-target habits', () => {
  // 3 times a week. This week (Mon 21 – Sun 27): done Mon. Last week (14–20): 3. The week before (7–13): 3. Before that: 1.
  const gym = H({ perWeek: 3, marks: done(-2, -3, -5, -7, -10, -12, -14, -20) });
  it('count weeks met, the current one once it is met', () => {
    expect(doneInWeek(gym, TODAY)).toBe(1);
    expect(streak(gym, TODAY)).toEqual({ count: 2, unit: 'week' });
    expect(streak({ ...gym, marks: { ...gym.marks, ...done(0, -1) } }, TODAY).count).toBe(3);
    expect(bestStreak(gym, TODAY).count).toBe(2);
  });
  it('can be done any day, but only shows in a day\u2019s plans when it was done', () => {
    expect(dueOn(gym, D(0))).toBe(true);
    expect(plansOn([gym], D(0))).toHaveLength(0);
    expect(plansOn([gym], D(-2))).toHaveLength(1);
  });
  it('is open today until the week is met', () => {
    expect(openToday([gym], TODAY)).toHaveLength(1);
    expect(openToday([{ ...gym, marks: { ...gym.marks, ...done(-1, 0) } }], TODAY)).toHaveLength(0);
  });
  it('schedule text', () => {
    expect(scheduleText(gym)).toBe('3 times a week');
    expect(scheduleText(H({ perWeek: 1 }))).toBe('Once a week');
    expect(scheduleText(H({}))).toBe('Every day');
  });
  it('completion is done against the weekly target', () => {
    const h = H({ perWeek: 2, date: D(-13), marks: done(-12, -10, -5, -3) });   // 14 days → 4 expected
    expect(completion(h, TODAY, 30)).toBe(100);
    expect(totalDone(h, TODAY)).toBe(4);
  });
});

describe('doses', () => {
  const h = { kind: 'habit', date: '2026-12-01', repeat: 'DAILY', days: [], marks: {}, doseTimes: ['07:00', '12:00', '18:00'], doseLabel: 'sachet', doses: { '2026-12-28': [0, 2, 5] } };
  it('counts ticked doses, ignoring slots that no longer exist', () => {
    expect(doseProgress(h, '2026-12-28')).toEqual({ done: 2, total: 3 });
    expect(doseProgress(h, '2026-12-27')).toEqual({ done: 0, total: 3 });
  });
  it('a habit marked done counts every dose', () => {
    expect(doseProgress({ ...h, marks: { '2026-12-27': 'DONE' } }, '2026-12-27')).toEqual({ done: 3, total: 3 });
  });
  it('finds the next dose and whether it is late', () => {
    expect(nextDose(h, '2026-12-28', 13 * 60)).toEqual({ slot: 1, time: '12:00', late: true });
    expect(nextDose(h, '2026-12-27', 6 * 60)).toEqual({ slot: 0, time: '07:00', late: false });
    expect(nextDose({ ...h, doses: { '2026-12-28': [0, 1, 2] } }, '2026-12-28', 0)).toBeNull();
  });
  it('names doses', () => {
    expect(doseWord(h, 1)).toBe('sachet');
    expect(doseWord(h, 8)).toBe('sachets');
    expect(doseWord({}, 2)).toBe('times');
  });
  it('spreads times through the day', () => {
    expect(spreadTimes(8, '07:00', '21:00')).toEqual(['07:00', '09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00']);
    expect(spreadTimes(1)).toEqual(['07:00']);
    expect(spreadTimes(3, '08:00', '20:00')).toEqual(['08:00', '14:00', '20:00']);
  });
});
