import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, CalendarPlus, Check, Clock, Flame, FolderKanban, Plus, Target, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PROGRESS_HELP, DeadlinesNotes, DoneChart, HabitsChart, PeriodTabs, WeekSchedule } from './Charts';
import Cover from './Cover';
import EventForm from '../calendar/EventForm';
import { areaStats, deadlines, planArea, planAreas } from '../../lib/areas';
import { eventsOn } from '../../lib/calendar';
import { WEEKDAY_SHORT, catIcon } from '../../lib/constants';
import { doneOn, dueOn, habitsOf } from '../../lib/habits';
import { cn, isoWeekday, localDate, taskTotals } from '../../lib/utils';
import { InfoTip, TwoTapButton, cardShadow } from '../ui';

// One area's dashboard (School, Health…): its cover, its progress for the day / week / month / year as tiles and
// charts, its goals and projects, its timetable for the week (plans with a time remind you when they start), its
// habits, its deadlines and quick notes. Everything added here is filed under the area.

const card = 'min-w-0 rounded-2xl border border-oat bg-soft p-4 md:p-5';
const fmtMin = (m) => (m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`);
const PERIOD_WORD = { DAILY: 'today', WEEKLY: 'this week', MONTHLY: 'this month', YEARLY: 'this year' };

export default function AreaView() {
  const { areaId, categories, goals, dayPlans, events, now, setView, boardFor, addArea, removeArea, openGoalModal, openGoalPage, openProject } = useApp();
  const c = categories.find((x) => x.id === areaId);
  const [period, setPeriod] = useState('WEEKLY');
  const [form, setForm] = useState(null);   // 'plan' | 'event' | null
  const s = useMemo(() => (c ? areaStats({ goals, dayPlans }, c.id, period, now) : null), [c, goals, dayPlans, period, now]);
  if (!c) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-oat bg-soft p-6 text-center">
        <p className="font-bold text-charcoal">That area is not there any more.</p>
        <button type="button" onClick={() => setView('active')} className="mt-3 rounded-xl bg-primary px-4 py-2 text-sm font-extrabold text-white">Back to the Dashboard</button>
      </div>
    );
  }
  const Icon = catIcon(c.name);
  const kept = boardFor('area', c.id);
  const areaGoals = goals.filter((g) => g.category_id === c.id && g.status === 'ACTIVE');
  const next = deadlines({ goals, events }, now, eventsOn, 60, c.id).find((d) => !d.late);
  const habitsPct = s.habitsDue ? Math.round((100 * s.habitsDone) / s.habitsDue) : null;

  const tiles = [
    { label: 'Progress', value: s.pct == null ? '—' : `${s.pct}%`, sub: `${s.done} of ${s.due} done`, color: c.color, icon: Target, bar: s.pct ?? 0 },
    { label: 'Plans done', value: `${s.plansDone}/${s.plansDue}`, sub: PERIOD_WORD[period], color: '#2563EB', icon: Check, bar: s.plansDue ? (100 * s.plansDone) / s.plansDue : 0 },
    { label: 'Time put in', value: fmtMin(s.minutesDone), sub: 'from plans you ticked', color: '#7E22CE', icon: Clock },
    { label: 'Habits', value: habitsPct == null ? '—' : `${habitsPct}%`, sub: s.habitsDue ? `${s.habitsDone} of ${s.habitsDue} check-ins` : 'No habits here yet', color: '#15803D', icon: Flame, bar: habitsPct ?? 0 },
    { label: 'Next deadline', value: next ? new Date(`${next.key}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—', sub: next ? next.title : 'Nothing dated', color: '#C2410C', icon: CalendarPlus },
  ];

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <Cover board="area" categoryId={c.id} color={c.color} label={`${c.name} cover`} className="min-h-[13rem] p-5 md:p-7">
        <button type="button" onClick={() => setView('active')} className="inline-flex items-center gap-1 rounded-lg bg-black/30 px-2.5 py-1.5 text-xs font-bold text-white backdrop-blur hover:bg-black/45">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Dashboard
        </button>
        <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-2 border-white/80 text-white shadow-lg" style={{ background: c.color }} aria-hidden="true"><Icon className="h-7 w-7" /></span>
            <div className="min-w-0">
              <h2 className="truncate text-2xl font-extrabold md:text-3xl">{c.name}</h2>
              <p className="text-sm text-white/90">{s.pct == null ? `Nothing planned ${PERIOD_WORD[period]} yet` : `${s.pct}% done ${PERIOD_WORD[period]} · ${areaGoals.length} active goal${areaGoals.length === 1 ? '' : 's'}`}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <PeriodTabs value={period} onChange={setPeriod} light label={`${c.name} progress for`} />
            <InfoTip text={PROGRESS_HELP} label="What progress counts" align="right" className="[&>button]:text-white [&>button:hover]:bg-white/20" />
          </div>
        </div>
      </Cover>

      {!kept && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rust/40 bg-rust/5 p-4">
          <p className="text-sm text-charcoal"><b>Follow {c.name}?</b> Keep it in My dashboards on your Dashboard, with its own cover.</p>
          <button type="button" onClick={() => addArea(c.id)} className="rounded-xl bg-primary px-4 py-2 text-sm font-extrabold text-white hover:bg-primary-hover">Add to My dashboards</button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => openGoalModal({ cat: c.name })} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-extrabold text-white hover:bg-primary-hover"><Plus className="h-4 w-4" strokeWidth={3} aria-hidden="true" />New {c.name} goal</button>
        <button type="button" onClick={() => setForm('plan')} className="inline-flex items-center gap-1.5 rounded-xl border border-oat bg-soft px-3.5 py-2 text-sm font-bold text-charcoal hover:border-rust"><Clock className="h-4 w-4 text-rust-dark" aria-hidden="true" />Add to timetable</button>
        <button type="button" onClick={() => setForm('event')} className="inline-flex items-center gap-1.5 rounded-xl border border-oat bg-soft px-3.5 py-2 text-sm font-bold text-charcoal hover:border-rust"><CalendarPlus className="h-4 w-4 text-rust-dark" aria-hidden="true" />Add an event or deadline</button>
      </div>

      <AnimatePresence>{form === 'plan' && <TimetableForm key="tf" area={c} onClose={() => setForm(null)} />}</AnimatePresence>
      {form === 'event' && <EventForm at={{ date: localDate(now), categoryId: c.id }} onClose={() => setForm(null)} />}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-oat bg-oat md:grid-cols-5" style={cardShadow}>
        {tiles.map((t, i) => <Tile key={t.label} {...t} wide={i === tiles.length - 1 && tiles.length % 2 === 1} />)}
      </dl>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <DoneChart period={period} categoryId={c.id} title={`${c.name}: done each day`} />
            <GoalBars area={c} goals={areaGoals} onOpen={(g) => (g.kind === 'project' ? openProject(g.id) : openGoalPage('own', g.id))} />
          </div>
          <WeekSchedule categoryId={c.id} onAdd={() => setForm('plan')} />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 md:gap-6">
            <HabitsChart categoryId={c.id} />
            <AreaHabits area={c} />
          </div>
        </div>
        <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:gap-6" aria-label={`${c.name} at a glance`}>
          <DeadlinesNotes categoryId={c.id} />
          <Untagged area={c} />
          {kept && (
            <div className="flex justify-end">
              <TwoTapButton icon={Trash2} label={`Remove the ${c.name} dashboard`} confirmText="Tap again: remove (goals and plans stay)" onConfirm={async () => { if (await removeArea(kept.id)) setView('active'); }}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger">Remove this dashboard</TwoTapButton>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Tile({ label, value, sub, color, icon: Icon, bar, wide }) {
  return (
    <div className={cn('min-w-0 bg-soft px-4 py-3.5', wide && 'col-span-2 md:col-span-1')}>
      <dt className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-muted">
        <Icon className="h-3.5 w-3.5 shrink-0" style={{ color }} strokeWidth={2.2} aria-hidden="true" /><span className="truncate">{label}</span>
      </dt>
      <dd className="mt-1.5">
        <span className="block truncate text-xl font-extrabold tabular-nums text-charcoal">{value}</span>
        <span className="block truncate text-xs text-muted">{sub}</span>
        {bar != null && <span className="mt-2.5 block h-1 overflow-hidden rounded-full bg-oat"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, bar)}%`, background: color }} /></span>}
      </dd>
    </div>
  );
}

/** Each active goal and project of the area as a progress bar in the area's colour. */
function GoalBars({ area, goals, onOpen }) {
  const { openGoalModal } = useApp();
  return (
    <section className={card} style={cardShadow} aria-labelledby="gbH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="gbH" className="text-sm font-extrabold text-charcoal">Goals and projects</h2>
        <span className="text-xs font-bold text-muted">{goals.length} active</span>
      </div>
      {goals.length ? (
        <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3">
          {goals.slice(0, 8).map((g) => {
            const t = taskTotals([g]);
            return (
              <li key={g.id}>
                <button type="button" onClick={() => onOpen(g)} className="w-full text-left">
                  <span className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-1.5 font-bold text-charcoal">
                      {g.kind === 'project' ? <FolderKanban className="h-3.5 w-3.5 shrink-0 text-muted" aria-label="Project" /> : <Target className="h-3.5 w-3.5 shrink-0 text-muted" aria-label="Goal" />}
                      <span className="truncate hover:underline">{g.title}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-muted">{t.done}/{t.total} · <b className="text-charcoal">{t.pct}%</b></span>
                  </span>
                  <span className="mt-1 block h-2 overflow-hidden rounded-full bg-oat"><span className="block h-full rounded-full" style={{ width: `${t.pct}%`, background: area.color }} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-3 rounded-xl border border-dashed border-oat p-5 text-center">
          <p className="text-sm font-bold text-charcoal">No {area.name} goals yet</p>
          <p className="mt-1 text-xs text-muted">Set goals for the week, the semester or the year, with the steps to get there.</p>
          <button type="button" onClick={() => openGoalModal({ cat: area.name })} className="mt-3 rounded-lg bg-primary px-3 py-1.5 text-xs font-extrabold text-white hover:bg-primary-hover">Set a goal</button>
        </div>
      )}
    </section>
  );
}

/** The area's habits for today, with a tick each. */
function AreaHabits({ area }) {
  const { dayPlans, goals, now, toggleDayPlan, setView } = useApp();
  const today = localDate(now);
  const list = habitsOf(dayPlans).filter((h) => planAreas(h, goals).includes(area.id) && h.date <= today && dueOn(h, today));
  return (
    <section className={card} style={cardShadow} aria-labelledby="ahH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="ahH" className="text-sm font-extrabold text-charcoal">{area.name} habits today</h2>
        <button type="button" onClick={() => setView('habits')} className="text-xs font-bold text-rust-dark hover:underline">All habits</button>
      </div>
      <ul className="mt-2 grid gap-1">
        {list.map((h) => {
          const d = doneOn(h, today);
          return (
            <li key={h.id}>
              <button type="button" onClick={() => toggleDayPlan(h.id, today, !d)} aria-pressed={d} aria-label={d ? `Undo ${h.title} today` : `Tick off ${h.title} for today`}
                className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-2 text-left hover:bg-panel">
                <span className={cn('grid h-8 w-8 place-items-center rounded-lg border text-[15px]', d ? 'border-success bg-success/15' : 'border-oat bg-ivory')} aria-hidden="true">{h.icon || '✅'}</span>
                <span className={cn('min-w-0 flex-1 truncate text-sm font-semibold', d ? 'text-muted line-through' : 'text-charcoal')}>{h.title}</span>
                {d && <Check className="h-4 w-4 text-success" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
        {!list.length && <li className="py-4 text-center text-sm text-muted">No {area.name} habits due today. Give a habit this area in Habits and it shows here.</li>}
      </ul>
    </section>
  );
}

/** Plans and habits with no area yet: file them under this one with a tap. */
function Untagged({ area }) {
  const { dayPlans, goals, editDayPlan } = useApp();
  const list = dayPlans.filter((p) => p.repeat !== 'NONE' && !planArea(p, goals)).slice(0, 6);
  if (!list.length) return null;
  return (
    <section className={card} style={cardShadow} aria-labelledby="utH">
      <h2 id="utH" className="text-sm font-extrabold text-charcoal">Are any of these for {area.name}?</h2>
      <p className="mt-0.5 text-xs text-muted">They are not in any area yet. Add the ones that belong here.</p>
      <ul className="mt-2 grid gap-1">
        {list.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-panel">
            <span className="min-w-0 flex-1 truncate text-sm text-charcoal">{p.icon ? `${p.icon} ` : ''}{p.title}</span>
            <button type="button" onClick={() => editDayPlan(p.id, { areaIds: [area.id] }, `Added to ${area.name}.`)} className="shrink-0 rounded-lg border border-oat bg-ivory px-2 py-1 text-[11px] font-bold text-charcoal hover:border-rust">Add to {area.name}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A class, a library session, a gym slot…: a plan that repeats on chosen days at a time, filed under the area. */
function TimetableForm({ area, onClose }) {
  const { addDayPlan, now } = useApp();
  const [title, setTitle] = useState('');
  const [days, setDays] = useState([isoWeekday(now)]);
  const [once, setOnce] = useState(false);
  const [date, setDate] = useState(localDate(now));
  const [start, setStart] = useState('09:00');
  const [minutes, setMinutes] = useState(60);
  const [busy, setBusy] = useState(false);
  const problem = !title.trim() ? 'Give it a name.' : !once && !days.length ? 'Pick at least one day.' : '';
  const toggle = (d) => setDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d].sort()));
  const chip = (on) => cn('rounded-full border px-3 py-1.5 text-xs font-bold', on ? 'border-rust bg-rust text-white' : 'border-oat bg-ivory text-charcoal hover:border-rust');
  const submit = async (e) => {
    e.preventDefault();
    if (problem || busy) return;
    setBusy(true);
    const ok = await addDayPlan({
      title: title.trim(), date: once ? date : localDate(now), start, minutes: Number(minutes), areaIds: [area.id],
      repeat: once ? 'NONE' : days.length === 7 ? 'DAILY' : 'WEEKLY', days: once || days.length === 7 ? [] : days, until: null,
    }, `Added to your ${area.name} timetable. You get a reminder at ${start}.`);
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <motion.form onSubmit={submit} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
      className="rounded-2xl border border-rust/40 bg-soft p-4 md:p-5" style={cardShadow} aria-label={`Add to the ${area.name} timetable`}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-charcoal">Add to the {area.name} timetable</h3>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-oat/60"><X className="h-4 w-4" aria-hidden="true" /></button>
      </div>
      <label className="mt-3 block text-[11px] font-semibold text-muted">What
        <input className="field mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Library: revise Statistics" maxLength={200} autoFocus />
      </label>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="How often">
        <button type="button" aria-pressed={!once} className={chip(!once)} onClick={() => setOnce(false)}>Every week</button>
        <button type="button" aria-pressed={once} className={chip(once)} onClick={() => setOnce(true)}>Just once</button>
      </div>
      {once ? (
        <label className="mt-2 block text-[11px] font-semibold text-muted sm:max-w-[12rem]">Day
          <input type="date" className="field mt-1 !py-1.5" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Days of the week">
          {WEEKDAY_SHORT.map((d, i) => <button key={d} type="button" aria-pressed={days.includes(i + 1)} className={chip(days.includes(i + 1))} onClick={() => toggle(i + 1)}>{d}</button>)}
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-sm">
        <label className="block text-[11px] font-semibold text-muted">At
          <input type="time" className="field mt-1 !py-1.5" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} required />
        </label>
        <label className="block text-[11px] font-semibold text-muted">For
          <select className="field mt-1 !py-1.5" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[15, 30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{fmtMin(m)}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-2 text-[11px] text-muted">You get a reminder when it starts, on devices where notifications are on.</p>
      {problem && title && <p className="mt-2 text-xs font-semibold text-danger" role="alert">{problem}</p>}
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={busy || !!problem} className="rounded-lg bg-primary px-4 py-2 text-xs font-extrabold text-white hover:bg-primary-hover disabled:opacity-50">Add</button>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-xs font-semibold text-muted hover:bg-oat/60">Cancel</button>
      </div>
    </motion.form>
  );
}
