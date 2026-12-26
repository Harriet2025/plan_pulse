// Money: balances, monthly totals, budgets and savings, all worked out from the rows in supabase/money.sql.
// Amounts are always positive; the kind of entry says which way the money went:
//   INCOME    into an account          EXPENSE  out of an account
//   TRANSFER  from one account to another (not spending, not income)
//   SAVE      from an account into a savings goal       UNSAVE  back out of a savings goal into an account

export const CURRENCIES = [
  ['GHS', 'Ghana cedi'], ['NGN', 'Nigerian naira'], ['KES', 'Kenyan shilling'], ['ZAR', 'South African rand'],
  ['UGX', 'Ugandan shilling'], ['TZS', 'Tanzanian shilling'], ['XOF', 'West African CFA franc'], ['USD', 'US dollar'],
  ['GBP', 'British pound'], ['EUR', 'Euro'], ['CAD', 'Canadian dollar'],
];

export const ACCOUNT_KINDS = [
  { id: 'CASH', label: 'Cash' },
  { id: 'MOBILE', label: 'Mobile money' },
  { id: 'BANK', label: 'Bank' },
  { id: 'OTHER', label: 'Other' },
];

export const SPEND_CATEGORIES = ['Food', 'Transport', 'Rent', 'Airtime & data', 'School fees', 'Tithe', 'Offering', 'Family support',
  'Shopping', 'Bills', 'Health', 'Fun', 'Other'];
export const INCOME_CATEGORIES = ['Salary', 'Business sales', 'Allowance', 'Gifts', 'Side work', 'Other'];

// Colours for categories in bars and dots. Known categories keep theirs; any other gets one from its name.
const PALETTE = ['#C2410C', '#0F766E', '#7C3AED', '#B45309', '#2563EB', '#BE185D', '#4D7C0F', '#0369A1', '#9333EA', '#A16207', '#475569', '#DC2626'];
export function categoryColor(name) {
  const known = [...SPEND_CATEGORIES, ...INCOME_CATEGORIES].findIndex((c) => c.toLowerCase() === String(name ?? '').toLowerCase());
  if (known >= 0) return PALETTE[known % PALETTE.length];
  let h = 0;
  for (const ch of String(name ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

const cents = (n) => Math.round(n * 100) / 100;

/** "GH₵1,234.50". { sign: true } puts + in front of positive amounts; { whole: true } drops the pesewas. */
export function formatMoney(amount, currency = 'GHS', { sign = false, whole = false } = {}) {
  const n = Number(amount) || 0;
  let text;
  try {
    text = new Intl.NumberFormat('en', {
      style: 'currency', currency, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2,
    }).format(Math.abs(n));
  } catch {
    text = `${currency} ${Math.abs(n).toFixed(whole ? 0 : 2)}`;
  }
  if (n < 0) return `−${text}`;
  return sign && n > 0 ? `+${text}` : text;
}

export const monthOf = (date) => String(date ?? '').slice(0, 7);
export function shiftMonth(month, by) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export function monthLabel(month, short = false) {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', short ? { month: 'short' } : { month: 'long', year: 'numeric' });
}

/** Map of account id -> balance: the opening balance plus everything in, minus everything out. */
export function accountBalances(accounts, tx) {
  const bal = new Map(accounts.map((a) => [a.id, Number(a.opening) || 0]));
  const add = (id, n) => { if (bal.has(id)) bal.set(id, cents(bal.get(id) + n)); };
  for (const t of tx) {
    if (t.kind === 'INCOME' || t.kind === 'UNSAVE') add(t.accountId, t.amount);
    else if (t.kind === 'EXPENSE' || t.kind === 'SAVE') add(t.accountId, -t.amount);
    else if (t.kind === 'TRANSFER') { add(t.accountId, -t.amount); add(t.toAccountId, t.amount); }
  }
  return bal;
}

/** Money in the accounts that are still in use (archived ones are left out). */
export function totalBalance(accounts, balances) {
  return cents(accounts.filter((a) => !a.archived).reduce((sum, a) => sum + (balances.get(a.id) ?? 0), 0));
}

/** Map of savings goal id -> amount put in so far (put in minus taken out). */
export function savedAmounts(savings, tx) {
  const saved = new Map(savings.map((s) => [s.id, 0]));
  for (const t of tx) {
    if (!saved.has(t.savingsId)) continue;
    if (t.kind === 'SAVE') saved.set(t.savingsId, cents(saved.get(t.savingsId) + t.amount));
    if (t.kind === 'UNSAVE') saved.set(t.savingsId, cents(saved.get(t.savingsId) - t.amount));
  }
  return saved;
}

/** How a savings goal is going: { saved, left, pct, done, perMonth (to reach it by its date; null when the date is this month or gone), late }. */
export function savingsProgress(s, saved, today) {
  const left = cents(Math.max(0, s.target - saved));
  const pct = s.target > 0 ? Math.max(0, Math.min(100, Math.round((saved / s.target) * 100))) : 0;
  let perMonth = null;
  let late = false;
  if (s.targetDate && left > 0) {
    const months = (Number(s.targetDate.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(s.targetDate.slice(5, 7)) - Number(today.slice(5, 7));
    late = s.targetDate < today;
    perMonth = late || months < 1 ? null : cents(left / months);
  }
  return { saved, left, pct, done: left === 0, perMonth, late };
}

/** In, out and saved for one month ('YYYY-MM'). Transfers between accounts don't count either way. */
export function monthTotals(tx, month) {
  let income = 0, expense = 0, saved = 0;
  for (const t of tx) {
    if (monthOf(t.date) !== month) continue;
    if (t.kind === 'INCOME') income += t.amount;
    else if (t.kind === 'EXPENSE') expense += t.amount;
    else if (t.kind === 'SAVE') saved += t.amount;
    else if (t.kind === 'UNSAVE') saved -= t.amount;
  }
  return { income: cents(income), expense: cents(expense), saved: cents(saved), net: cents(income - expense) };
}

// ---- Periods: today, this week (Monday to Sunday), this month and this year, as 'YYYY-MM-DD' ranges

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const PERIODS = [
  { id: 'day', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'year', label: 'This year' },
];
/** { from, to } (both included) for the period that holds today ('YYYY-MM-DD'). */
export function periodRange(period, today) {
  const [y, m, d] = today.split('-').map(Number);
  if (period === 'day') return { from: today, to: today };
  if (period === 'week') {
    const start = new Date(y, m - 1, d - ((new Date(y, m - 1, d).getDay() + 6) % 7));
    return { from: ymd(start), to: ymd(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)) };
  }
  if (period === 'year') return { from: `${y}-01-01`, to: `${y}-12-31` };
  return { from: `${today.slice(0, 7)}-01`, to: ymd(new Date(y, m, 0)) };
}
const inRange = (t, from, to) => t.date >= from && t.date <= to;

/** In, out and saved between two dates (both included), like monthTotals. */
export function rangeTotals(tx, from, to) {
  let income = 0, expense = 0, saved = 0;
  for (const t of tx) {
    if (!inRange(t, from, to)) continue;
    if (t.kind === 'INCOME') income += t.amount;
    else if (t.kind === 'EXPENSE') expense += t.amount;
    else if (t.kind === 'SAVE') saved += t.amount;
    else if (t.kind === 'UNSAVE') saved -= t.amount;
  }
  return { income: cents(income), expense: cents(expense), saved: cents(saved), net: cents(income - expense) };
}

/** What an account holds, step by step: { opening, in, out, balance }. Moves and savings count as in or out. */
export function accountBreakdown(account, tx) {
  let inn = 0, out = 0;
  for (const t of tx) {
    if (t.accountId === account.id) {
      if (t.kind === 'INCOME' || t.kind === 'UNSAVE') inn += t.amount;
      else out += t.amount;
    } else if (t.kind === 'TRANSFER' && t.toAccountId === account.id) inn += t.amount;
  }
  const opening = Number(account.opening) || 0;
  return { opening, in: cents(inn), out: cents(out), balance: cents(opening + inn - out) };
}

// ---- Tithe: a share (usually 10%) of all money in, from the day tracking started. A tithe paid is a money-out
// entry in the category "Tithe" (older entries in "Tithe & offering" count too).

export const TITHE_CATEGORY = 'Tithe';
export const isTithePaid = (t) => t.kind === 'EXPENSE' && ['tithe', 'tithe & offering'].includes(String(t.category ?? '').trim().toLowerCase());
export const titheOf = (amount, percent) => cents((Number(amount) || 0) * (Number(percent) || 0) / 100);

/**
 * The tithe for a period, and overall. settings: { percent, since } (since may be null: from the first entry).
 * Returns { received, due, paid, entries: [{ t, due }], owed, ahead } where owed/ahead are for everything since the start
 * up to `to` (owed when less has been paid than is due, ahead when more).
 */
export function titheSummary(tx, { percent, since }, from, to) {
  const start = since || '0000-01-01';
  let received = 0, paid = 0, allDue = 0, allPaid = 0;
  const entries = [];
  for (const t of tx) {
    if (t.date < start || t.date > to) continue;
    if (t.kind === 'INCOME') {
      const due = titheOf(t.amount, percent);
      allDue += due;
      if (t.date >= from) { received += t.amount; entries.push({ t, due }); }
    } else if (isTithePaid(t)) {
      allPaid += t.amount;
      if (t.date >= from) paid += t.amount;
    }
  }
  entries.sort((a, b) => (a.t.date < b.t.date ? 1 : a.t.date > b.t.date ? -1 : b.t.id - a.t.id));
  const balance = cents(allDue - allPaid);
  return {
    received: cents(received), due: cents(entries.reduce((sum, e) => sum + e.due, 0)), paid: cents(paid), entries,
    owed: Math.max(0, balance), ahead: Math.max(0, -balance),
  };
}

const catKey = (c) => String(c ?? 'Other').trim().toLowerCase();

/** Spending (or income) in a month by category, biggest first: [{ category, total, share }]. */
export function byCategory(tx, month, kind = 'EXPENSE') {
  const totals = new Map();
  for (const t of tx) {
    if (t.kind !== kind || monthOf(t.date) !== month) continue;
    const k = catKey(t.category);
    const cur = totals.get(k) ?? { category: t.category ?? 'Other', total: 0 };
    cur.total = cents(cur.total + t.amount);
    totals.set(k, cur);
  }
  const list = [...totals.values()].sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
  const sum = list.reduce((s, c) => s + c.total, 0);
  return list.map((c) => ({ ...c, share: sum > 0 ? c.total / sum : 0 }));
}

/** Each budget with what has been spent against it in the month. state: 'ok', 'near' (80% or more) or 'over'. */
export function budgetStatus(budgets, tx, month) {
  const spent = new Map(byCategory(tx, month).map((c) => [catKey(c.category), c.total]));
  return budgets
    .map((b) => {
      const used = spent.get(catKey(b.category)) ?? 0;
      const pct = b.limit > 0 ? Math.round((used / b.limit) * 100) : 0;
      return { ...b, spent: used, left: cents(b.limit - used), pct, state: used > b.limit ? 'over' : pct >= 80 ? 'near' : 'ok' };
    })
    .sort((a, b) => b.pct - a.pct || a.category.localeCompare(b.category));
}

/** The last n months up to and including `month`, oldest first: [{ month, label, income, expense }]. */
export function lastMonths(tx, month, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const m = shiftMonth(month, i - (n - 1));
    const { income, expense } = monthTotals(tx, m);
    return { month: m, label: monthLabel(m, true), income, expense };
  });
}

/** Entries that match the filters, newest first. { month ('all' or 'YYYY-MM'), kind ('all', 'in', 'out', 'move'), accountId, query } */
export function filterTx(tx, { month = 'all', kind = 'all', accountId = 'all', query = '' } = {}) {
  const words = query.trim().toLowerCase();
  return tx
    .filter((t) => month === 'all' || monthOf(t.date) === month)
    .filter((t) => kind === 'all'
      || (kind === 'in' && t.kind === 'INCOME')
      || (kind === 'out' && t.kind === 'EXPENSE')
      || (kind === 'move' && ['TRANSFER', 'SAVE', 'UNSAVE'].includes(t.kind)))
    .filter((t) => accountId === 'all' || String(t.accountId) === String(accountId) || String(t.toAccountId) === String(accountId))
    .filter((t) => !words || `${t.category ?? ''} ${t.note ?? ''}`.toLowerCase().includes(words))
    .sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
}

/** Entries grouped by month, newest month first: [{ month, items }]. */
export function groupByMonth(list) {
  const groups = [];
  for (const t of list) {
    const m = monthOf(t.date);
    if (groups.at(-1)?.month !== m) groups.push({ month: m, items: [] });
    groups.at(-1).items.push(t);
  }
  return groups;
}

/** How an entry reads in a list: { title, detail, amount (signed, from the account's side), tone }. */
export function describeTx(t, accounts, savings) {
  const acc = (id) => accounts.find((a) => a.id === id)?.name ?? 'Deleted account';
  const sav = (id) => savings.find((s) => s.id === id)?.name ?? 'Savings';
  switch (t.kind) {
    case 'INCOME': return { title: t.note || t.category, detail: `${t.category} · into ${acc(t.accountId)}`, amount: t.amount, tone: 'in' };
    case 'EXPENSE': return { title: t.note || t.category, detail: `${t.category} · from ${acc(t.accountId)}`, amount: -t.amount, tone: 'out' };
    case 'TRANSFER': return { title: t.note || 'Moved money', detail: `${acc(t.accountId)} → ${acc(t.toAccountId)}`, amount: t.amount, tone: 'move' };
    case 'SAVE': return { title: t.note || `Saved for ${sav(t.savingsId)}`, detail: `${acc(t.accountId)} → ${sav(t.savingsId)}`, amount: t.amount, tone: 'save' };
    case 'UNSAVE': return { title: t.note || `Took out of ${sav(t.savingsId)}`, detail: `${sav(t.savingsId)} → ${acc(t.accountId)}`, amount: t.amount, tone: 'move' };
    default: return { title: t.note || '', detail: '', amount: t.amount, tone: 'move' };
  }
}

const KIND_WORDS = { INCOME: 'Money in', EXPENSE: 'Money out', TRANSFER: 'Moved', SAVE: 'Saved', UNSAVE: 'Taken from savings' };
const csvCell = (v) => {
  const s = String(v ?? '');
  // Quote anything with commas, quotes or line breaks, and stop spreadsheets reading a cell as a formula
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
/** A spreadsheet-friendly CSV of the entries. */
export function toCsv(list, accounts, savings) {
  const acc = (id) => accounts.find((a) => a.id === id)?.name ?? '';
  const sav = (id) => savings.find((s) => s.id === id)?.name ?? '';
  const rows = [['Date', 'Type', 'Amount', 'Category', 'From', 'To', 'Note']];
  for (const t of list) {
    const from = t.kind === 'INCOME' ? '' : t.kind === 'UNSAVE' ? sav(t.savingsId) : acc(t.accountId);
    const to = t.kind === 'INCOME' || t.kind === 'UNSAVE' ? acc(t.accountId) : t.kind === 'TRANSFER' ? acc(t.toAccountId) : t.kind === 'SAVE' ? sav(t.savingsId) : '';
    rows.push([t.date, KIND_WORDS[t.kind] ?? t.kind, t.amount.toFixed(2), t.category ?? '', from, to, t.note ?? '']);
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

/** Categories to offer when adding an entry: the user's own (most used first), then the suggestions. */
export function categoryChoices(tx, kind) {
  const base = kind === 'INCOME' ? INCOME_CATEGORIES : SPEND_CATEGORIES;
  const used = new Map();
  for (const t of tx) {
    if (t.kind !== kind || !t.category) continue;
    const prev = used.get(catKey(t.category));
    // Keep the first spelling seen (lists are newest first), or the suggestion's spelling
    const name = base.find((c) => catKey(c) === catKey(t.category)) ?? prev?.name ?? t.category;
    used.set(catKey(t.category), { name, n: (prev?.n ?? 0) + 1 });
  }
  const mine = [...used.values()].sort((a, b) => b.n - a.n).map((u) => u.name);
  const seen = new Set(mine.map(catKey));
  return [...mine, ...base.filter((c) => !seen.has(catKey(c)))];
}
