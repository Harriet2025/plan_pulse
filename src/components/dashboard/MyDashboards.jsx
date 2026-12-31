import { useId, useState } from 'react';
import { ArrowRight, Plus, Wallet, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { areaStats } from '../../lib/areas';
import { catIcon } from '../../lib/constants';
import { cn } from '../../lib/utils';
import { InfoTip, cardShadow } from '../ui';
import { CoverThumb } from './Cover';

// "My dashboards": a picture card for each area the user chose to follow (School, Health…), each with its own cover,
// and Money once you add it (or already keep accounts there). "Add a dashboard" lists what is not chosen yet; picking one
// opens its new dashboard.

const MONEY_COLOR = '#15803D';

export default function MyDashboards() {
  const hid = useId();
  const { boards, categories, goals, dayPlans, now, setView, openArea, addArea, addMoneyBoard, money } = useApp();
  const hasMoney = boards.list.some((b) => b.board === 'money') || (money?.accounts?.length ?? 0) > 0;
  const [picking, setPicking] = useState(false);
  const kept = boards.list.filter((b) => b.board === 'area').map((b) => categories.find((c) => c.id === b.categoryId)).filter(Boolean);
  const rest = categories.filter((c) => !kept.includes(c));

  return (
    <section className="min-w-0 rounded-2xl border border-oat bg-soft p-4" style={cardShadow} aria-labelledby={hid} data-mydash>
      <div className="flex items-center justify-between gap-2">
        <h2 id={hid} className="text-sm font-extrabold text-charcoal">My dashboards</h2>
        <InfoTip text="Pick the parts of your life you want to follow. Each gets its own dashboard and cover: its goals, timetable, habits, notes and progress charts." label="About dashboards" align="right" />
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2.5">
        {hasMoney && <li>
          <button type="button" onClick={() => setView('money')} className="group block w-full overflow-hidden rounded-xl border border-oat bg-ivory text-left hover:border-rust" aria-label="Open the Money dashboard">
            <CoverThumb board="money" color={MONEY_COLOR} className="h-14" />
            <span className="block p-2"><span className="block truncate text-sm font-bold text-charcoal">Money</span><span className="block text-[11px] text-muted">In, out, savings</span></span>
          </button>
        </li>}
        {kept.map((c) => {
          const s = areaStats({ goals, dayPlans }, c.id, 'WEEKLY', now);
          const Icon = catIcon(c.name);
          return (
            <li key={c.id}>
              <button type="button" onClick={() => openArea(c.id)} className="group relative block w-full overflow-hidden rounded-xl border border-oat bg-ivory text-left hover:border-rust" aria-label={`Open the ${c.name} dashboard${s.pct != null ? `: ${s.pct}% this week` : ''}`}>
                <CoverThumb board="area" categoryId={c.id} color={c.color} className="h-14" />
                <span className="absolute left-2 top-9 grid h-8 w-8 place-items-center rounded-lg border-2 border-ivory text-white" style={{ background: c.color }} aria-hidden="true"><Icon className="h-4 w-4" /></span>
                <span className="block p-2 pt-3">
                  <span className="block truncate text-sm font-bold text-charcoal">{c.name}</span>
                  <span className="mt-1 flex items-center gap-1.5">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-oat"><span className="block h-full rounded-full" style={{ width: `${s.pct ?? 0}%`, background: c.color }} /></span>
                    <span className="text-[10px] font-bold tabular-nums text-muted">{s.pct == null ? '—' : `${s.pct}%`}</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" onClick={() => setPicking((p) => !p)} aria-expanded={picking}
            className="grid h-full min-h-[6.5rem] w-full place-items-center rounded-xl border-2 border-dashed border-oat text-center text-xs font-bold text-muted hover:border-rust hover:text-charcoal">
            <span><Plus className="mx-auto mb-1 h-5 w-5" aria-hidden="true" />Add a dashboard</span>
          </button>
        </li>
      </ul>
      {picking && (
        <div className="mt-3 rounded-xl border border-oat bg-ivory p-3" role="dialog" aria-label="Add a dashboard">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-charcoal">Which part of your life?</p>
            <button type="button" onClick={() => setPicking(false)} aria-label="Close" className="grid h-6 w-6 place-items-center rounded text-muted hover:bg-oat/60"><X className="h-3.5 w-3.5" aria-hidden="true" /></button>
          </div>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {!hasMoney && (
              <li>
                <button type="button" onClick={() => { setPicking(false); addMoneyBoard(); }} className="inline-flex items-center gap-1.5 rounded-full border border-oat bg-soft px-2.5 py-1.5 text-xs font-bold text-charcoal hover:border-rust">
                  <span className="grid h-5 w-5 place-items-center rounded-full text-white" style={{ background: MONEY_COLOR }} aria-hidden="true"><Wallet className="h-3 w-3" /></span>Money
                </button>
              </li>
            )}
            {rest.map((c) => {
              const Icon = catIcon(c.name);
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => { setPicking(false); addArea(c.id); }} className="inline-flex items-center gap-1.5 rounded-full border border-oat bg-soft px-2.5 py-1.5 text-xs font-bold text-charcoal hover:border-rust">
                    <span className="grid h-5 w-5 place-items-center rounded-full text-white" style={{ background: c.color }} aria-hidden="true"><Icon className="h-3 w-3" /></span>{c.name}
                  </button>
                </li>
              );
            })}
            {!rest.length && hasMoney && <li className="text-xs text-muted">Every area has a dashboard.</li>}
          </ul>
          <button type="button" onClick={() => setView('categories')} className={cn('mt-2 inline-flex items-center gap-1 text-xs font-bold text-rust-dark hover:underline')}>Make a new area<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
        </div>
      )}
    </section>
  );
}
