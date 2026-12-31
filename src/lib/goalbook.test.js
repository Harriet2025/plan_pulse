import { describe, expect, it } from 'vitest';
import { bookPages, bookSummary, entryExcerpt, goalOutcome } from './goalbook';

const today = new Date(2026, 11, 30);   // Wed 30 Dec 2026
const g = (id, f) => ({ id, title: `G${id}`, timeframe: 'WEEKLY', status: 'ACTIVE', sub_plans: [], kind: 'goal', ...f });

describe('goalOutcome', () => {
  it('reached, still going, missed or let go', () => {
    expect(goalOutcome(g(1, { status: 'COMPLETED', due_date: '2026-12-20' }), today)).toBe('reached');
    expect(goalOutcome(g(2, { due_date: '2027-01-03' }), today)).toBe('going');
    expect(goalOutcome(g(3, { due_date: '2026-12-20' }), today)).toBe('missed');
    expect(goalOutcome(g(4, { status: 'ARCHIVED', due_date: '2026-12-20' }), today)).toBe('rested');
  });
  it('a goal due today is still going', () => {
    expect(goalOutcome(g(5, { due_date: '2026-12-30' }), today)).toBe('going');
  });
});

describe('bookPages', () => {
  const goals = [
    g(1, { due_date: '2026-12-27', status: 'COMPLETED' }),
    g(2, { due_date: '2026-12-26' }),
    g(3, { due_date: '2027-01-03' }),
    g(4, { due_date: '2026-12-31', timeframe: 'MONTHLY' }),
    g(5, { due_date: '2027-01-03', kind: 'project' }),
  ];
  const journal = [{ kind: 'REVIEW', period: 'WEEKLY', period_key: '2026-12-21', body: 'A calm week.' }];
  it('one page per week, newest first, projects and other horizons left out', () => {
    const pages = bookPages({ goals, journal }, 'WEEKLY', today);
    expect(pages.map((p) => p.key)).toEqual(['2026-12-28', '2026-12-21']);
    expect(pages[1].goals.map((x) => x.id)).toEqual([2, 1]);   // missed before reached
    expect(pages[1].reached).toBe(1);
    expect(pages[1].review.body).toBe('A calm week.');
    expect(bookSummary(pages)).toEqual({ pages: 2, total: 3, reached: 1 });
  });
});

describe('entryExcerpt', () => {
  it('uses the text, else the first answer, and shortens it', () => {
    expect(entryExcerpt({ body: '', answers: { wins: 'Ran 5 km' } })).toBe('Ran 5 km');
    expect(entryExcerpt({ body: 'x'.repeat(300) }, 10)).toHaveLength(10);
    expect(entryExcerpt(null)).toBe('');
  });
});
