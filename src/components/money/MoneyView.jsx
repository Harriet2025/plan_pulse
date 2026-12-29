import { createContext, useContext, useMemo, useState } from 'react';
import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, Check, ChevronLeft, ChevronRight, Download, Eye, EyeOff, HandCoins, Landmark, LayoutDashboard,
  ListOrdered, PiggyBank, Plus, Search, ShieldCheck, Smartphone, Target, Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ACCOUNT_KINDS, CURRENCIES, PERIODS, TITHE_CATEGORY, accountBalances, accountBreakdown, budgetStatus, byCategory, categoryColor, describeTx, filterTx,
  formatMoney, groupByMonth, isTithePaid, lastMonths, monthLabel, monthOf, monthTotals, periodRange, rangeTotals, savedAmounts, savingsProgress,
  shiftMonth, titheSummary, toCsv, totalBalance,
} from '../../lib/money';
import { cn, localDate } from '../../lib/utils';
import { Bar, InfoTip, cardShadow, heroStyle } from '../ui';
import Cover from '../dashboard/Cover';
import { AccountForm, BudgetForm, EntryForm, SavingsForm } from './MoneyForms';

// Money (supabase/money.sql): accounts, entries, budgets and savings goals the user types in by hand. Daylo never
// connects to a bank or mobile money provider. Totals are worked out in src/lib/money.js.

const TAB_KEY = 'auragoal.money.tab';
const HIDE_KEY = 'auragoal.money.hidden';
const PERIOD_KEY = 'auragoal.money.period';
const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'entries', label: 'Entries', icon: ListOrdered },
  { id: 'budgets', label: 'Budgets', icon: Target },
  { id: 'savings', label: 'Savings', icon: PiggyBank },
  { id: 'tithe', label: 'Tithe', icon: HandCoins },
];
const read = (k, ok, d) => { try { const v = localStorage.getItem(k); return ok.includes(v) ? v : d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } };
const tabCls = (on) => cn('inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-1.5 text-[13px] font-bold transition-colors sm:px-3 sm:text-sm', on ? 'bg-soft text-charcoal shadow-sm' : 'text-muted hover:text-charcoal');
const card = 'rounded-3xl border border-oat bg-soft p-5';
const KIND_ICON = { CASH: Banknote, MOBILE: Smartphone, BANK: Landmark, OTHER: Wallet };

// Amounts can be hidden (for using Daylo where others can see the screen). Everything shows through money().
const Show = createContext(null);
function useShow() { return useContext(Show); }

export default function MoneyView() {
  const { money, now } = useApp();
  const [hidden, setHidden] = useState(() => read(HIDE_KEY, ['1', '0'], '0') === '1');
  const show = useMemo(() => (n, opts) => (hidden ? '•••••' : formatMoney(n, money.currency, opts)), [hidden, money.currency]);
  const toggleHidden = () => { setHidden((h) => { keep(HIDE_KEY, h ? '0' : '1'); return !h; }); };

  if (!money.ready) {
    return (
      <div className={cn(card, 'mx-auto max-w-xl text-center')} style={cardShadow}>
        <Wallet className="mx-auto h-8 w-8 text-rust" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-extrabold text-charcoal">Money isn't ready yet</h2>
        <p className="mt-1 text-sm text-muted">Daylo couldn't load Money just now. Check your connection and reload the page.</p>
      </div>
    );
  }
  return (
    <Show.Provider value={{ money: show, hidden, toggleHidden, today: localDate(now) }}>
      {money.accounts.length ? <MoneyHome /> : <MoneyStart />}
    </Show.Provider>
  );
}

// ---- First visit: choose the currency and the places money is kept

const STARTERS = [
  { name: 'Cash', kind: 'CASH', on: true },
  { name: 'MoMo', kind: 'MOBILE', on: true },
  { name: 'Bank', kind: 'BANK', on: false },
];

function MoneyStart() {
  const { money, setCurrency, createAccount } = useApp();
  const [currency, setCur] = useState(money.currency);
  const [rows, setRows] = useState(STARTERS.map((s) => ({ ...s, opening: '' })));
  const [busy, setBusy] = useState(false);
  const chosen = rows.filter((r) => r.on && r.name.trim());
  const setRow = (i, f) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...f } : r)));
  const start = async (e) => {
    e.preventDefault();
    if (!chosen.length || busy) return;
    setBusy(true);
    if (currency !== money.currency && !(await setCurrency(currency))) { setBusy(false); return; }
    for (const r of chosen) if (!(await createAccount(r))) break;
    setBusy(false);
  };
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5">
      <section className="relative overflow-hidden rounded-3xl p-5 text-white md:p-6" style={heroStyle} aria-label="Money">
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-white/70">Money</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold">Know where your money goes</h2>

      </section>
      <form onSubmit={start} className={card} style={cardShadow} aria-labelledby="moneyStartH">
        <h3 id="moneyStartH" className="text-base font-extrabold text-charcoal">Where do you keep your money?</h3>
        <p className="mt-1 text-sm text-muted">Tick the places you use and type what's in each right now. You can change these any time.</p>
        <ul className="mt-3 grid gap-2">
          {rows.map((r, i) => {
            const Icon = KIND_ICON[r.kind];
            return (
              <li key={r.kind} className={cn('flex flex-wrap items-center gap-2 rounded-2xl border p-2.5', r.on ? 'border-rust/50 bg-ivory' : 'border-oat bg-ivory/60')}>
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-rust" checked={r.on} onChange={(e) => setRow(i, { on: e.target.checked })} />
                  <Icon className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <input className="field !py-1.5 text-sm font-semibold" value={r.name} maxLength={40} onChange={(e) => setRow(i, { name: e.target.value })}
                    aria-label={`Name for the ${ACCOUNT_KINDS.find((k) => k.id === r.kind).label.toLowerCase()} account`} />
                </label>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">Has
                  <input className="field w-28 !py-1.5 text-sm tabular-nums" inputMode="decimal" placeholder="0.00" value={r.opening} disabled={!r.on}
                    onChange={(e) => setRow(i, { opening: e.target.value })} aria-label={`What is in ${r.name || 'it'} now`} />
                </label>
              </li>
            );
          })}
        </ul>
        <label className="mt-3 block text-[11px] font-semibold text-muted">Currency
          <select className="field mt-1 !py-1.5" value={currency} onChange={(e) => setCur(e.target.value)}>
            {CURRENCIES.map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
          </select>
        </label>
        <p className="mt-3 flex items-start gap-1.5 text-xs text-muted"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
          You type the amounts yourself. Daylo never connects to your bank or mobile money and never asks for account or PIN numbers. Only you can see this.</p>
        <button type="submit" disabled={busy || !chosen.length} className="mt-4 rounded-xl bg-rust px-4 py-2.5 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">
          Start tracking
        </button>
      </form>
    </div>
  );
}

// ---- The section

function MoneyHome() {
  const { money } = useApp();
  const { money: m, hidden, toggleHidden, today } = useShow();
  const [tab, setTab] = useState(() => read(TAB_KEY, TABS.map((t) => t.id), 'overview'));
  const [month, setMonth] = useState(() => monthOf(today));
  const [form, setForm] = useState(null);   // { type: 'entry' | 'account' | 'savings' | 'budget', ... }
  const balances = useMemo(() => accountBalances(money.accounts, money.tx), [money]);
  const total = totalBalance(money.accounts, balances);
  const [period, setPeriod] = useState(() => read(PERIOD_KEY, PERIODS.map((x) => x.id), 'month'));
  const range = periodRange(period, today);
  const sums = rangeTotals(money.tx, range.from, today);
  const pickPeriod = (id) => { setPeriod(id); keep(PERIOD_KEY, id); };
  const go = (t) => { setTab(t); keep(TAB_KEY, t); };
  const add = (start = {}) => setForm({ type: 'entry', start });
  const close = () => setForm(null);

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-5">
      {/* Money is a dashboard of its own, with a cover the user can change (a photo or a pattern) */}
      <Cover board="money" fallback="forest" color="#15803D" label="Money" corner="bottom" className="p-5 pt-11 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-white/70">
              Money
              <button type="button" onClick={toggleHidden} aria-pressed={hidden} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 normal-case tracking-normal text-white/80 hover:bg-white/10 hover:text-white">
                {hidden ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}{hidden ? 'Show amounts' : 'Hide amounts'}
              </button>
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tabular-nums" aria-label={`You have ${m(total)} in your accounts`}>{m(total)}</h2>
            <p className="text-xs text-white/70">In all your accounts</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" onClick={() => add({ kind: 'EXPENSE' })} className="inline-flex items-center gap-1.5 rounded-xl bg-soft px-4 py-2.5 text-sm font-extrabold text-rust-dark hover:bg-panel">
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />Money out
            </button>
            <button type="button" onClick={() => add({ kind: 'INCOME' })} className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-white/25">
              <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />Money in
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1" role="group" aria-label="Totals for">
          {PERIODS.map((x) => (
            <button key={x.id} type="button" aria-pressed={period === x.id} onClick={() => pickPeriod(x.id)}
              className={cn('rounded-full px-3 py-1 text-xs font-bold transition-colors', period === x.id ? 'bg-white text-rust-dark' : 'bg-white/10 text-white/85 hover:bg-white/20')}>{x.label}</button>
          ))}
        </div>
        <dl className="mt-2 grid max-w-xl grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-2" aria-live="polite">
          {[['Money in', sums.income], ['Money out', sums.expense], ['Saved', sums.saved]].map(([label, n]) => (
            <div key={label} className="flex min-w-0 items-baseline justify-between gap-2 rounded-2xl bg-white/10 px-3 py-2 sm:block">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-white/70">{label}</dt>
              <dd className="truncate text-base font-extrabold tabular-nums sm:text-lg">{m(n)}</dd>
            </div>
          ))}
        </dl>
      </Cover>

      <div className="grid grid-cols-5 gap-1 rounded-xl border border-oat bg-panel p-1 lg:flex lg:w-max" role="group" aria-label="Show">
        {TABS.map((t) => <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => go(t.id)} className={tabCls(tab === t.id)}><t.icon className="hidden h-4 w-4 lg:block" aria-hidden="true" />{t.label}</button>)}
      </div>

      {tab === 'overview' && <Overview month={month} setMonth={setMonth} setForm={setForm} go={go} add={add} />}
      {tab === 'entries' && <Entries setForm={setForm} />}
      {tab === 'budgets' && <Budgets month={month} setMonth={setMonth} setForm={setForm} />}
      {tab === 'savings' && <Savings setForm={setForm} add={add} />}
      {tab === 'tithe' && <Tithe add={add} />}

      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted"><ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
        Typed in by you. Daylo never connects to your bank or mobile money. Only you can see Money, not your partners.</p>

      {form?.type === 'entry' && <EntryForm entry={form.entry} start={form.start} onClose={close} />}
      {form?.type === 'account' && <AccountForm account={form.account} onClose={close} />}
      {form?.type === 'savings' && <SavingsForm saving={form.saving} onClose={close} />}
      {form?.type === 'budget' && <BudgetForm budget={form.budget} category={form.category} onClose={close} />}
    </div>
  );
}

function MonthPicker({ month, setMonth }) {
  const { today } = useShow();
  const current = monthOf(today);
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-oat/60 hover:text-charcoal"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
      <span className="min-w-[8.5rem] text-center text-sm font-extrabold text-charcoal" aria-live="polite">{monthLabel(month)}</span>
      <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= current} aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-oat/60 hover:text-charcoal disabled:opacity-30"><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
      {month !== current && <button type="button" onClick={() => setMonth(current)} className="ml-1 rounded-lg px-2 py-1 text-xs font-bold text-rust-dark hover:bg-rust/10">This month</button>}
    </div>
  );
}

// ---- Overview

function Overview({ month, setMonth, setForm, go, add }) {
  const { money } = useApp();
  const { money: m, today } = useShow();
  const [showArchived, setShowArchived] = useState(false);
  const live = money.accounts.filter((a) => !a.archived);
  const archived = money.accounts.filter((a) => a.archived);
  const t = monthTotals(money.tx, month);
  const left = Math.round((t.income - t.expense - t.saved) * 100) / 100;
  const cats = byCategory(money.tx, month);
  const budgets = budgetStatus(money.budgets, money.tx, month);
  const months = lastMonths(money.tx, month, 6);
  const top = Math.max(1, ...months.flatMap((x) => [x.income, x.expense]));
  const recent = filterTx(money.tx).slice(0, 6);

  return (
    <>
      <section aria-labelledby="accountsH">
        <div className="flex items-center justify-between gap-2">
          <h3 id="accountsH" className="flex items-center gap-1 text-sm font-extrabold text-charcoal">Accounts
            <InfoTip label="How balances work" text="Each account starts with what was in it when you began, then adds money in and takes away money out. Tap an account to change its name or starting amount. If an entry went to the wrong account, open it in Entries and change the account." />
          </h3>
          <button type="button" onClick={() => setForm({ type: 'entry', start: { kind: 'TRANSFER' } })} disabled={live.length < 2}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-muted hover:bg-oat/60 hover:text-charcoal disabled:hidden">
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />Move money
          </button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {[...live, ...(showArchived ? archived : [])].map((a) => {
            const Icon = KIND_ICON[a.kind] ?? Wallet;
            const b = accountBreakdown(a, money.tx);
            const bal = b.balance;
            return (
              <button key={a.id} type="button" onClick={() => setForm({ type: 'account', account: a })}
                className={cn('min-w-0 rounded-2xl border border-oat bg-soft p-3.5 text-left transition-colors hover:border-rust', a.archived && 'opacity-60')} style={cardShadow}>
                <span className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{a.name}</span>{a.archived && <span className="ml-auto text-[10px] uppercase">Archived</span>}</span>
                <span className={cn('mt-1 block truncate text-lg font-extrabold tabular-nums', bal < 0 ? 'text-danger' : 'text-charcoal')}>{m(bal)}</span>
                <span className="mt-1 block truncate text-[11px] tabular-nums text-muted">Started with {m(b.opening)}</span>
                {(b.in > 0 || b.out > 0) && <span className="block truncate text-[11px] tabular-nums text-muted"><span className="text-success">+{m(b.in)}</span> in · −{m(b.out)} out</span>}
              </button>
            );
          })}
          <button type="button" onClick={() => setForm({ type: 'account' })} className="flex min-h-[72px] items-center justify-center gap-1.5 rounded-2xl border border-dashed border-oat p-3 text-sm font-bold text-muted hover:border-rust hover:text-charcoal">
            <Plus className="h-4 w-4" aria-hidden="true" />Account
          </button>
        </div>
        {archived.length > 0 && (
          <button type="button" onClick={() => setShowArchived((s) => !s)} className="mt-2 text-xs font-semibold text-muted hover:text-charcoal">
            {showArchived ? 'Hide archived accounts' : `Show ${archived.length} archived account${archived.length === 1 ? '' : 's'}`}
          </button>
        )}
      </section>

      <TitheStrip add={add} go={go} today={today} />

      <section className={card} style={cardShadow} aria-labelledby="monthH">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="monthH" className="text-sm font-extrabold text-charcoal">The month</h3>
          <MonthPicker month={month} setMonth={setMonth} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          {[['Money in', t.income, 'text-success'], ['Money out', t.expense, 'text-charcoal'], ['Saved', t.saved, 'text-rust-dark'], ['Left over', left, left < 0 ? 'text-danger' : 'text-charcoal']].map(([label, n, tone]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-ivory p-2.5 sm:p-3">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</dt>
              <dd className={cn('mt-0.5 truncate text-base font-extrabold tabular-nums sm:text-lg', tone)}>{m(n)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div aria-labelledby="whereH">
            <h4 id="whereH" className="text-xs font-extrabold uppercase tracking-wider text-muted">Where it went</h4>
            {!cats.length ? <p className="mt-2 text-sm text-muted">No spending logged in {monthLabel(month)}.</p> : (
              <>
                <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-oat" aria-hidden="true">
                  {cats.map((c) => <span key={c.category} style={{ width: `${c.share * 100}%`, background: categoryColor(c.category) }} />)}
                </div>
                <ul className="mt-3 grid gap-1.5">
                  {cats.slice(0, 7).map((c) => (
                    <li key={c.category} className="flex items-center gap-2 text-sm">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: categoryColor(c.category) }} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-charcoal">{c.category}</span>
                      <span className="text-xs tabular-nums text-muted">{Math.round(c.share * 100)}%</span>
                      <span className="w-24 text-right font-semibold tabular-nums text-charcoal">{m(c.total)}</span>
                    </li>
                  ))}
                  {cats.length > 7 && <li className="text-xs text-muted">and {cats.length - 7} more</li>}
                </ul>
              </>
            )}
          </div>
          <div aria-labelledby="budgetsMiniH">
            <div className="flex items-center justify-between gap-2">
              <h4 id="budgetsMiniH" className="text-xs font-extrabold uppercase tracking-wider text-muted">Budgets</h4>
              <button type="button" onClick={() => go('budgets')} className="text-xs font-bold text-rust-dark hover:underline">{budgets.length ? 'All budgets' : 'Set a budget'}</button>
            </div>
            {!budgets.length ? <p className="mt-2 text-sm text-muted">Set a monthly limit for the things you tend to overspend on, like food or airtime.</p> : (
              <ul className="mt-2 grid gap-2.5">{budgets.slice(0, 4).map((b) => <BudgetLine key={b.id} b={b} />)}</ul>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={card} style={cardShadow} aria-labelledby="sixH">
          <h3 id="sixH" className="text-sm font-extrabold text-charcoal">Six months</h3>
          <p className="mt-0.5 flex gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-success" aria-hidden="true" />In</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-rust" aria-hidden="true" />Out</span>
          </p>
          <ol className="mt-3 grid h-40 grid-cols-6 items-end gap-2">
            {months.map((x) => (
              <li key={x.month} className="flex h-full flex-col items-center justify-end gap-1" aria-label={`${monthLabel(x.month)}: ${m(x.income)} in, ${m(x.expense)} out`}>
                <div className="flex h-full w-full items-end justify-center gap-0.5" aria-hidden="true">
                  <span className="w-1/3 max-w-[14px] rounded-t bg-success" style={{ height: `${Math.max(x.income ? 3 : 0, (x.income / top) * 100)}%` }} />
                  <span className="w-1/3 max-w-[14px] rounded-t bg-rust" style={{ height: `${Math.max(x.expense ? 3 : 0, (x.expense / top) * 100)}%` }} />
                </div>
                <span className={cn('text-[11px] font-semibold', x.month === month ? 'text-charcoal' : 'text-muted')} aria-hidden="true">{x.label}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className={card} style={cardShadow} aria-labelledby="recentH">
          <div className="flex items-center justify-between gap-2">
            <h3 id="recentH" className="text-sm font-extrabold text-charcoal">Latest entries</h3>
            {money.tx.length > 0 && <button type="button" onClick={() => go('entries')} className="text-xs font-bold text-rust-dark hover:underline">All entries</button>}
          </div>
          {!recent.length ? <p className="mt-2 text-sm text-muted">Nothing yet. Use Money out or Money in at the top.</p> : (
            <ul className="-mx-2 mt-2 grid grid-cols-[minmax(0,1fr)]">{recent.map((t) => <EntryRow key={t.id} t={t} onOpen={() => setForm({ type: 'entry', entry: t })} withDate />)}</ul>
          )}
        </section>
      </div>
    </>
  );
}

function BudgetLine({ b, onOpen }) {
  const { money: m } = useShow();
  const tone = b.state === 'over' ? 'bg-danger' : b.state === 'near' ? 'bg-warning' : 'bg-success';
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-2 text-sm">
        <span className="min-w-0 truncate font-semibold text-charcoal">{b.category}</span>
        <span className="shrink-0 text-xs tabular-nums text-muted"><span className="font-bold text-charcoal">{m(b.spent)}</span> of {m(b.limit)}</span>
      </span>
      <Bar pct={Math.min(100, b.pct)} fill={tone} height="h-1.5" className="mt-1" label={`${b.category}: ${b.pct}% of the budget used`} />
      <span className={cn('mt-0.5 block text-[11px]', b.state === 'over' ? 'font-semibold text-danger' : 'text-muted')}>
        {b.state === 'over' ? `${m(-b.left)} over` : `${m(b.left)} left${b.state === 'near' ? ' · getting close' : ''}`}
      </span>
    </>
  );
  return onOpen
    ? <li><button type="button" onClick={onOpen} className="block w-full rounded-xl px-2 py-2 text-left hover:bg-panel">{body}</button></li>
    : <li>{body}</li>;
}

const TONE = {
  in: { icon: ArrowDownLeft, cls: 'bg-success/10 text-success', amount: 'text-success', sign: true },
  out: { icon: ArrowUpRight, cls: 'bg-rust/10 text-rust-dark', amount: 'text-charcoal' },
  move: { icon: ArrowLeftRight, cls: 'bg-oat text-muted', amount: 'text-muted' },
  save: { icon: PiggyBank, cls: 'bg-rust/10 text-rust-dark', amount: 'text-rust-dark' },
};
const shortDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function EntryRow({ t, onOpen, withDate = false }) {
  const { money } = useApp();
  const { money: m } = useShow();
  const d = describeTx(t, money.accounts, money.savings);
  const tone = TONE[d.tone];
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-panel">
        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', tone.cls)}><tone.icon className="h-4 w-4" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-charcoal">{d.title}</span>
          <span className="block truncate text-xs text-muted">{withDate && `${shortDate(t.date)} · `}{d.detail}</span>
        </span>
        <span className={cn('shrink-0 text-sm font-extrabold tabular-nums', tone.amount)}>{m(d.amount, { sign: tone.sign })}</span>
      </button>
    </li>
  );
}

// ---- Entries

function Entries({ setForm }) {
  const { money } = useApp();
  const { money: m, hidden } = useShow();
  const [month, setMonth] = useState('all');
  const [kind, setKind] = useState('all');
  const [accountId, setAccountId] = useState('all');
  const [query, setQuery] = useState('');
  const months = [...new Set(money.tx.map((t) => monthOf(t.date)))].sort().reverse();
  const list = filterTx(money.tx, { month, kind, accountId, query });
  const groups = groupByMonth(list);
  const download = () => {
    const blob = new Blob([`\ufeff${toCsv(list, money.accounts, money.savings)}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `daylo-money${month === 'all' ? '' : `-${month}`}.csv` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const KINDS = [['all', 'All'], ['out', 'Out'], ['in', 'In'], ['move', 'Moves & savings']];

  return (
    <section className={card} style={cardShadow} aria-labelledby="entriesH">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="entriesH" className="text-sm font-extrabold text-charcoal">Entries</h3>
        <div className="flex gap-2">
          <button type="button" onClick={download} disabled={!list.length} className="inline-flex items-center gap-1.5 rounded-lg border border-oat bg-ivory px-3 py-1.5 text-xs font-bold text-charcoal hover:border-rust disabled:opacity-50">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />Download CSV
          </button>
          <button type="button" onClick={() => setForm({ type: 'entry', start: {} })} className="inline-flex items-center gap-1.5 rounded-lg bg-rust px-3 py-1.5 text-xs font-extrabold text-white hover:bg-rust-strong">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />Add
          </button>
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="relative block">
          <span className="sr-only">Search entries</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <input className="field !py-1.5 !pl-9 text-sm" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes and categories" />
        </label>
        <select className="field !py-1.5 text-sm" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
          <option value="all">All months</option>
          {months.map((x) => <option key={x} value={x}>{monthLabel(x)}</option>)}
        </select>
        <select className="field !py-1.5 text-sm" value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label="Account">
          <option value="all">All accounts</option>
          {money.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.archived ? ' (archived)' : ''}</option>)}
        </select>
      </div>
      <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Kind of entry">
        {KINDS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}
            className={cn('rounded-full border px-3 py-1 text-xs font-bold', kind === id ? 'border-rust bg-rust/10 text-rust-dark' : 'border-oat bg-ivory text-muted hover:text-charcoal')}>{label}</button>
        ))}
      </div>

      {!groups.length ? (
        <p className="mt-6 text-center text-sm text-muted">{money.tx.length ? 'No entries match.' : 'No entries yet.'}</p>
      ) : groups.map((g) => {
        const sums = monthTotals(g.items, g.month);
        return (
          <div key={g.month} className="mt-4">
            <h4 className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-oat pb-1 text-xs font-extrabold uppercase tracking-wider text-muted">
              {monthLabel(g.month)}
              {!hidden && <span className="normal-case tracking-normal">{m(sums.income)} in · {m(sums.expense)} out</span>}
            </h4>
            <ul className="-mx-2 mt-1 grid grid-cols-[minmax(0,1fr)]">{g.items.map((t) => <EntryRow key={t.id} t={t} withDate onOpen={() => setForm({ type: 'entry', entry: t })} />)}</ul>
          </div>
        );
      })}
    </section>
  );
}

// ---- Budgets

function Budgets({ month, setMonth, setForm }) {
  const { money } = useApp();
  const { money: m } = useShow();
  const list = budgetStatus(money.budgets, money.tx, month);
  const limit = list.reduce((s, b) => s + b.limit, 0);
  const spent = list.reduce((s, b) => s + b.spent, 0);
  const covered = new Set(money.budgets.map((b) => b.category.toLowerCase()));
  const loose = byCategory(money.tx, month).filter((c) => !covered.has(c.category.toLowerCase()));

  return (
    <section className={card} style={cardShadow} aria-labelledby="budgetsH">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="budgetsH" className="flex items-center gap-1 text-sm font-extrabold text-charcoal">Budgets
          <InfoTip label="What is a budget?" text="A budget is the most you want to spend on one thing in a month, like Food: 500. Every money-out entry in that category counts towards it, and Daylo warns you when you get close. It starts again on the 1st of each month." />
        </h3>
        <MonthPicker month={month} setMonth={setMonth} />
      </div>
      {list.length > 0 && (
        <p className="mt-1 text-sm text-muted">
          <span className="font-bold text-charcoal">{m(spent)}</span> of <span className="font-bold text-charcoal">{m(limit)}</span> used in {monthLabel(month)}
          {list.some((b) => b.state === 'over') && <>, <span className="font-semibold text-danger">{list.filter((b) => b.state === 'over').length} over</span></>}.
        </p>
      )}
      {!list.length ? (
        <p className="mt-3 text-sm text-muted">No budgets yet. Start with the thing you overspend on most.</p>
      ) : (
        <ul className="-mx-2 mt-2 grid grid-cols-[minmax(0,1fr)] gap-1 md:grid-cols-2">{list.map((b) => <BudgetLine key={b.id} b={b} onOpen={() => setForm({ type: 'budget', budget: b })} />)}</ul>
      )}
      <button type="button" onClick={() => setForm({ type: 'budget' })} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rust px-3 py-2 text-sm font-extrabold text-white hover:bg-rust-strong">
        <Plus className="h-4 w-4" aria-hidden="true" />New budget
      </button>
      {loose.length > 0 && (
        <div className="mt-5 border-t border-oat pt-3">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted">Spending with no budget</h4>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {loose.map((c) => (
              <li key={c.category}>
                <button type="button" onClick={() => setForm({ type: 'budget', budget: null, category: c.category })}
                  className="inline-flex items-center gap-1.5 rounded-full border border-oat bg-ivory px-3 py-1 text-xs font-semibold text-charcoal hover:border-rust"
                  aria-label={`Set a budget for ${c.category}`}>
                  <span className="h-2 w-2 rounded-full" style={{ background: categoryColor(c.category) }} aria-hidden="true" />{c.category} · {m(c.total)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// ---- Savings

function Savings({ setForm, add }) {
  const { money, goals, openGoal } = useApp();
  const { money: m, today } = useShow();
  const saved = savedAmounts(money.savings, money.tx);
  const month = monthOf(today);
  const thisMonth = (id) => money.tx.reduce((sum, t) => (t.savingsId === id && monthOf(t.date) === month ? sum + (t.kind === 'SAVE' ? t.amount : t.kind === 'UNSAVE' ? -t.amount : 0) : sum), 0);
  const list = money.savings.filter((s) => !s.archived);
  const total = list.reduce((sum, s) => sum + (saved.get(s.id) ?? 0), 0);

  return (
    <section aria-labelledby="savingsH">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id="savingsH" className="flex items-center gap-1 text-sm font-extrabold text-charcoal">Savings goals
            <InfoTip label="How savings work" text="A savings goal is the total you want to reach, like 2,000 for a laptop. The date is optional. Each time money comes in, tap Put money in: it moves from an account into the goal, and the total keeps growing until you reach it." />
          </h3>
          {list.length > 0 && <p className="text-xs text-muted"><span className="font-bold text-charcoal">{m(total)}</span> put aside in all</p>}
        </div>
        <button type="button" onClick={() => setForm({ type: 'savings' })} className="inline-flex items-center gap-1.5 rounded-lg bg-rust px-3 py-2 text-sm font-extrabold text-white hover:bg-rust-strong">
          <Plus className="h-4 w-4" aria-hidden="true" />New savings goal
        </button>
      </div>
      {!list.length ? (
        <p className={cn(card, 'mt-3 text-sm text-muted')}>No savings goals yet. Make one for a laptop, school fees or a rainy day.</p>
      ) : (
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => {
            const p = savingsProgress(s, saved.get(s.id) ?? 0, today);
            const goal = s.goalId ? goals.find((g) => g.id === s.goalId) : null;
            return (
              <article key={s.id} className="flex min-w-0 flex-col rounded-3xl border border-oat bg-soft p-4" style={cardShadow} aria-label={s.name}>
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ivory text-2xl" aria-hidden="true">{s.icon || '🎯'}</span>
                  <div className="min-w-0 flex-1">
                    <h4 className="break-words text-base font-extrabold leading-snug text-charcoal">{s.name}</h4>
                    {goal && (
                      <button type="button" onClick={() => openGoal(goal.id)} className="mt-0.5 inline-flex max-w-full items-center gap-1 text-xs font-semibold text-rust-dark hover:underline">
                        <Target className="h-3 w-3 shrink-0" aria-hidden="true" /><span className="truncate">{goal.title}</span>
                      </button>
                    )}
                  </div>
                  <button type="button" onClick={() => setForm({ type: 'savings', saving: s })} className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-muted hover:bg-oat/60 hover:text-charcoal">Edit</button>
                </div>
                <Bar pct={p.pct} className="mt-3" fill={p.done ? 'bg-success' : 'bg-rust'} label={`${s.name}: ${p.pct}% saved`} />
                <p className="mt-1.5 text-sm tabular-nums text-muted"><span className="font-extrabold text-charcoal">{m(p.saved)}</span> saved of {m(s.target)}</p>
                {thisMonth(s.id) !== 0 && <p className="text-xs tabular-nums text-success">{thisMonth(s.id) > 0 ? '+' : '−'}{m(Math.abs(thisMonth(s.id)))} this month</p>}
                <p className={cn('mt-0.5 text-xs', p.late ? 'font-semibold text-danger' : 'text-muted')}>
                  {p.done ? 'Target reached. Well done!'
                    : p.late ? `The date has passed, ${m(p.left)} to go`
                      : p.perMonth !== null ? `${m(p.perMonth)} a month gets you there by ${new Date(`${s.targetDate}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
                        : s.targetDate ? `${m(p.left)} to go by ${new Date(`${s.targetDate}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
                          : `${m(p.left)} to go`}
                </p>
                <div className="mt-auto flex gap-2 pt-3">
                  <button type="button" onClick={() => add({ kind: 'SAVE', savingsId: s.id })} className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-rust px-3 py-2 text-xs font-extrabold text-white hover:bg-rust-strong">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />Put money in
                  </button>
                  <button type="button" onClick={() => add({ kind: 'UNSAVE', savingsId: s.id })} disabled={p.saved <= 0} className="rounded-lg border border-oat bg-ivory px-3 py-2 text-xs font-bold text-charcoal hover:border-rust disabled:opacity-50">
                    Take out
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ---- Tithe: a share of money in (supabase/money_tithe.sql). Paying it is a money-out entry in the category "Tithe".

const niceDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** A line on the Overview when the tracker is on: what is still to pay, and a button to pay it. */
function TitheStrip({ add, go, today }) {
  const { money } = useApp();
  const { money: m } = useShow();
  if (!money.tithe?.percent) return null;
  const t = titheSummary(money.tx, money.tithe, today, today);
  return (
    <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-oat bg-soft p-3.5" style={cardShadow} aria-label="Tithe">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rust/10 text-rust-dark"><HandCoins className="h-5 w-5" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold uppercase tracking-wider text-muted">Tithe still to pay</span>
        <span className="block text-lg font-extrabold tabular-nums text-charcoal">{t.owed > 0 ? m(t.owed) : 'All paid'}</span>
      </span>
      <button type="button" onClick={() => go('tithe')} className="rounded-lg px-3 py-2 text-xs font-bold text-muted hover:bg-oat/60 hover:text-charcoal">Details</button>
      {t.owed > 0 && (
        <button type="button" onClick={() => add({ kind: 'EXPENSE', category: TITHE_CATEGORY, amount: t.owed, note: 'Tithe' })} className="rounded-lg bg-rust px-3 py-2 text-xs font-extrabold text-white hover:bg-rust-strong">Mark paid</button>
      )}
    </section>
  );
}

function Tithe({ add }) {
  const { money } = useApp();
  const { money: m, today } = useShow();
  const [period, setPeriod] = useState('week');
  const [editing, setEditing] = useState(false);
  if (!money.tithe?.percent || editing) return <TitheSettings onDone={() => setEditing(false)} />;
  const { percent, since } = money.tithe;
  const range = periodRange(period, today);
  const to = range.to < today ? range.to : today;
  const t = titheSummary(money.tx, money.tithe, range.from, to);
  const paidList = money.tx.filter((x) => isTithePaid(x) && x.date >= range.from && x.date <= to && x.date >= since);
  const label = PERIODS.find((x) => x.id === period).label.toLowerCase();
  const pay = (amount) => add({ kind: 'EXPENSE', category: TITHE_CATEGORY, amount, note: 'Tithe' });

  return (
    <>
      <section className={card} style={cardShadow} aria-labelledby="titheH">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="titheH" className="flex items-center gap-1 text-sm font-extrabold text-charcoal">Tithe
              <InfoTip label="How the tithe works" text={`Every time you add money in, Daylo sets aside ${percent}% of it as tithe. When you pay, tap Mark paid: it is saved as money out in the category Tithe and comes off what you owe.`} />
            </h3>
            <p className="text-xs text-muted">{percent}% of money in, counted from {niceDate(since)} · <button type="button" onClick={() => setEditing(true)} className="font-bold text-rust-dark hover:underline">Change</button></p>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-muted">Still to pay</p>
            <p className={cn('font-display text-3xl font-extrabold tabular-nums', t.owed > 0 ? 'text-charcoal' : 'text-success')}>{t.owed > 0 ? m(t.owed) : 'All paid'}</p>
            {t.ahead > 0 && <p className="text-xs font-semibold text-success">You have paid {m(t.ahead)} ahead.</p>}
          </div>
          <button type="button" onClick={() => pay(t.owed || undefined)} className="inline-flex items-center gap-1.5 rounded-xl bg-rust px-4 py-2.5 text-sm font-extrabold text-white hover:bg-rust-strong">
            <Check className="h-4 w-4" aria-hidden="true" />Mark tithe paid
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-1" role="group" aria-label="Show the tithe for">
          {PERIODS.map((x) => (
            <button key={x.id} type="button" aria-pressed={period === x.id} onClick={() => setPeriod(x.id)}
              className={cn('rounded-full border px-3 py-1 text-xs font-bold', period === x.id ? 'border-rust bg-rust/10 text-rust-dark' : 'border-oat bg-ivory text-muted hover:text-charcoal')}>{x.label}</button>
          ))}
        </div>
        <dl className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-2" aria-live="polite">
          {[['Money in', t.received, 'text-charcoal'], [`Tithe (${percent}%)`, t.due, 'text-rust-dark'], ['Paid', t.paid, 'text-success']].map(([l, n, tone]) => (
            <div key={l} className="flex min-w-0 items-baseline justify-between gap-2 rounded-2xl bg-ivory p-2.5 sm:block sm:p-3">
              <dt className="truncate text-[11px] font-bold uppercase tracking-wider text-muted">{l}</dt>
              <dd className={cn('mt-0.5 truncate text-base font-extrabold tabular-nums sm:text-lg', tone)}>{m(n)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={card} style={cardShadow} aria-labelledby="titheInH">
          <h3 id="titheInH" className="text-sm font-extrabold text-charcoal">Tithe on each money in, {label}</h3>
          {!t.entries.length ? <p className="mt-2 text-sm text-muted">No money in {label === 'today' ? 'today' : label}.</p> : (
            <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] divide-y divide-oat">
              {t.entries.map(({ t: x, due }) => (
                <li key={x.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-charcoal">{x.note || x.category || 'Money in'}</span>
                    <span className="block text-xs tabular-nums text-muted">{shortDate(x.date)} · {m(x.amount)} in</span>
                  </span>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums text-rust-dark">{m(due)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={card} style={cardShadow} aria-labelledby="tithePaidH">
          <h3 id="tithePaidH" className="text-sm font-extrabold text-charcoal">Paid, {label}</h3>
          {!paidList.length ? <p className="mt-2 text-sm text-muted">Nothing paid {label === 'today' ? 'today' : label} yet.</p> : (
            <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] divide-y divide-oat">
              {paidList.map((x) => (
                <li key={x.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 text-sm text-charcoal">{shortDate(x.date)}{x.note && x.note !== 'Tithe' ? ` · ${x.note}` : ''}</span>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums text-success">{m(x.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function TitheSettings({ onDone }) {
  const { money, setTithe } = useApp();
  const { today } = useShow();
  const on = !!money.tithe?.percent;
  const [percent, setPercent] = useState(String(money.tithe?.percent ?? 10));
  const [since, setSince] = useState(money.tithe?.since ?? `${today.slice(0, 7)}-01`);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const ok = await setTithe({ percent, since });
    setBusy(false);
    if (ok) onDone();
  };
  const off = async () => { setBusy(true); const ok = await setTithe({ percent: null, since: null }); setBusy(false); if (ok) onDone(); };
  return (
    <form onSubmit={save} className={cn(card, 'max-w-xl')} style={cardShadow} aria-labelledby="titheSetH">
      <h3 id="titheSetH" className="flex items-center gap-2 text-base font-extrabold text-charcoal"><HandCoins className="h-5 w-5 text-rust" aria-hidden="true" />{on ? 'Tithe settings' : 'Track your tithe'}</h3>
      <p className="mt-1 text-sm text-muted">Daylo works out the tithe on every money in, and keeps count of what you still have to pay.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="block text-[11px] font-semibold text-muted">Share of money in (%)
          <input className="field mt-1 tabular-nums" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} />
        </label>
        <label className="block text-[11px] font-semibold text-muted">Count money in from
          <input type="date" className="field mt-1" value={since} max={today} onChange={(e) => setSince(e.target.value)} />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="rounded-lg bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">{on ? 'Save' : 'Start tracking'}</button>
        {on && <button type="button" onClick={onDone} className="rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">Cancel</button>}
        {on && <button type="button" onClick={off} disabled={busy} className="ml-auto rounded-lg px-2.5 py-2 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger">Turn off</button>}
      </div>
    </form>
  );
}
