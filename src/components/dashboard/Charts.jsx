import { useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, Check, Flame, NotebookPen, Plus, StickyNote, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PERIOD_TABS, areaStats, deadlines, doneByDay, weekSchedule } from '../../lib/areas';
import { eventsOn } from '../../lib/calendar';
import { catIcon } from '../../lib/constants';
import { habitsOf } from '../../lib/habits';
import { addDays, cn, daysUntil, localDate } from '../../lib/utils';
import { InfoTip, cardShadow } from '../ui';
import SortAreas, { useUnsorted } from './SortAreas';

// The progress charts on the main Dashboard and on each area's dashboard (src/lib/areas.js does the counting).
// Every area keeps its own colour everywhere: its bar, its slice of the donut, its part of each day's column, and the
// stripe on its plans in the week's schedule.

const card = 'min-w-0 rounded-2xl border border-oat bg-soft p-4 md:p-5';
const head = 'text-sm font-extrabold text-charcoal';
const NONE = { id: 'none', name: 'Not sorted yet', color: '#94A3B8' };
const shortDay = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' });
const shortDate = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const monthName = (ym) => new Date(`${ym}-15T12:00:00`).toLocaleDateString('en-GB', { month: 'short' });
export const PROGRESS_HELP = 'Progress counts the plans and habits you ticked out of those due so far in the period, plus the steps of that period\'s goals (a week\'s goals for the week, and so on).';

/** Day / Week / Month / Year switch. */
export function PeriodTabs({ value, onChange, label = 'Show progress for', light = false }) {
  return (
    <div className={cn('flex rounded-xl p-0.5', light ? 'bg-white/15' : 'bg-panel')} role="group" aria-label={label}>
      {PERIOD_TABS.map((p) => (
        <button key={p.id} type="button" aria-pressed={value === p.id} onClick={() => onChange(p.id)}
          className={cn('rounded-lg px-2.5 py-1 text-xs font-bold transition-colors', value === p.id
            ? (light ? 'bg-white text-rust-dark' : 'bg-soft text-rust-dark shadow-sm') : (light ? 'text-white hover:bg-white/20' : 'text-muted hover:text-charcoal'))}>{p.label}</button>
      ))}
    </div>
  );
}

const areaList = (categories) => [...categories, NONE];
const findArea = (categories, id) => categories.find((c) => c.id === id) ?? NONE;

/** Each area's progress for the period as a coloured bar; tapping one opens that area's dashboard. */
export function AreaProgress({ period }) {
  const { goals, dayPlans, categories, now, openArea } = useApp();
  const rows = useMemo(() => categories
    .map((c) => ({ c, s: areaStats({ goals, dayPlans }, c.id, period, now) }))
    .filter((r) => r.s.due > 0)
    .sort((a, b) => (b.s.pct ?? -1) - (a.s.pct ?? -1)), [goals, dayPlans, categories, period, now]);
  return (
    <section className={card} style={cardShadow} aria-labelledby="apH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="apH" className={head}>Progress by area</h2>
        <InfoTip text={PROGRESS_HELP} label="What progress counts" align="right" />
      </div>
      {rows.length ? (
        <ul className="mt-3 grid gap-3">
          {rows.map(({ c, s }) => {
            const Icon = catIcon(c.name);
            return (
              <li key={c.id}>
                <button type="button" onClick={() => openArea(c.id)} className="group grid w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 text-left" aria-label={`${c.name}: ${s.pct}%, ${s.done} of ${s.due} done. Open its dashboard`}>
                  <span className="grid h-8 w-8 place-items-center rounded-lg text-white" style={{ background: c.color }} aria-hidden="true"><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0">
                    <span className="flex items-baseline justify-between gap-2 text-xs"><span className="truncate font-bold text-charcoal group-hover:underline">{c.name}</span><span className="shrink-0 tabular-nums text-muted">{s.done}/{s.due}</span></span>
                    <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-oat"><span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${s.pct}%`, background: c.color }} /></span>
                  </span>
                  <span className="w-10 text-right text-sm font-extrabold tabular-nums text-charcoal">{s.pct}%</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-3 text-sm text-muted">Nothing planned in this period yet. Give plans, habits and goals an area and each one gets its own bar here.</p>}
    </section>
  );
}

/** Where the effort went: what got done in the period, split by area, as a donut. */
export function EffortDonut({ period, categoryId = null }) {
  const { goals, dayPlans, categories, now } = useApp();
  const days = useMemo(() => doneByDay({ goals, dayPlans }, period, now, categoryId), [goals, dayPlans, period, now, categoryId]);
  const totals = {};
  for (const d of days) for (const [k, n] of Object.entries(d.byArea)) totals[k] = (totals[k] ?? 0) + n;
  const parts = Object.entries(totals).map(([k, n]) => ({ a: k === 'none' ? NONE : findArea(categories, Number(k)), n })).sort((x, y) => y.n - x.n);
  const sum = parts.reduce((s, p) => s + p.n, 0);
  const unsorted = useUnsorted();
  const [sorting, setSorting] = useState(false);
  const R = 52, C = 2 * Math.PI * R;
  let at = 0;
  return (
    <section className={card} style={cardShadow} aria-labelledby="edH">
      <h2 id="edH" className={head}>Where your effort went</h2>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0" role="img" aria-label={sum ? parts.map((p) => `${p.a.name} ${p.n}`).join(', ') : 'Nothing done yet in this period'}>
          <circle cx="70" cy="70" r={R} fill="none" stroke="rgb(var(--oat))" strokeWidth="18" />
          {sum > 0 && parts.map((p) => {
            const len = (p.n / sum) * C;
            const el = <circle key={p.a.id} cx="70" cy="70" r={R} fill="none" stroke={p.a.color} strokeWidth="18" strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-at} transform="rotate(-90 70 70)" />;
            at += len;
            return el;
          })}
          <text x="70" y="68" textAnchor="middle" fontSize="24" fontWeight="800" fill="rgb(var(--charcoal))">{sum}</text>
          <text x="70" y="86" textAnchor="middle" fontSize="10" fontWeight="600" fill="rgb(var(--muted))">done</text>
        </svg>
        <ul className="grid min-w-0 flex-1 basis-32 grid-cols-[minmax(0,1fr)] gap-1.5 text-xs">
          {parts.slice(0, 6).map((p) => (
            <li key={p.a.id} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.a.color }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate font-semibold text-charcoal">{p.a.name}</span>
              <span className="tabular-nums text-muted">{Math.round((100 * p.n) / sum)}%</span>
            </li>
          ))}
          {!sum && <li className="text-muted">Tick off plans, habits and goal steps and the split shows here.</li>}
        </ul>
      </div>
      {categoryId == null && unsorted.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-panel px-3 py-2.5">
          <p className="min-w-0 flex-1 basis-48 text-xs text-muted"><b className="text-charcoal">{unsorted.length} plan{unsorted.length === 1 ? ' is' : 's are'} not in an area yet,</b> so {unsorted.length === 1 ? 'it shows' : 'they show'} as grey.</p>
          <button type="button" onClick={() => setSorting(true)} className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-extrabold text-white hover:bg-primary-hover">Sort them into areas</button>
        </div>
      )}
      {sorting && <SortAreas onClose={() => setSorting(false)} />}
    </section>
  );
}

/** What got done each day (a year: each month), each column split into its areas' colours. */
export function DoneChart({ period, categoryId = null, title = 'Done each day' }) {
  const { goals, dayPlans, categories, now } = useApp();
  const cols = useMemo(() => doneByDay({ goals, dayPlans }, period, now, categoryId), [goals, dayPlans, period, now, categoryId]);
  const max = Math.max(1, ...cols.map((c) => c.total));
  const used = areaList(categories).filter((a) => cols.some((c) => c.byArea[a.id]));
  const label = (c) => (period === 'YEARLY' ? monthName(c.key) : period === 'MONTHLY' ? String(Number(c.key.slice(8))) : shortDay(c.key));
  const today = localDate(now);
  const thin = cols.length > 12;
  return (
    <section className={card} style={cardShadow} aria-labelledby="dcH">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="dcH" className={head}>{period === 'YEARLY' ? 'Done each month' : title}</h2>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-muted">
          {used.slice(0, 5).map((a) => <li key={a.id} className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: a.color }} aria-hidden="true" />{a.name}</li>)}
        </ul>
      </div>
      <div className={cn('mt-3 flex h-40 items-end', thin ? 'gap-[3px]' : 'gap-2')} role="img"
        aria-label={cols.filter((c) => !c.future).map((c) => `${label(c)}: ${c.total}`).join(', ')}>
        {cols.map((c) => (
          <div key={c.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${period === 'YEARLY' ? monthName(c.key) : shortDate(c.key)}: ${c.total} done`}>
            {!thin && c.total > 0 && <span className="text-[10px] font-bold tabular-nums text-charcoal">{c.total}</span>}
            <div className={cn('flex w-full flex-col-reverse overflow-hidden rounded-t-md', !thin && 'max-w-[2.25rem]', c.future && 'opacity-40')} style={{ height: `${c.total ? Math.max(4, (100 * c.total) / max) : 2}%`, background: c.total ? undefined : 'rgb(var(--oat))' }}>
              {Object.entries(c.byArea).map(([k, n]) => <span key={k} style={{ height: `${(100 * n) / c.total}%`, background: (k === 'none' ? NONE : findArea(categories, Number(k))).color }} />)}
            </div>
            <span className={cn('text-[10px] font-semibold', c.key === today || (period === 'YEARLY' && c.key === today.slice(0, 7)) ? 'text-rust-dark' : 'text-faint', thin && Number(c.key.slice(8)) % 5 !== 1 && 'invisible')}>{label(c)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Habits: how much of each of the last 7 days' habits got done, as green bars. */
export function HabitsChart({ categoryId = null }) {
  const { dayPlans, goals, now, setView } = useApp();
  const habits = habitsOf(dayPlans);
  const days = Array.from({ length: 7 }, (_, i) => {
    const key = localDate(addDays(now, i - 6));
    const s = areaStats({ goals, dayPlans: habits }, categoryId, 'DAILY', new Date(`${key}T12:00:00`));
    return { key, due: s.habitsDue, done: s.habitsDone, pct: s.habitsDue ? Math.round((100 * s.habitsDone) / s.habitsDue) : null };
  });
  const t = days[6];
  return (
    <section className={card} style={cardShadow} aria-labelledby="hcH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="hcH" className={head}>Habits, last 7 days</h2>
        <span className="inline-flex items-center gap-1 rounded-lg bg-success/10 px-2 py-0.5 text-xs font-bold text-success"><Flame className="h-3.5 w-3.5" aria-hidden="true" />{t.due ? `${t.done}/${t.due} today` : 'None today'}</span>
      </div>
      <div className="mt-3 flex h-32 items-end gap-2" role="img" aria-label={days.map((d) => `${shortDay(d.key)}: ${d.pct ?? 0}%`).join(', ')}>
        {days.map((d) => (
          <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] font-bold tabular-nums text-charcoal">{d.pct == null ? '' : `${d.pct}%`}</span>
            <div className="relative w-full max-w-[2rem] flex-1">
              <div className="absolute inset-x-0 bottom-0 h-full rounded-t-md bg-success/10" />
              <div className="absolute inset-x-0 bottom-0 rounded-t-md bg-success" style={{ height: `${d.pct ?? 0}%` }} />
            </div>
            <span className={cn('text-[10px] font-semibold', d.key === localDate(now) ? 'text-rust-dark' : 'text-faint')}>{shortDay(d.key)}</span>
          </div>
        ))}
      </div>
      {!habits.length && <button type="button" onClick={() => setView('habits')} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-rust-dark hover:underline">Start a habit<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button>}
    </section>
  );
}

/** Monday to Sunday: each day's plans, habits and events, with their area's colour and time. */
export function WeekSchedule({ categoryId = null, onAdd }) {
  const { dayPlans, events, goals, categories, now, openDay } = useApp();
  const week = useMemo(() => weekSchedule({ dayPlans, events, goals }, now, eventsOn, categoryId), [dayPlans, events, goals, now, categoryId]);
  const today = localDate(now);
  const [pick, setPick] = useState(null);   // phones: the day shown
  const sel = week.find((d) => d.key === pick) ?? week.find((d) => d.key === today) ?? week[0];
  const when = (it) => it.time ?? (it.kind === 'event' ? 'All day' : it.kind === 'habit' ? 'Habit' : 'Any time');
  return (
    <section className={card} style={cardShadow} aria-labelledby="wsH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="wsH" className={head}>Weekly schedule</h2>
        {onAdd && <button type="button" onClick={onAdd} className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-extrabold text-white hover:bg-primary-hover"><Plus className="h-3.5 w-3.5" aria-hidden="true" />Add to timetable</button>}
      </div>
      {/* Phones: pick a day, see its list */}
      <div className="mt-3 md:hidden">
        <div className="grid grid-cols-7 gap-1" role="tablist" aria-label="Day of the week">
          {week.map((d) => {
            const on = d.key === sel.key;
            return (
              <button key={d.key} type="button" role="tab" aria-selected={on} onClick={() => setPick(d.key)} aria-label={`${shortDay(d.key)} ${shortDate(d.key)}: ${d.items.length} thing${d.items.length === 1 ? '' : 's'}`}
                className={cn('flex flex-col items-center rounded-xl border py-1.5', on ? 'border-rust bg-rust text-white' : d.key === today ? 'border-rust/50 bg-rust/5 text-charcoal' : 'border-oat bg-ivory text-charcoal')}>
                <span className={cn('text-[10px] font-bold uppercase', on ? 'text-white/85' : 'text-muted')}>{shortDay(d.key).slice(0, 3)}</span>
                <span className="text-sm font-extrabold tabular-nums">{Number(d.key.slice(8))}</span>
                <span className={cn('mt-0.5 h-1 w-1 rounded-full', d.items.length ? (on ? 'bg-white' : 'bg-rust') : 'bg-transparent')} aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <ul className="mt-3 grid gap-1.5" aria-label={`${shortDay(sel.key)} ${shortDate(sel.key)}`}>
          {sel.items.map((it) => {
            const a = findArea(categories, it.area);
            return (
              <li key={it.id} className="flex items-center gap-3 rounded-lg border border-oat border-l-[3px] bg-ivory px-3 py-2" style={{ borderLeftColor: a.color }}>
                <span className={cn('min-w-0 flex-1 text-sm font-semibold leading-snug', it.done ? 'text-muted line-through' : 'text-charcoal')}>{it.title}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted">{when(it)}</span>
              </li>
            );
          })}
          {!sel.items.length && <li className="rounded-lg border border-dashed border-oat py-4 text-center text-sm text-muted">Nothing planned. A free day.</li>}
        </ul>
        <button type="button" onClick={() => openDay(sel.key)} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-rust-dark hover:underline">Open this day in the planner<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
      </div>
      <div className="no-scrollbar -mx-1 mt-3 hidden overflow-x-auto px-1 md:block">
        <ol className="grid min-w-[44rem] grid-cols-7 gap-2">
          {week.map((d) => (
            <li key={d.key} className={cn('min-w-0 rounded-xl border p-2', d.key === today ? 'border-rust bg-rust/5' : 'border-oat bg-ivory')}>
              <button type="button" onClick={() => openDay(d.key)} className="w-full text-left" aria-label={`Open ${shortDay(d.key)} ${shortDate(d.key)} in the planner`}>
                <span className={cn('block text-[11px] font-bold uppercase tracking-wider', d.key === today ? 'text-rust-dark' : 'text-muted')}>{shortDay(d.key)}</span>
                <span className="block text-sm font-extrabold text-charcoal">{Number(d.key.slice(8))}</span>
              </button>
              <ul className="mt-1.5 grid gap-1">
                {d.items.slice(0, 5).map((it) => {
                  const a = findArea(categories, it.area);
                  return (
                    <li key={it.id} className="rounded-md border-l-[3px] bg-soft px-1.5 py-1" style={{ borderColor: a.color }}>
                      <span className={cn('block truncate text-[11px] font-semibold', it.done ? 'text-muted line-through' : 'text-charcoal')}>{it.title}</span>
                      <span className="block text-[10px] text-faint">{when(it)}</span>
                    </li>
                  );
                })}
                {d.items.length > 5 && <li className="text-[10px] font-semibold text-muted">+{d.items.length - 5} more</li>}
                {!d.items.length && <li className="text-[10px] text-faint">Free</li>}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Upcoming deadlines (goals, projects, events) and quick notes, as two tabs. */
export function DeadlinesNotes({ categoryId = null }) {
  const { goals, events, categories, now, boards, addNote, updateNote, deleteNote, openGoalPage, openProject, openCalendarDay } = useApp();
  const [tab, setTab] = useState('deadlines');
  const [text, setText] = useState('');
  const list = useMemo(() => deadlines({ goals, events }, now, eventsOn, 21, categoryId), [goals, events, now, categoryId]);
  const notes = boards.notes.filter((n) => (n.categoryId ?? null) === categoryId);
  const open = (d) => (d.goal ? (d.goal.kind === 'project' ? openProject(d.goal.id) : openGoalPage('own', d.goal.id)) : openCalendarDay(d.key));
  const save = async (e) => { e.preventDefault(); if (text.trim() && await addNote(categoryId, text)) setText(''); };
  return (
    <section className={card} style={cardShadow} aria-label="Deadlines and notes">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-panel p-1" role="tablist">
        {[['deadlines', 'Deadlines', CalendarClock], ['notes', 'Notes', StickyNote]].map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={cn('inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold', tab === id ? 'bg-deep text-white' : 'text-muted hover:text-charcoal')}>
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      {tab === 'deadlines' ? (
        <ul className="mt-3 grid max-h-80 gap-1 overflow-y-auto">
          {list.slice(0, 12).map((d) => {
            const a = findArea(categories, d.area);
            const n = daysUntil(d.key);
            return (
              <li key={d.id}>
                <button type="button" onClick={() => open(d)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-panel">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-center leading-none text-white" style={{ background: a.color }}>
                    <span><span className="block text-sm font-extrabold">{Number(d.key.slice(8))}</span><span className="block text-[9px] font-bold uppercase">{shortDate(d.key).split(' ')[1]}</span></span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-charcoal">{d.title}</span>
                    <span className={cn('block text-[11px] font-semibold', d.late ? 'text-danger' : n <= 2 ? 'text-warning' : 'text-muted')}>
                      {d.kind} · {d.late ? `${-n} day${n === -1 ? '' : 's'} late` : n === 0 ? `Today${d.time ? ` ${d.time}` : ''}` : n === 1 ? 'Tomorrow' : `In ${n} days`}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {!list.length && <li className="py-6 text-center text-sm text-muted">No deadlines in the next 3 weeks.</li>}
        </ul>
      ) : (
        <div className="mt-3">
          <form onSubmit={save} className="flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Jot something down…" aria-label="New quick note" className="field !py-1.5 text-sm" />
            <button type="submit" disabled={!text.trim()} aria-label="Add note" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-white hover:bg-primary-hover disabled:opacity-50"><Plus className="h-4 w-4" aria-hidden="true" /></button>
          </form>
          <ul className="mt-2 grid max-h-72 gap-1 overflow-y-auto">
            {notes.map((n) => (
              <li key={n.id} className="group flex items-start gap-2 rounded-lg p-1.5 hover:bg-panel">
                <button type="button" onClick={() => updateNote(n.id, { done: !n.done })} aria-pressed={n.done} aria-label={n.done ? `Mark “${n.body}” not done` : `Mark “${n.body}” done`}
                  className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border', n.done ? 'border-success bg-success text-white' : 'border-faint')}>
                  {n.done && <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
                </button>
                <span className={cn('min-w-0 flex-1 whitespace-pre-wrap break-words text-sm', n.done ? 'text-muted line-through' : 'text-charcoal')}>{n.body}</span>
                <button type="button" onClick={() => deleteNote(n.id)} aria-label={`Delete note “${n.body}”`} className="grid h-6 w-6 shrink-0 place-items-center rounded text-faint opacity-60 hover:bg-danger/10 hover:text-danger group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button>
              </li>
            ))}
            {!notes.length && <li className="flex flex-col items-center gap-1 py-5 text-center text-sm text-muted"><NotebookPen className="h-5 w-5 text-faint" aria-hidden="true" />Quick thoughts, reminders, ideas.</li>}
          </ul>
        </div>
      )}
    </section>
  );
}
