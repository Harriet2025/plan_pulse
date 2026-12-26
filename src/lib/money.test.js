import { describe, expect, it } from 'vitest';
import {
  accountBalances, budgetStatus, byCategory, categoryChoices, describeTx, filterTx, formatMoney, groupByMonth, lastMonths,
  monthTotals, savedAmounts, savingsProgress, shiftMonth, toCsv, totalBalance,
} from './money';

const accounts = [
  { id: 1, name: 'Cash', kind: 'CASH', opening: 150, archived: false },
  { id: 2, name: 'MoMo', kind: 'MOBILE', opening: 0, archived: false },
  { id: 3, name: 'Old bank', kind: 'BANK', opening: 40, archived: true },
];
const savings = [{ id: 9, name: 'Laptop', target: 2000, targetDate: '2027-03-31' }];
let n = 0;
const tx = (kind, amount, date, f = {}) => ({ id: ++n, kind, amount, date, accountId: 2, toAccountId: null, savingsId: null, category: null, note: null, ...f });
const list = [
  tx('INCOME', 1200, '2026-11-01', { category: 'Salary' }),
  tx('EXPENSE', 45.5, '2026-11-03', { accountId: 1, category: 'Food' }),
  tx('EXPENSE', 20, '2026-11-04', { category: 'food' }),
  tx('EXPENSE', 300, '2026-11-05', { category: 'Rent' }),
  tx('TRANSFER', 200, '2026-11-06', { toAccountId: 1 }),
  tx('SAVE', 300, '2026-11-07', { savingsId: 9 }),
  tx('UNSAVE', 50, '2026-11-08', { savingsId: 9 }),
  tx('EXPENSE', 80, '2026-10-20', { category: 'Transport' }),
  tx('INCOME', 500, '2026-10-01', { category: 'Allowance' }),
];

describe('money', () => {
  it('shows amounts in the chosen currency', () => {
    expect(formatMoney(1234.5, 'GHS')).toBe('GH₵1,234.50');
    expect(formatMoney(-20, 'GHS')).toBe('−GH₵20.00');
    expect(formatMoney(20, 'GHS', { sign: true })).toBe('+GH₵20.00');
    expect(formatMoney(1234.5, 'NGN', { whole: true })).toBe('₦1,235');
  });
  it('works out each account balance from its opening balance and entries', () => {
    const bal = accountBalances(accounts, list);
    // Cash: 150 - 45.50 + 200 in from MoMo
    expect(bal.get(1)).toBe(304.5);
    // MoMo: +1200 +500 -20 -300 -80 -200 -300 +50
    expect(bal.get(2)).toBe(850);
    expect(bal.get(3)).toBe(40);
    expect(totalBalance(accounts, bal)).toBe(1154.5);   // the archived account is left out
  });
  it('counts what is in each savings goal', () => {
    const saved = savedAmounts(savings, list);
    expect(saved.get(9)).toBe(250);
    const p = savingsProgress(savings[0], 250, '2026-11-11');
    expect(p).toMatchObject({ left: 1750, pct: 13, done: false, late: false });
    expect(p.perMonth).toBe(437.5);   // four months to go
    expect(savingsProgress(savings[0], 2100, '2026-11-11')).toMatchObject({ left: 0, pct: 100, done: true, perMonth: null });
    expect(savingsProgress(savings[0], 10, '2027-05-01').late).toBe(true);
    expect(savingsProgress(savings[0], 10, '2027-03-05')).toMatchObject({ late: false, perMonth: null });   // the date is this month
  });
  it('totals a month, leaving transfers out', () => {
    expect(monthTotals(list, '2026-11')).toEqual({ income: 1200, expense: 365.5, saved: 250, net: 834.5 });
    expect(monthTotals(list, '2026-09')).toEqual({ income: 0, expense: 0, saved: 0, net: 0 });
  });
  it('groups spending by category, ignoring case', () => {
    const cats = byCategory(list, '2026-11');
    expect(cats.map((c) => [c.category, c.total])).toEqual([['Rent', 300], ['Food', 65.5]]);
    expect(cats[0].share).toBeCloseTo(300 / 365.5);
  });
  it('checks budgets against the month', () => {
    const b = budgetStatus([{ id: 1, category: 'food', limit: 60 }, { id: 2, category: 'Rent', limit: 350 }, { id: 3, category: 'Fun', limit: 100 }], list, '2026-11');
    expect(b.map((x) => [x.category, x.spent, x.state])).toEqual([['food', 65.5, 'over'], ['Rent', 300, 'near'], ['Fun', 0, 'ok']]);
    expect(b[0].left).toBe(-5.5);
  });
  it('lists the last months, oldest first', () => {
    const months = lastMonths(list, '2026-11', 3);
    expect(months.map((m) => [m.month, m.income, m.expense])).toEqual([['2026-09', 0, 0], ['2026-10', 500, 80], ['2026-11', 1200, 365.5]]);
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });
  it('filters and groups entries', () => {
    expect(filterTx(list, { kind: 'out' }).length).toBe(4);
    expect(filterTx(list, { kind: 'move' }).length).toBe(3);
    expect(filterTx(list, { accountId: 1 }).length).toBe(2);   // spent from Cash, and moved into it
    expect(filterTx(list, { query: 'FOOD' }).length).toBe(2);
    expect(groupByMonth(filterTx(list)).map((g) => [g.month, g.items.length])).toEqual([['2026-11', 7], ['2026-10', 2]]);
  });
  it('describes entries plainly', () => {
    expect(describeTx(list[1], accounts, savings)).toMatchObject({ title: 'Food', detail: 'Food · from Cash', amount: -45.5, tone: 'out' });
    expect(describeTx(list[4], accounts, savings).detail).toBe('MoMo → Cash');
    expect(describeTx(list[5], accounts, savings).title).toBe('Saved for Laptop');
  });
  it('exports a safe CSV', () => {
    const csv = toCsv([tx('EXPENSE', 5, '2026-11-09', { category: 'Food', note: '=HYPERLINK("x"), lunch' })], accounts, savings);
    const [head, row] = csv.split('\r\n');
    expect(head).toBe('Date,Type,Amount,Category,From,To,Note');
    expect(row).toBe('2026-11-09,Money out,5.00,Food,MoMo,,"\'=HYPERLINK(""x""), lunch"');
  });
  it('offers the categories someone uses most first', () => {
    const choices = categoryChoices(list, 'EXPENSE');
    expect(choices.slice(0, 3)).toEqual(['Food', 'Rent', 'Transport']);
    expect(choices.filter((c) => c.toLowerCase() === 'food').length).toBe(1);
  });
});
