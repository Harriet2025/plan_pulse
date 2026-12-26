import { useMemo } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { accountBalances, budgetStatus, formatMoney, monthOf, monthTotals, titheSummary, totalBalance } from '../../lib/money';
import { cn, localDate } from '../../lib/utils';
import { Bar, cardShadow } from '../ui';

// The Dashboard's way into Money: what is in the accounts, this month in and out, and the budget closest to its limit.
// Follows "Hide amounts" from the Money section.
export default function MoneyCard() {
  const { money, now, setView } = useApp();
  const today = localDate(now);
  const month = monthOf(today);
  const stats = useMemo(() => {
    const bal = accountBalances(money.accounts, money.tx);
    return { total: totalBalance(money.accounts, bal), month: monthTotals(money.tx, month), budget: budgetStatus(money.budgets, money.tx, month)[0] ?? null,
      tithe: money.tithe?.percent ? titheSummary(money.tx, money.tithe, today, today).owed : 0 };
  }, [money, month, today]);
  if (!money.ready) return null;
  let hidden = false;
  try { hidden = localStorage.getItem('auragoal.money.hidden') === '1'; } catch { /* fine */ }
  const m = (n) => (hidden ? '•••••' : formatMoney(n, money.currency));
  const b = stats.budget;

  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="moneyCardH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="moneyCardH" className="text-sm font-extrabold text-charcoal">Money</h2>
        {money.accounts.length > 0 && <span className="text-lg font-extrabold tabular-nums text-charcoal">{m(stats.total)}</span>}
      </div>
      {!money.accounts.length ? (
        <>
          <p className="mt-2 text-sm text-muted">See where your money goes each month, set limits for food or airtime, and save towards your goals. You type the amounts; nothing connects to your bank.</p>
          <button type="button" onClick={() => setView('money')} className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rust px-3.5 text-sm font-extrabold text-white hover:bg-rust-strong">
            <Plus className="h-4 w-4" aria-hidden="true" />Start tracking
          </button>
        </>
      ) : (
        <>
          <dl className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-ivory px-3 py-2"><dt className="text-[11px] font-bold uppercase tracking-wider text-muted">In this month</dt><dd className="truncate text-sm font-extrabold tabular-nums text-success">{m(stats.month.income)}</dd></div>
            <div className="rounded-xl bg-ivory px-3 py-2"><dt className="text-[11px] font-bold uppercase tracking-wider text-muted">Out this month</dt><dd className="truncate text-sm font-extrabold tabular-nums text-charcoal">{m(stats.month.expense)}</dd></div>
          </dl>
          {stats.tithe > 0 && (
            <button type="button" onClick={() => { try { localStorage.setItem('auragoal.money.tab', 'tithe'); } catch { /* fine */ } setView('money'); }}
              className="mt-2 flex w-full items-center justify-between gap-2 rounded-xl bg-rust/10 px-3 py-2 text-left text-xs font-semibold text-rust-dark hover:bg-rust/15">
              <span>Tithe still to pay</span><span className="font-extrabold tabular-nums">{m(stats.tithe)}</span>
            </button>
          )}
          {b && (
            <div className="mt-3">
              <p className="flex items-baseline justify-between gap-2 text-xs">
                <span className="min-w-0 truncate font-semibold text-charcoal">{b.category} budget</span>
                <span className={cn('shrink-0 tabular-nums', b.state === 'over' ? 'font-bold text-danger' : 'text-muted')}>{b.state === 'over' ? `${m(-b.left)} over` : `${m(b.left)} left`}</span>
              </p>
              <Bar pct={Math.min(100, b.pct)} height="h-1.5" className="mt-1" fill={b.state === 'over' ? 'bg-danger' : b.state === 'near' ? 'bg-warning' : 'bg-success'} label={`${b.category}: ${b.pct}% of the budget used`} />
            </div>
          )}
          <button type="button" onClick={() => setView('money')} className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-charcoal">
            Open Money<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </>
      )}
    </section>
  );
}
