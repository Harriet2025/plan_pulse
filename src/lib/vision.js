import { parseDay, progressOf } from './utils';

// The vision board's numbers. Nothing here is typed in by hand: the wheel of life moves as weekly, monthly and yearly
// goals in each area get done during that year, because the year is made of its weeks and months.

/** The year a goal belongs to: the year of its due date (else when it was made). */
export const goalYear = (g) => (g.due_date ? Number(g.due_date.slice(0, 4)) : new Date(g.created_at ?? Date.now()).getFullYear());
/** Which quarter (1-4) a goal's due date falls in. */
export const quarterOf = (g) => (g.due_date ? Math.floor((Number(g.due_date.slice(5, 7)) - 1) / 3) + 1 : 4);

/**
 * The wheel of life for a year: per area, a score from 0 to 10 made from how far that area's goals of the year got
 * (each goal counts by its share of steps done; a reached goal counts in full), and the counts behind it.
 * [{ id, name, color, score, goals, reached, smallReached }] — smallReached = weekly and monthly goals reached.
 */
export function wheelOfLife({ goals, categories }, year) {
  return categories.filter((c) => c.name !== 'Others').map((c) => {
    const mine = goals.filter((g) => g.kind !== 'project' && g.category_id === c.id && goalYear(g) === year);
    const reached = mine.filter((g) => g.status === 'COMPLETED');
    const sum = mine.reduce((n, g) => n + (g.status === 'COMPLETED' ? 100 : progressOf(g)), 0);
    return {
      id: c.id, name: c.name, color: c.color, goals: mine.length, reached: reached.length,
      smallReached: reached.filter((g) => g.timeframe !== 'YEARLY').length,
      score: mine.length ? Math.round(sum / mine.length) / 10 : 0,
    };
  });
}

/** How far through a year we are: { day, days, pct, left, state: 'before' | 'during' | 'after', startsIn }. */
export function yearClock(year, now) {
  const start = new Date(year, 0, 1), end = new Date(year + 1, 0, 1);
  const days = Math.round((end - start) / 86400000);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (today < start) return { day: 0, days, pct: 0, left: days, state: 'before', startsIn: Math.round((start - today) / 86400000) };
  if (today >= end) return { day: days, days, pct: 100, left: 0, state: 'after', startsIn: 0 };
  const day = Math.round((today - start) / 86400000) + 1;
  return { day, days, pct: Math.round((100 * day) / days), left: days - day, state: 'during', startsIn: 0 };
}

/** A letter to yourself opens on the last day of its year. */
export const letterOpens = (year) => parseDay(`${year}-12-31`);
export const letterIsOpen = (year, now) => now >= letterOpens(year);
