import { ArrowRight, Check, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { doneInWeek, doneOn, dueOn, habitsOf, streak } from '../../lib/habits';
import { cn, localDate } from '../../lib/utils';
import { StreakFlame, cardShadow } from '../ui';

// The Dashboard's way into Habits: today's habits with a tick each, or an invitation to start one.
export default function HabitsCard() {
  const { dayPlans, now, setView, toggleDayPlan } = useApp();
  const today = localDate(now);
  const list = habitsOf(dayPlans).filter((h) => h.date <= today && (!h.until || h.until >= today) && dueOn(h, today)
    && (!h.perWeek || doneOn(h, today) || doneInWeek(h, now) < h.perWeek));
  const done = list.filter((h) => doneOn(h, today)).length;
  const none = !habitsOf(dayPlans).length;

  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="habitsCardH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="habitsCardH" className="text-sm font-extrabold text-charcoal">Habits today</h2>
        {list.length > 0 && <span className="text-xs font-bold tabular-nums text-muted">{done} of {list.length}</span>}
      </div>
      {none ? (
        <>
          <p className="mt-2 text-sm text-muted">Drink water, read, pray, exercise… tick it off each day and grow a streak.</p>
          <button type="button" onClick={() => setView('habits')} className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rust px-3.5 text-sm font-extrabold text-white hover:bg-rust-strong">
            <Plus className="h-4 w-4" aria-hidden="true" />Start a habit
          </button>
        </>
      ) : !list.length ? (
        <p className="mt-2 text-sm text-muted">Nothing due today. Enjoy the rest.</p>
      ) : (
        <ul className="-mx-2 mt-2 grid grid-cols-[minmax(0,1fr)]">
          {list.slice(0, 5).map((h) => {
            const d = doneOn(h, today);
            const s = streak(h, now);
            return (
              <li key={h.id}>
                <button type="button" onClick={() => toggleDayPlan(h.id, today, !d)} aria-pressed={d} aria-label={d ? `Undo ${h.title} today` : `Tick off ${h.title} for today`}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-2 text-left hover:bg-panel">
                  <span className={cn('relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-[15px] leading-none', d ? 'border-success bg-success/15' : 'border-oat bg-ivory')}>
                    <span aria-hidden="true">{h.icon || '✅'}</span>
                    {d && <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-success text-white"><Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" /></span>}
                  </span>
                  <span className={cn('min-w-0 flex-1 truncate text-sm font-semibold', d ? 'text-muted line-through' : 'text-charcoal')}>{h.title}</span>
                  <span className="flex shrink-0 items-center gap-0.5 text-xs font-bold tabular-nums text-muted" title={`${s.count} ${s.unit}${s.count === 1 ? '' : 's'} in a row`}>
                    <StreakFlame lit={s.count > 0} burning={false} className="h-3.5 w-3.5" />{s.count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!none && (
        <button type="button" onClick={() => setView('habits')} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-charcoal">
          All habits<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
