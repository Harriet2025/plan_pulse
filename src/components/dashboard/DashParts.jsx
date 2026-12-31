import { useState } from 'react';
import { ArrowRight, BellRing, ChevronDown, Check, Handshake, Plus, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HORIZONS, catIcon } from '../../lib/constants';
import { eventsOn } from '../../lib/calendar';
import { formatMoney, monthTotals } from '../../lib/money';
import { addDays, cn, daysUntil, isoWeekday, localDate, periodStart, plansOn, taskTotals } from '../../lib/utils';
import { Bar, InfoTip, cardShadow } from '../ui';
import NotifList from '../NotifList';

// The parts of the Dashboard's layout (docs: the 2026-12-28 redesign): a goals progress table, this week's activity
// chart, this week against last week, money in and out for three months, the areas of life, and the side column's
// reminders / partners tabs. Each reads what the app already has; nothing here saves anything.

const card = 'min-w-0 rounded-2xl border border-oat bg-soft p-4 md:p-5';
const head = 'text-sm font-extrabold text-charcoal';
const fmtDue = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// ---- Goals progress ------------------------------------------------------------------------------------------

const statusOf = (pct) => (pct >= 100 ? ['Done', 'text-success'] : pct >= 75 ? ['Almost done', 'text-rust-dark'] : pct > 0 ? ['In progress', 'text-muted'] : ['Not started', 'text-faint']);

export function GoalsProgress() {
  const { goals, activeGoals, categories, horizonFilter, setHorizonFilter, openGoalPage, openGoalModal, now } = useApp();
  const period = HORIZONS.find((h) => h.id === horizonFilter) ?? HORIZONS[0];
  const since = periodStart(period.id, now);
  const allRows = goals
    .filter((g) => g.kind !== 'project' && g.timeframe === period.id
      && (activeGoals.includes(g) || (g.status === 'COMPLETED' && g.completed_at && new Date(g.completed_at) >= since)))
    .map((g) => ({ g, ...taskTotals([g]), cat: categories.find((c) => c.id === g.category_id) }))
    .sort((a, b) => (a.pct === 100) - (b.pct === 100) || (a.g.due_date ?? '9').localeCompare(b.g.due_date ?? '9'));
  // Six at first; "See all your goals" opens the rest right here, and "Show fewer" folds them away again
  const [all, setAll] = useState(false);
  const rows = all ? allRows : allRows.slice(0, 6);

  return (
    <section className={card} style={cardShadow} aria-labelledby="gpH">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="gpH" className="text-base font-extrabold text-charcoal">Goals progress</h2>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-panel p-0.5" role="group" aria-label="Goals for">
            {HORIZONS.map((h) => (
              <button key={h.id} type="button" aria-pressed={h.id === period.id} onClick={() => setHorizonFilter(h.id)}
                className={cn('rounded-lg px-2.5 py-1 text-xs font-bold', h.id === period.id ? 'bg-soft text-rust-dark shadow-sm' : 'text-muted hover:text-charcoal')}>{h.label}</button>
            ))}
          </div>
          <button type="button" onClick={() => openGoalModal()} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-extrabold text-white hover:bg-primary-hover"><Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />New goal</button>
        </div>
      </div>

      {rows.length ? (
        <div className="mt-3">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_5rem_6.5rem] gap-4 border-b border-oat pb-2 text-[11px] font-bold uppercase tracking-wider text-faint md:grid">
            <span>Goal</span><span>Progress</span><span>Steps</span><span>Due</span>
          </div>
          <ul>
            {rows.map(({ g, done, total, pct, cat }) => {
              const [word, tone] = statusOf(pct);
              const left = g.due_date ? daysUntil(g.due_date) : null;
              const Icon = cat ? catIcon(cat.name) : null;
              return (
                <li key={g.id}>
                  <button type="button" onClick={() => openGoalPage('own', g.id)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-oat/70 py-3 text-left last:border-0 hover:bg-panel/60 md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_5rem_6.5rem] md:rounded-lg md:px-1">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: cat?.color ?? 'rgb(var(--rust))' }} aria-hidden="true">
                        {Icon ? <Icon className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-charcoal">{g.title}</span>
                        <span className="block truncate text-xs text-muted">{cat?.name ?? 'No category'}</span>
                      </span>
                    </span>
                    <span className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
                      <span className="flex items-center justify-between text-xs"><span className="font-bold tabular-nums text-charcoal">{pct}%</span><span className={cn('font-semibold', tone)}>{word}</span></span>
                      <Bar pct={pct} height="h-1.5" className="mt-1" label={`${g.title}: ${pct}%`} />
                    </span>
                    <span className="hidden w-fit rounded-lg bg-rust/10 px-2 py-1 text-xs font-bold tabular-nums text-rust-dark md:block">{done}/{total}</span>
                    <span className="text-right text-xs md:text-left">
                      {g.due_date ? (
                        <>
                          <span className="block text-faint">Until {fmtDue(g.due_date)}</span>
                          <span className={cn('block font-bold', pct === 100 ? 'text-success' : left < 0 ? 'text-danger' : left <= 2 ? 'text-warning' : 'text-rust-dark')}>
                            {pct === 100 ? 'Finished' : left < 0 ? `${-left} day${left === -1 ? '' : 's'} late` : left === 0 ? 'Today' : `${left} day${left === 1 ? '' : 's'} left`}
                          </span>
                        </>
                      ) : <span className="text-faint">No date</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {allRows.length > 6 && (
            <button type="button" onClick={() => setAll((a) => !a)} aria-expanded={all} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-rust-dark hover:underline">
              {all ? 'Show fewer' : `See all your goals (${allRows.length})`}<ChevronDown className={cn('h-3.5 w-3.5 transition-transform', all && 'rotate-180')} aria-hidden="true" />
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-oat p-6 text-center">
          <p className="text-sm font-bold text-charcoal">No {period.label.toLowerCase()} goals yet</p>
          <p className="mt-1 text-xs text-muted">Set one and its progress shows here, step by step.</p>
        </div>
      )}
    </section>
  );
}

// ---- Activity: what got done each day ------------------------------------------------------------------------

/** Day plans (habits included) ticked that day, plus goal and project steps finished that day. */
function doneOnDay(dayPlans, goals, key) {
  const plans = plansOn(dayPlans, key).filter((x) => x.done).length;
  let steps = 0;
  for (const g of goals) for (const t of g.sub_plans) if (t.done && t.doneAt && localDate(new Date(t.doneAt)) === key) steps++;
  return plans + steps;
}

function weekCounts(dayPlans, goals, monday, today) {
  return Array.from({ length: 7 }, (_, i) => {
    const key = localDate(addDays(monday, i));
    return key > today ? null : doneOnDay(dayPlans, goals, key);
  });
}

export function useWeekActivity() {
  const { dayPlans, goals, now } = useApp();
  const today = localDate(now);
  const monday = addDays(now, -(isoWeekday(now) - 1));
  const thisWeek = weekCounts(dayPlans, goals, monday, today);
  const lastWeek = weekCounts(dayPlans, goals, addDays(monday, -7), today);
  const sum = (a) => a.reduce((n, v) => n + (v ?? 0), 0);
  // Compare like with like: last week up to the same weekday
  const upTo = isoWeekday(now);
  return { thisWeek, lastWeek, total: sum(thisWeek), lastSame: sum(lastWeek.slice(0, upTo)), lastTotal: sum(lastWeek) };
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function ActivityChart() {
  const { thisWeek, lastWeek } = useWeekActivity();
  const W = 320, H = 140, pad = 14;
  const max = Math.max(4, ...thisWeek.map((v) => v ?? 0), ...lastWeek.map((v) => v ?? 0));
  const x = (i) => pad + (i * (W - 2 * pad)) / 6;
  const y = (v) => H - pad - ((H - 2 * pad) * v) / max;
  const path = (vals) => {
    const pts = vals.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
    if (pts.length < 2) return '';
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2;
      d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
    }
    return d;
  };
  const last = thisWeek.reduce((k, v, i) => (v == null ? k : i), 0);
  const desc = `Things done each day this week: ${thisWeek.map((v, i) => `${DAYS[i]} ${v ?? '-'}`).join(', ')}. Last week: ${lastWeek.map((v, i) => `${DAYS[i]} ${v ?? 0}`).join(', ')}.`;

  return (
    <section className={card} style={cardShadow} aria-labelledby="actH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="actH" className={head}>Activity</h2>
        <span className="flex items-center gap-3 text-[11px] font-semibold text-muted">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rust" aria-hidden="true" />This week</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blush" aria-hidden="true" />Last week</span>
          <InfoTip text="Each day's count of plans, habits and goal steps you ticked off." label="What Activity counts" align="right" />
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="mt-2 h-44 w-full" role="img" aria-label={desc}>
        {[0, 0.5, 1].map((f) => <line key={f} x1={pad} x2={W - pad} y1={y(max * f)} y2={y(max * f)} stroke="rgb(var(--oat))" strokeDasharray="3 4" />)}
        <path d={path(lastWeek)} fill="none" stroke="rgb(var(--blush))" strokeOpacity=".55" strokeWidth="2.5" strokeLinecap="round" />
        <path d={path(thisWeek)} fill="none" stroke="rgb(var(--rust))" strokeWidth="3" strokeLinecap="round" />
        {thisWeek[last] != null && <circle cx={x(last)} cy={y(thisWeek[last])} r="5" fill="rgb(var(--soft))" stroke="rgb(var(--rust))" strokeWidth="3" />}
        {DAYS.map((d, i) => <text key={d} x={x(i)} y={H + 14} textAnchor="middle" fontSize="10" fill="rgb(var(--faint))" fontWeight="600">{d}</text>)}
      </svg>
    </section>
  );
}

export function WeekCompare() {
  const { total, lastSame, lastTotal, thisWeek } = useWeekActivity();
  const change = lastSame ? Math.round((100 * (total - lastSame)) / lastSame) : total ? 100 : 0;
  const best = Math.max(...thisWeek.map((v) => v ?? 0));
  const bars = thisWeek.map((v) => v ?? 0);
  const max = Math.max(1, ...bars);
  return (
    <section className={card} style={cardShadow} aria-labelledby="wkH">
      <h2 id="wkH" className={head}>This week</h2>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div><p className="text-[11px] font-semibold text-muted">Done so far</p><p className="text-xl font-extrabold tabular-nums text-charcoal">{total}</p></div>
        <div><p className="text-[11px] font-semibold text-muted">Last week</p><p className="text-xl font-extrabold tabular-nums text-charcoal">{lastTotal}</p></div>
      </div>
      <p className={cn('mt-2 inline-flex rounded-lg px-2 py-1 text-xs font-bold', change >= 0 ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
        {change >= 0 ? '+' : ''}{change}% vs the same days last week
      </p>
      <div className="mt-3 flex h-16 items-end gap-1.5" aria-hidden="true">
        {bars.map((v, i) => <span key={i} className={cn('flex-1 rounded-t-md', v === best && v > 0 ? 'bg-rust' : 'bg-rust/25')} style={{ height: `${Math.max(6, (100 * v) / max)}%` }} title={`${DAYS[i]}: ${v}`} />)}
      </div>
    </section>
  );
}

// ---- Money: in and out for the last three months ---------------------------------------------------------------

export function MoneyBars() {
  const { money, now, setView } = useApp();
  if (!money.ready || !money.accounts.length) {
    return (
      <section className={card} style={cardShadow} aria-labelledby="mbH">
        <h2 id="mbH" className={head}>Money</h2>
        <p className="mt-2 text-sm text-muted">See money in and out, month by month.</p>
        <button type="button" onClick={() => setView('money')} className="mt-4 w-full rounded-xl bg-primary py-2 text-sm font-extrabold text-white hover:bg-primary-hover">Set up Money</button>
      </section>
    );
  }
  let hidden = false;
  try { hidden = localStorage.getItem('auragoal.money.hidden') === '1'; } catch { /* fine */ }
  const months = [2, 1, 0].map((back) => {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { key, label: d.toLocaleDateString('en-GB', { month: 'short' }), ...monthTotals(money.tx, key) };
  });
  const max = Math.max(1, ...months.flatMap((m) => [m.income, m.expense]));
  const cur = months[2];
  const m = (n) => (hidden ? '•••' : formatMoney(n, money.currency, { whole: true }));
  return (
    <section className={card} style={cardShadow} aria-labelledby="mbH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="mbH" className={head}>Money</h2>
        <span className="flex items-center gap-2 text-[11px] font-semibold text-muted">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-success" aria-hidden="true" />In</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-rust/60" aria-hidden="true" />Out</span>
        </span>
      </div>
      <div className="mt-3 flex h-28 items-end justify-around gap-3" role="img"
        aria-label={months.map((x) => `${x.label}: in ${m(x.income)}, out ${m(x.expense)}`).join('; ')}>
        {months.map((x) => (
          <div key={x.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <div className="flex h-full w-full items-end justify-center gap-1">
              <span className="w-1/3 max-w-[14px] rounded-t-md bg-success" style={{ height: `${Math.max(3, (100 * x.income) / max)}%` }} />
              <span className="w-1/3 max-w-[14px] rounded-t-md bg-rust/60" style={{ height: `${Math.max(3, (100 * x.expense) / max)}%` }} />
            </div>
            <span className="text-[10px] font-semibold text-faint">{x.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">This month: <b className="text-charcoal">{m(cur.income)}</b> in, <b className="text-charcoal">{m(cur.expense)}</b> out</p>
      <button type="button" onClick={() => setView('money')} className="mt-3 w-full rounded-xl bg-primary py-2 text-xs font-extrabold text-white hover:bg-primary-hover">Open Money</button>
    </section>
  );
}

// ---- Areas of life -------------------------------------------------------------------------------------------

export function AreasPanel({ onOpenArea }) {
  const { categories, activeGoals, events, now, setActiveCat } = useApp();
  const today = localDate(now);
  const areas = categories.map((c) => {
    const gs = activeGoals.filter((g) => g.category_id === c.id);
    return { c, goals: gs.filter((g) => g.kind !== 'project'), projects: gs.filter((g) => g.kind === 'project'), ...taskTotals(gs) };
  });
  const [pick, setPick] = useState(() => (areas.find((a) => a.goals.length || a.projects.length) ?? areas[0])?.c.id);
  const a = areas.find((x) => x.c.id === pick) ?? areas[0];
  if (!a) return null;
  const soon = [];
  for (let n = 0; n < 14 && soon.length < 4; n++) {
    const key = localDate(addDays(now, n));
    for (const o of eventsOn(events, key)) if ((o.first || n === 0) && o.ev.categoryId === a.c.id && soon.length < 4) soon.push({ key, o });
  }
  const items = [
    ...a.goals.map((g) => ({ id: `g${g.id}`, title: g.title, sub: `${taskTotals([g]).pct}% done`, kind: 'Goal' })),
    ...a.projects.map((g) => ({ id: `p${g.id}`, title: g.title, sub: `${taskTotals([g]).done}/${taskTotals([g]).total} tasks`, kind: 'Project' })),
    ...soon.map(({ key, o }) => ({ id: `e${o.ev.id}${key}`, title: o.ev.title, sub: key === today ? 'Today' : fmtDue(key), kind: 'Event' })),
  ].slice(0, 8);
  const open = () => (onOpenArea ? onOpenArea(a.c.id) : (setActiveCat(a.c.id), document.getElementById('listHeading')?.scrollIntoView({ behavior: 'smooth' })));

  return (
    <section className="grid min-w-0 overflow-hidden rounded-2xl border border-oat bg-soft md:grid-cols-[13rem_minmax(0,1fr)]" style={cardShadow} aria-labelledby="areasH">
      <div className="border-b border-oat bg-panel/60 p-3 md:border-b-0 md:border-r">
        <h2 id="areasH" className="px-2 pb-2 pt-1 text-sm font-extrabold text-charcoal">Areas of your life</h2>
        <ul className="no-scrollbar flex gap-1 overflow-x-auto md:grid md:max-h-[19rem] md:overflow-y-auto md:overflow-x-hidden">
          {areas.map(({ c, goals, projects }) => {
            const Icon = catIcon(c.name), on = c.id === a.c.id, n = goals.length + projects.length;
            return (
              <li key={c.id} className="shrink-0">
                <button type="button" aria-pressed={on} onClick={() => setPick(c.id)}
                  className={cn('flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left', on ? 'bg-soft shadow-sm' : 'hover:bg-soft/60')}>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: `${c.color}22`, color: c.color }}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-charcoal">{c.name}</span>
                    <span className="block text-[11px] text-muted">{n} goal{n === 1 ? '' : 's'}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="min-w-0 p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-base font-extrabold text-charcoal">{a.c.name}</p>
            <p className="text-xs text-muted">{a.total ? `${a.done} of ${a.total} steps done` : 'Nothing here yet'}</p>
          </div>
          <span className="w-28"><Bar pct={a.pct} height="h-1.5" fillStyle={{ background: a.c.color }} label={`${a.c.name} progress`} /></span>
        </div>
        {items.length ? (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {items.map((it) => (
              <li key={it.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-oat px-3 py-2.5">
                <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: a.c.color }} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-charcoal">{it.title}</span>
                  <span className="block truncate text-[11px] text-muted">{it.kind} · {it.sub}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-4 text-sm text-muted">Add a goal, project or event under {a.c.name} and it shows here.</p>}
        <button type="button" onClick={open} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-rust-dark hover:underline">Open {a.c.name}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
      </div>
    </section>
  );
}

// ---- Side column: reminders and partners -------------------------------------------------------------------------

export function RailTabs() {
  const { partners, setView } = useApp();
  const [tab, setTab] = useState(partners.incoming.length ? 'partners' : 'reminders');
  const tabs = [['reminders', 'Reminders', BellRing], ['partners', 'Partners', Users]];
  return (
    <section className={card} style={cardShadow} aria-label="Reminders and partners">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-panel p-1" role="tablist">
        {tabs.map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={cn('inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold', tab === id ? 'bg-deep text-white' : 'text-muted hover:text-charcoal')}>
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />{label}
            {id === 'partners' && partners.incoming.length > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-rust px-1 text-[10px] text-white">{partners.incoming.length}</span>}
          </button>
        ))}
      </div>
      {tab === 'reminders' ? (
        <NotifList className="-mx-2 mt-3 grid max-h-72 gap-0.5 overflow-y-auto overflow-x-hidden" empty={<p className="py-6 text-center text-sm text-muted">Nothing coming up. Give a plan a time and you get a reminder when it starts.</p>} />
      ) : (
        <div className="mt-3 grid gap-2">
          {partners.incoming.map((i) => (
            <button key={`i${i.id}`} type="button" onClick={() => setView('partners')} className="flex items-center gap-3 rounded-xl border-2 border-rust/30 bg-rust/5 p-2.5 text-left">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-rust/15 text-sm font-extrabold text-rust-dark">{i.from.display_name.slice(0, 1)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-charcoal">{i.from.display_name}</span><span className="block text-[11px] text-muted">wants to be your partner</span></span>
              <span className="rounded-lg bg-rust px-2.5 py-1 text-[11px] font-extrabold text-white">View</span>
            </button>
          ))}
          {partners.partners.slice(0, 4).map((p) => (
            <button key={p.id} type="button" onClick={() => setView('partners')} className="flex items-center gap-3 rounded-xl p-2 text-left hover:bg-panel">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blush/20 text-sm font-extrabold text-blush-dark">{p.partner.display_name.slice(0, 1)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-charcoal">{p.partner.display_name}</span>
                <span className="block text-[11px] text-muted">{p.partner.streak_count}-day streak{p.partner.streak_active_today ? ' · active today' : ''}</span>
              </span>
              {p.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rust px-1.5 text-[11px] font-extrabold text-white">{p.unread}</span>}
            </button>
          ))}
          {!partners.partners.length && !partners.incoming.length && (
            <div className="py-4 text-center">
              <Handshake className="mx-auto h-6 w-6 text-faint" aria-hidden="true" />
              <p className="mt-2 text-sm text-muted">Invite a friend to keep each other on track.</p>
            </div>
          )}
          <button type="button" onClick={() => setView('partners')} className="mt-1 inline-flex items-center justify-center gap-1 text-xs font-bold text-rust-dark hover:underline">Open Partners<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
        </div>
      )}
    </section>
  );
}
