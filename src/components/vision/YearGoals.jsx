import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { catIcon } from '../../lib/constants';
import { goalYear, quarterOf, wheelOfLife } from '../../lib/vision';
import { cn, progressOf } from '../../lib/utils';

// The year's goals on the vision board. "The year" shows the yearly goals; each quarter shows the monthly goals that
// build it; "Reached" shows everything done this year. Each card wears its area's photo from the board, and tells how
// many weekly and monthly goals in that area have already been reached, because they are what fill the year.

const TABS = [['all', 'The year'], ['1', 'Q1'], ['2', 'Q2'], ['3', 'Q3'], ['4', 'Q4'], ['done', 'Reached']];

export default function YearGoals({ year, areaUrl }) {
  const { goals, categories, openGoalModal } = useApp();
  const [tab, setTab] = useState('all');
  const mine = goals.filter((g) => g.kind !== 'project' && goalYear(g) === year);
  const wheel = Object.fromEntries(wheelOfLife({ goals, categories }, year).map((a) => [a.id, a]));
  const list = tab === 'all' ? mine.filter((g) => g.timeframe === 'YEARLY')
    : tab === 'done' ? mine.filter((g) => g.status === 'COMPLETED')
      : mine.filter((g) => g.timeframe === 'MONTHLY' && String(quarterOf(g)) === tab);
  const count = (id) => (id === 'all' ? mine.filter((g) => g.timeframe === 'YEARLY').length : id === 'done' ? mine.filter((g) => g.status === 'COMPLETED').length
    : mine.filter((g) => g.timeframe === 'MONTHLY' && String(quarterOf(g)) === id).length);

  return (
    <section className="min-w-0" aria-labelledby="ygH">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="ygH" className="font-serif text-2xl font-semibold text-charcoal">Goals for {year}</h3>
        <div className="flex flex-wrap gap-1 rounded-full border border-oat bg-soft p-1" role="group" aria-label="Show">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}
              className={cn('rounded-full px-3 py-1 text-xs font-bold', tab === id ? 'bg-rust/15 text-rust-dark' : 'text-muted hover:text-charcoal')}>
              {label}{count(id) > 0 && <span className="ml-1 tabular-nums opacity-70">{count(id)}</span>}
            </button>
          ))}
        </div>
      </div>
      {list.length ? (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {list.map((g) => <GoalCard key={g.id} goal={g} url={areaUrl(g.category_id)} area={wheel[g.category_id]} />)}
        </ul>
      ) : (
        <div className="mt-4 rounded-3xl border-2 border-dashed border-oat px-6 py-10 text-center">
          <p className="font-serif text-lg font-semibold text-charcoal">{tab === 'all' ? `No goals for ${year} yet` : tab === 'done' ? 'Nothing reached yet' : `No monthly goals in Q${tab} yet`}</p>
          <p className="mt-1 text-sm text-muted">{tab === 'done' ? 'Every goal you reach this year lands here.' : 'Set a big one for the year, then break it into months and weeks.'}</p>
          {tab !== 'done' && (
            <button type="button" onClick={() => openGoalModal({ timeframe: tab === 'all' ? 'YEARLY' : 'MONTHLY', anchor: tab === 'all' ? `${year}-06-30` : `${year}-${String((Number(tab) - 1) * 3 + 1).padStart(2, '0')}-15` })}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong"><Plus className="h-4 w-4" strokeWidth={3} aria-hidden="true" />{tab === 'all' ? `A goal for ${year}` : 'A monthly goal'}</button>
          )}
        </div>
      )}
    </section>
  );
}

function GoalCard({ goal: g, url, area }) {
  const { categories, toggleTask, openGoalPage } = useApp();
  const cat = categories.find((c) => c.id === g.category_id);
  const Icon = cat ? catIcon(cat.name) : null;
  const pct = g.status === 'COMPLETED' ? 100 : progressOf(g);
  const steps = g.sub_plans.slice(0, 5);
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-oat bg-soft">
      <button type="button" onClick={() => openGoalPage('own', g.id)} className="relative block h-28 w-full overflow-hidden text-left" aria-label={`Open ${g.title}`}>
        {url ? <img src={url} alt="" className="h-full w-full object-cover" />
          : <span className="grid h-full w-full place-items-center" style={{ background: `linear-gradient(160deg, ${cat?.color ?? 'rgb(var(--rust))'}, rgb(var(--deep)))` }}>{Icon && <Icon className="h-10 w-10 text-white/30" aria-hidden="true" />}</span>}
        {g.status === 'COMPLETED' && <span className="absolute right-3 top-3 inline-flex -rotate-3 items-center gap-1 rounded-md border-2 border-white bg-success px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white"><Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />Reached</span>}
      </button>
      <div className="flex flex-1 flex-col p-4">
        {cat && <span className="w-fit rounded-full bg-panel px-2.5 py-0.5 text-[11px] font-semibold text-muted">{cat.name}</span>}
        <button type="button" onClick={() => openGoalPage('own', g.id)} className="mt-2 text-left font-serif text-xl font-semibold leading-snug text-charcoal hover:underline">{g.title}</button>
        {g.quote && <p className="mt-1 text-sm text-muted">{g.quote}</p>}
        {steps.length > 0 && (
          <ul className="mt-3 grid gap-1.5">
            {steps.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => toggleTask(g.id, t.id, !t.done)} aria-pressed={t.done} className="flex w-full items-start gap-2.5 text-left text-sm">
                  <span className={cn('mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-md border-2', t.done ? 'border-rust bg-rust text-white' : 'border-oat')} aria-hidden="true">{t.done && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                  <span className={cn('min-w-0 break-words', t.done ? 'text-muted line-through' : 'text-charcoal')}>{t.text}</span>
                </button>
              </li>
            ))}
            {g.sub_plans.length > 5 && <li className="pl-7 text-xs text-muted">+{g.sub_plans.length - 5} more</li>}
          </ul>
        )}
        <div className="mt-auto pt-4">
          <div className="flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-oat"><span className="block h-full rounded-full bg-rust transition-all duration-700" style={{ width: `${pct}%` }} /></span>
            <span className="text-xs font-bold tabular-nums text-charcoal">{pct}%</span>
          </div>
          {g.timeframe === 'YEARLY' && area && (
            <p className="mt-2 font-hand text-lg leading-tight text-rust-dark">
              {area.smallReached ? `${area.smallReached} weekly & monthly ${cat.name} goal${area.smallReached === 1 ? '' : 's'} reached so far` : `Your weekly and monthly ${cat?.name ?? ''} goals build this one`}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
