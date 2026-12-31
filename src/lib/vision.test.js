import { describe, expect, it } from 'vitest';
import { goalYear, letterIsOpen, quarterOf, wheelOfLife, yearClock } from './vision';

const cats = [{ id: 1, name: 'School', color: '#111' }, { id: 2, name: 'Health', color: '#222' }, { id: 9, name: 'Others', color: '#999' }];
const g = (id, f) => ({ id, kind: 'goal', status: 'ACTIVE', timeframe: 'WEEKLY', sub_plans: [], ...f });
const steps = (done, total) => Array.from({ length: total }, (_, i) => ({ id: i, done: i < done }));

describe('wheelOfLife', () => {
  it('moves with the weekly and monthly goals of that year, by area', () => {
    const goals = [
      g(1, { category_id: 1, due_date: '2027-02-07', status: 'COMPLETED', sub_plans: steps(3, 3) }),
      g(2, { category_id: 1, due_date: '2027-03-31', timeframe: 'MONTHLY', sub_plans: steps(1, 2) }),
      g(3, { category_id: 1, due_date: '2026-12-27', status: 'COMPLETED' }),            // another year
      g(4, { category_id: 2, due_date: '2027-12-31', timeframe: 'YEARLY', kind: 'project' }),   // projects left out
    ];
    const w = wheelOfLife({ goals, categories: cats }, 2027);
    expect(w.map((a) => a.name)).toEqual(['School', 'Health']);   // "Others" is not an area of life on the wheel
    expect(w[0]).toMatchObject({ goals: 2, reached: 1, smallReached: 1, score: 7.5 });
    expect(w[1]).toMatchObject({ goals: 0, score: 0 });
  });
});

describe('helpers', () => {
  it('year and quarter of a goal', () => {
    expect(goalYear({ due_date: '2027-05-02' })).toBe(2027);
    expect(quarterOf({ due_date: '2027-05-02' })).toBe(2);
    expect(quarterOf({ due_date: '2027-12-31' })).toBe(4);
  });
  it('the year clock before, during and after', () => {
    expect(yearClock(2027, new Date(2026, 11, 30))).toMatchObject({ state: 'before', startsIn: 2, days: 365 });
    expect(yearClock(2027, new Date(2027, 0, 1))).toMatchObject({ state: 'during', day: 1, left: 364 });
    expect(yearClock(2026, new Date(2027, 0, 2))).toMatchObject({ state: 'after', pct: 100 });
  });
  it('a letter opens on the last day of its year', () => {
    expect(letterIsOpen(2027, new Date(2027, 11, 30))).toBe(false);
    expect(letterIsOpen(2027, new Date(2027, 11, 31, 8))).toBe(true);
  });
});
