import { goalPeriodKey, localDate, parseDay, periodEnd, periodLabel, periodRange } from './utils';

// The Goals books: one book per horizon (week, month, year). Each page of a book is one period that had goals,
// with every goal of that period and how it ended. Nothing is thrown away: a goal that was not reached stays on its
// page, marked "Not reached", with what you wrote about it.

/** How a goal stands: 'reached', 'going' (its period is still on), 'missed' (period over, still open: you can decide
 *  what to do), or 'rested' (not reached, and you let it go or tried again: it was archived). */
export function goalOutcome(g, today) {
  if (g.status === 'COMPLETED') return 'reached';
  if (g.status === 'ARCHIVED') return 'rested';
  const end = localDate(periodEnd(g.timeframe, g.due_date ? parseDay(g.due_date) : new Date(g.created_at ?? Date.now())));
  const due = g.due_date && g.due_date < end ? g.due_date : end;
  return due < localDate(today) ? 'missed' : 'going';
}

/** A short line of what was written: the free text, else the first answer. */
export function entryExcerpt(e, max = 220) {
  if (!e) return '';
  const text = (e.body?.trim() || Object.values(e.answers ?? {}).find((v) => typeof v === 'string' && v.trim()) || '').trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** The pages of one book, newest first: [{ key, label, range, goals, reached, total, review }]. */
export function bookPages({ goals, journal = [] }, horizon, today) {
  const byKey = new Map();
  for (const g of goals) {
    if (g.kind === 'project' || g.timeframe !== horizon) continue;
    const key = goalPeriodKey(g);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(g);
  }
  const order = { going: 0, missed: 1, reached: 2, rested: 3 };
  return [...byKey.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, list]) => {
    const d = parseDay(key);
    const sorted = [...list].sort((a, b) => order[goalOutcome(a, today)] - order[goalOutcome(b, today)] || a.id - b.id);
    return {
      key, label: periodLabel(horizon, d, today), range: periodRange(horizon, d), goals: sorted,
      reached: list.filter((g) => g.status === 'COMPLETED').length, total: list.length,
      review: journal.find((e) => e.kind === 'REVIEW' && e.period === horizon && e.period_key === key) ?? null,
    };
  });
}

/** A whole book in numbers, for its cover. */
export function bookSummary(pages) {
  const total = pages.reduce((n, p) => n + p.total, 0);
  const reached = pages.reduce((n, p) => n + p.reached, 0);
  return { pages: pages.length, total, reached };
}
