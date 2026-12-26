import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, Diamond, Gauge, ListChecks, MapPin, Megaphone, Repeat, SquareCheck, Target } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { horizonOf } from '../lib/constants';
import { platformOf } from '../lib/content';
import { FIRST_KINDS, KINDS, clock, itemsOn, minutesClock, monthWeeks, shiftAnchor, viewTitle, weekOf } from '../lib/calendar';
import { cn, dayLoad, fmtMinutes, localDate, parseDay } from '../lib/utils';
import EventForm from './calendar/EventForm';
import TimeGrid, { ItemChip } from './calendar/TimeGrid';
import { Bar, cardShadow } from './ui';

// One calendar for everything: your events, day plans, habits and goal deadlines, by year, month, week or day.
// Events are kept in supabase/calendar_events.sql; the rest come from the goals and plans you already have.

const LOAD_FILL = { ok: 'bg-success', tight: 'bg-warning', over: 'bg-danger', rest: 'bg-blush-dark' };
const LOAD_TEXT = { ok: 'text-success', tight: 'text-warning', over: 'text-danger', rest: 'text-muted' };
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const VIEWS = [['year', 'Year'], ['month', 'Month'], ['week', 'Week'], ['day', 'Day']];
const KIND_DOT = { event: '#0E7C86', plan: '#4A78D4', habit: '#16A34A', goal: '#B45309', task: '#C2410C', content: '#DB2777' };
const MAX_CHIPS = 3;

const PREFS_KEY = 'auragoal.calendar';
const readPrefs = () => { try { return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'); } catch { return {}; } };
// Saved kinds, plus any kind added since they were saved (switched on)
const savedKinds = () => {
  const p = readPrefs();
  if (!Array.isArray(p.kinds)) return new Set(KINDS.map((k) => k.id));
  const known = Array.isArray(p.known) ? p.known : FIRST_KINDS;
  return new Set([...p.kinds, ...KINDS.map((k) => k.id).filter((id) => !known.includes(id))]);
};
const savePrefs = (p) => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* fine */ } };

export default function CalendarView() {
  const { goals, dayPlans, events, content, categories, user, now, openGoal, openProject, openContent, openDay, openLighten, calendarFocus, consumeCalendarFocus } = useApp();
  const todayKey = localDate(now);
  const [view, setView] = useState(() => (VIEWS.some(([v]) => v === readPrefs().view) ? readPrefs().view : 'month'));
  const [kinds, setKinds] = useState(savedKinds);
  const [category, setCategory] = useState(null);
  const [anchor, setAnchor] = useState(() => parseDay(todayKey));
  const [selected, setSelected] = useState(todayKey);
  const [form, setForm] = useState(null);   // null | { event } | { at: { date, time? } }

  useEffect(() => { savePrefs({ view, kinds: [...kinds], known: KINDS.map((k) => k.id) }); }, [view, kinds]);

  // Jumped here from elsewhere (the dashboard's heads-up, a reminder): show that day
  useEffect(() => {
    if (!calendarFocus) return;
    setSelected(calendarFocus.key);
    setAnchor(parseDay(calendarFocus.key));
    consumeCalendarFocus();
  }, [calendarFocus, consumeCalendarFocus]);

  // What is on a day, cached for this render's data and filters
  const itemsFor = useMemo(() => {
    const cache = new Map();
    return (key) => {
      if (!cache.has(key)) cache.set(key, itemsOn({ key, goals, dayPlans, events, categories, kinds, category, now, content: content ?? [] }));
      return cache.get(key);
    };
  }, [goals, dayPlans, events, content, categories, kinds, category, now]);

  const select = (key) => { setSelected(key); setAnchor(parseDay(key)); };
  const go = (n) => { const d = shiftAnchor(view, anchor, n); setAnchor(d); setSelected(localDate(d)); };
  const goToday = () => select(todayKey);
  const showView = (v) => { setView(v); setAnchor(parseDay(selected)); };
  const openItem = useCallback((it) => {
    if (it.kind === 'event') setForm({ event: it.event });
    else if (it.kind === 'goal') { if (it.goal.status === 'ACTIVE') openGoal(it.goal.id); else select(it.goal.due_date); }
    else if (it.kind === 'task') { if (it.goal.kind === 'project') openProject(it.goal.id); else if (it.goal.status === 'ACTIVE') openGoal(it.goal.id); else select(it.task.due); }
    else if (it.kind === 'content') openContent(it.content.id);
    else openDay(it.id.split('@')[1]);
  }, [openGoal, openProject, openContent, openDay]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleKind = (id) => setKinds((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // Keys: T today, Y M W D views, ← → move, N new event (not while typing or with a dialog open)
  useEffect(() => {
    const onKey = (e) => {
      if (form || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"], [role=dialog]')) return;
      const k = e.key.toLowerCase();
      const v = { y: 'year', m: 'month', w: 'week', d: 'day' }[k];
      if (v) showView(v);
      else if (k === 't') goToday();
      else if (k === 'n') setForm({ at: { date: selected } });
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const chip = (on) => cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors', on ? 'border-charcoal/20 bg-ivory text-charcoal' : 'border-dashed border-oat bg-transparent text-muted line-through');
  const navBtn = 'grid h-9 w-9 place-items-center rounded-xl border border-oat bg-soft text-charcoal hover:border-blush';

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="min-w-0 rounded-xl border border-oat bg-soft p-4 md:p-6" style={cardShadow} aria-labelledby="calTitle">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="calTitle" className="text-xl font-extrabold tracking-tight text-charcoal" aria-live="polite">{viewTitle(view, anchor)}</h2>
            <p className="hidden text-xs text-muted md:block">Keys: T today · Y M W D views · ← → move · N new event</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={goToday} className="rounded-xl border border-oat bg-soft px-3.5 py-2 text-sm font-bold text-charcoal hover:border-blush">Today</button>
            <button type="button" onClick={() => go(-1)} className={navBtn} aria-label={`Previous ${view}`}><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" onClick={() => go(1)} className={navBtn} aria-label={`Next ${view}`}><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-4 gap-1 rounded-2xl bg-oat/60 p-1" role="tablist" aria-label="View">
            {VIEWS.map(([v, text]) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => showView(v)}
                className={cn('rounded-xl px-3 py-1.5 text-sm font-extrabold transition-colors sm:px-4', view === v ? 'bg-rust text-white shadow-md' : 'text-charcoal hover:bg-soft/70')}>{text}</button>
            ))}
          </div>
          <button type="button" onClick={() => setForm({ at: { date: selected } })} className="inline-flex items-center gap-1.5 rounded-xl bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong">
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />New event
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Show">
          {KINDS.map((k) => (
            <button key={k.id} type="button" aria-pressed={kinds.has(k.id)} onClick={() => toggleKind(k.id)} className={chip(kinds.has(k.id))}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: KIND_DOT[k.id] }} aria-hidden="true" />{k.label}
            </button>
          ))}
          <select className="field !w-auto !rounded-full !py-1.5 !text-xs font-bold" value={category ?? ''} onChange={(e) => setCategory(e.target.value ? Number(e.target.value) : null)} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        {view === 'year' && <YearView year={anchor.getFullYear()} itemsFor={itemsFor} todayKey={todayKey} selected={selected} onSelect={select}
          onMonth={(m) => { setAnchor(new Date(anchor.getFullYear(), m, 1)); setSelected(localDate(new Date(anchor.getFullYear(), m, 1))); setView('month'); }} />}
        {view === 'month' && <MonthView anchor={anchor} itemsFor={itemsFor} dayPlans={dayPlans} user={user} todayKey={todayKey} selected={selected} onSelect={select} onOpen={openItem} />}
        {(view === 'week' || view === 'day') && (
          <>
            <div className={cn(view === 'week' && 'hidden md:block')}>
              <TimeGrid days={view === 'week' ? weekOf(anchor) : [anchor]} itemsFor={itemsFor} todayKey={todayKey} now={now} selected={selected}
                onSelect={select} onOpen={openItem} onNew={(at) => setForm({ at })} />
            </div>
            {/* Phones: a week as a list of days */}
            {view === 'week' && <WeekList days={weekOf(anchor)} itemsFor={itemsFor} todayKey={todayKey} onSelect={(k) => { select(k); setView('day'); }} onOpen={openItem} />}
          </>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
          {KINDS.map((k) => <span key={k.id} className="inline-flex items-center gap-1.5"><span className="h-3 w-1 rounded-full" style={{ background: KIND_DOT[k.id] }} />{k.label}</span>)}
          <span>Events and goals take their category&rsquo;s colour.</span>
        </div>
      </section>

      <DayPanel dayKey={selected} todayKey={todayKey} items={itemsFor(selected)} load={dayLoad(dayPlans, user, selected)} view={view}
        onOpen={openItem} onNewEvent={() => setForm({ at: { date: selected } })} onPlan={() => openDay(selected)} onLighten={() => openLighten(selected)}
        onDayView={() => showView('day')} />

      <AnimatePresence>
        {form && <EventForm key={form.event?.id ?? 'new'} event={form.event} at={form.at} onClose={() => setForm(null)} />}
      </AnimatePresence>
    </div>
  );
}

// ---- Year: twelve small months, each day shaded by how much is on it ---------------------------------------------

function YearView({ year, itemsFor, todayKey, selected, onSelect, onMonth }) {
  const months = useMemo(() => Array.from({ length: 12 }, (_, m) => m), []);
  const stats = useMemo(() => {
    let ev = 0, deadlines = 0, busy = 0;
    for (let d = new Date(year, 0, 1); d.getFullYear() === year; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const items = itemsFor(localDate(d));
      ev += items.filter((i) => i.kind === 'event' && i.first).length;
      deadlines += items.filter((i) => i.kind === 'goal' || i.milestone).length;
      if (items.length) busy += 1;
    }
    return { ev, deadlines, busy };
  }, [year, itemsFor]);
  return (
    <>
      <p className="mt-4 text-sm text-muted">
        <b className="text-charcoal">{stats.ev}</b> event{stats.ev === 1 ? '' : 's'} · <b className="text-charcoal">{stats.deadlines}</b> goal deadline{stats.deadlines === 1 ? '' : 's'} · <b className="text-charcoal">{stats.busy}</b> days with something on
      </p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {months.map((m) => <MiniMonth key={m} year={year} month={m} itemsFor={itemsFor} todayKey={todayKey} selected={selected} onSelect={onSelect} onMonth={onMonth} />)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted" aria-hidden="true">
        <span>Less</span>{['bg-oat/40', 'bg-rust/15', 'bg-rust/30', 'bg-rust/55'].map((c) => <span key={c} className={cn('h-3 w-3 rounded', c)} />)}<span>More</span>
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[#B45309]" />Goal deadline</span>
      </div>
    </>
  );
}

const heat = (n) => (n === 0 ? '' : n === 1 ? 'bg-rust/15' : n <= 3 ? 'bg-rust/30' : 'bg-rust/55 text-white');

function MiniMonth({ year, month, itemsFor, todayKey, selected, onSelect, onMonth }) {
  const weeks = monthWeeks(year, month);
  const name = new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long' });
  return (
    <div className="rounded-2xl border border-oat bg-ivory p-3">
      <button type="button" onClick={() => onMonth(month)} className="mb-1.5 rounded-md px-1 text-sm font-extrabold text-charcoal hover:text-rust-dark hover:underline" aria-label={`Open ${name} ${year}`}>{name}</button>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAYS.map((d) => <span key={d} className="text-[9px] font-bold uppercase text-faint" aria-hidden="true">{d[0]}</span>)}
        {weeks.flat().map((d) => {
          const key = localDate(d);
          if (d.getMonth() !== month) return <span key={key} />;
          const items = itemsFor(key);
          const deadline = items.some((i) => i.kind === 'goal' || i.milestone);
          return (
            <button key={key} type="button" onClick={() => onSelect(key)} aria-pressed={selected === key} aria-current={key === todayKey ? 'date' : undefined}
              aria-label={`${d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}${items.length ? `, ${items.length} item${items.length === 1 ? '' : 's'}` : ''}`}
              className={cn('relative grid h-7 place-items-center rounded-md text-[11px] font-semibold tabular-nums text-charcoal hover:ring-1 hover:ring-rust', heat(items.length),
                key === todayKey && 'ring-2 ring-rust', selected === key && 'outline outline-2 outline-offset-1 outline-charcoal/50')}>
              {d.getDate()}
              {deadline && <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#B45309]" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// In a month cell: goal deadlines, then events, then task deadlines (milestones first), then plans and habits
const cellRank = (it) => (it.kind === 'goal' ? 0 : it.kind === 'event' ? 1 : it.kind === 'task' ? (it.milestone ? 1.4 : 1.6) : it.kind === 'content' ? 1.8 : it.kind === 'plan' && !it.allDay ? 2 : it.kind === 'plan' ? 3 : 4);

// ---- Month --------------------------------------------------------------------------------------------------------

function MonthView({ anchor, itemsFor, dayPlans, user, todayKey, selected, onSelect, onOpen }) {
  const weeks = useMemo(() => monthWeeks(anchor.getFullYear(), anchor.getMonth()), [anchor]);
  return (
    <div className="mt-4 grid grid-cols-7 gap-1 text-center md:gap-1.5">
      {WEEKDAYS.map((d) => <div key={d} className="pb-1 text-[11px] font-bold uppercase tracking-wider text-muted">{d}</div>)}
      {weeks.flat().map((day) => {
        const key = localDate(day);
        // In a small cell the most useful come first: deadlines, events, timed plans, then any-time plans and habits
        const items = [...itemsFor(key)].sort((a, b) => cellRank(a) - cellRank(b) || (a.from ?? 0) - (b.from ?? 0));
        const load = dayLoad(dayPlans, user, key);
        const full = load.capacity ? Math.min(100, Math.round((100 * load.planned) / load.capacity)) : 100;
        const label = `${day.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}${items.length ? `, ${items.length} item${items.length === 1 ? '' : 's'}` : ''}${load.planned ? `, ${fmtMinutes(load.planned)} planned${load.state === 'over' ? ', too much' : ''}` : ''}`;
        return (
          <div key={key} role="button" tabIndex={0} onClick={() => onSelect(key)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(key); } }}
            aria-label={label} aria-pressed={selected === key} aria-current={key === todayKey ? 'date' : undefined}
            className={cn('flex min-h-[3.5rem] min-w-0 cursor-pointer flex-col gap-1 rounded-xl border p-1 text-left transition-colors md:min-h-[6.5rem] md:p-1.5',
              selected === key ? 'border-rust bg-rust/10' : 'border-oat/70 hover:border-blush hover:bg-oat/30', day.getMonth() !== anchor.getMonth() && 'opacity-45')}>
            <span className="flex items-center justify-between gap-1">
              <span className={cn('grid h-6 w-6 place-items-center rounded-full text-xs font-bold tabular-nums', key === todayKey ? 'bg-rust text-white' : 'text-charcoal')}>{day.getDate()}</span>
              {load.planned > 0 && <span className={cn('hidden text-[11px] font-extrabold tabular-nums md:inline', LOAD_TEXT[load.state])}>{fmtMinutes(load.planned)}</span>}
            </span>
            <span className="hidden min-w-0 flex-col gap-0.5 md:flex">
              {items.slice(0, MAX_CHIPS).map((it) => <ItemChip key={it.id} it={it} onOpen={onOpen} compact />)}
              {items.length > MAX_CHIPS && <span className="px-1 text-[11px] font-bold text-muted">+{items.length - MAX_CHIPS} more</span>}
            </span>
            <span className="flex flex-wrap gap-0.5 md:hidden" aria-hidden="true">
              {items.slice(0, 4).map((it) => <span key={it.id} className="h-1.5 w-1.5 rounded-full" style={{ background: it.color }} />)}
            </span>
            {load.planned > 0 && (
              <span className="mt-auto block h-1 w-full overflow-hidden rounded-full bg-oat" aria-hidden="true">
                <span className={cn('block h-full rounded-full', LOAD_FILL[load.state])} style={{ width: `${full}%` }} />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---- Week on a phone: a list of days ---------------------------------------------------------------------------

function WeekList({ days, itemsFor, todayKey, onSelect, onOpen }) {
  return (
    <ul className="mt-4 grid gap-2 md:hidden">
      {days.map((d) => {
        const key = localDate(d), items = itemsFor(key);
        return (
          <li key={key} className="rounded-2xl border border-oat bg-ivory p-3">
            <button type="button" onClick={() => onSelect(key)} className="flex w-full items-center justify-between gap-2 text-left">
              <span className={cn('text-sm font-extrabold', key === todayKey ? 'text-rust-dark' : 'text-charcoal')}>{d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}{key === todayKey && ' · Today'}</span>
              <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
            </button>
            {items.length ? (
              <div className="mt-2 grid gap-1">
                {items.map((it) => (
                  <div key={it.id} className="flex min-w-0 items-center gap-2">
                    <span className="w-14 shrink-0 text-[11px] font-semibold tabular-nums text-muted">{it.allDay ? 'All day' : minutesClock(it.from)}</span>
                    <div className="min-w-0 flex-1"><ItemChip it={it} onOpen={onOpen} /></div>
                  </div>
                ))}
              </div>
            ) : <p className="mt-1 text-xs text-muted">Nothing on.</p>}
          </li>
        );
      })}
    </ul>
  );
}

// ---- The selected day -------------------------------------------------------------------------------------------

function DayPanel({ dayKey, todayKey, items, load, view, onOpen, onNewEvent, onPlan, onLighten, onDayView }) {
  const date = parseDay(dayKey);
  return (
    <aside className="rounded-xl border border-oat bg-soft p-4 md:p-6 xl:sticky xl:top-6" style={cardShadow} aria-label="Selected day">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-rust-dark">{dayKey === todayKey ? 'Today' : 'Selected day'}</p>
      <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-charcoal">{date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>

      {(load.planned > 0 || load.state === 'rest') && (
        <div className="mt-4 rounded-2xl border border-oat bg-ivory p-3">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-charcoal"><Gauge className="h-4 w-4 text-muted" aria-hidden="true" />Time planned</span>
            <span className={cn('font-extrabold tabular-nums', LOAD_TEXT[load.state])}>
              {fmtMinutes(load.planned)}{load.capacity > 0 && <span className="font-semibold text-muted"> of {fmtMinutes(load.capacity)}</span>}
            </span>
          </div>
          <Bar pct={load.capacity ? Math.min(100, Math.round((100 * load.planned) / load.capacity)) : 100} height="h-2" className="mt-2" fill={LOAD_FILL[load.state]} label="Time planned" />
          <p className="mt-2 text-xs leading-snug text-muted">
            {load.state === 'over' ? `About ${fmtMinutes(load.over)} too much for one day.` : load.state === 'rest' ? 'This is a rest day, so anything planned here is extra.'
              : load.state === 'tight' ? 'A full day.' : `${fmtMinutes(load.free)} still free.`}
          </p>
          {load.state === 'over' && (
            <button type="button" onClick={onLighten} className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-extrabold text-rust-dark hover:underline">Lighten this day<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
          )}
        </div>
      )}

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((it) => (
            <motion.div key={it.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <AgendaItem it={it} onOpen={onOpen} />
            </motion.div>
          ))}
        </AnimatePresence>
        {!items.length && <p className="rounded-2xl border border-dashed border-blush/50 bg-ivory px-4 py-6 text-center text-sm text-muted">Nothing on this day.</p>}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={onNewEvent} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-oat bg-ivory px-3 py-2.5 text-sm font-extrabold text-charcoal hover:border-rust">
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />Add event
        </button>
        <button type="button" onClick={onPlan} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rust px-3 py-2.5 text-sm font-extrabold text-white hover:bg-rust-strong">
          <ListChecks className="h-4 w-4" aria-hidden="true" />Plan this day
        </button>
      </div>
      {view !== 'day' && (
        <button type="button" onClick={onDayView} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-charcoal">Open in day view<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
      )}
    </aside>
  );
}

function AgendaItem({ it, onOpen }) {
  const Icon = it.kind === 'goal' ? Target : it.kind === 'event' ? CalendarDays : it.kind === 'task' ? (it.milestone ? Diamond : SquareCheck) : it.kind === 'content' ? Megaphone : ListChecks;
  const time = it.allDay ? (it.kind === 'event' && it.days > 1 ? `All day · day ${it.dayNo} of ${it.days}` : 'All day') : `${minutesClock(it.from)} – ${minutesClock(it.to)}`;
  const sub = it.kind === 'goal'
    ? `${horizonOf(it.goal.timeframe).label} goal ends${it.category ? ` · ${it.category}` : ''}${it.done ? ' · completed' : ''}`
    : it.kind === 'task' ? `${it.milestone ? 'Milestone' : 'Task due'} · ${it.goal.title}${it.done ? ' · done' : ''}`
    : it.kind === 'content' ? [it.allDay ? (it.done ? 'Posted' : 'To post') : `Post at ${minutesClock(it.from)}`, platformOf(it.content.platform).label].join(' · ')
    : it.kind === 'event' ? [it.event.startTime ? `${clock(it.event.startTime)}${it.event.endTime ? ` – ${clock(it.event.endTime)}` : ''}` : time, it.category].filter(Boolean).join(' · ')
    : [it.allDay ? 'Any time' : time, it.kind === 'habit' ? 'habit' : it.repeats && 'repeats'].filter(Boolean).join(' · ');
  return (
    <button type="button" onClick={() => onOpen(it)} className="flex w-full items-center gap-3 rounded-2xl border border-oat bg-ivory p-2.5 text-left transition-colors hover:border-rust">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: it.color }}>
        {it.done ? <Check className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block break-words text-sm font-bold leading-snug', it.done ? 'text-muted line-through' : 'text-charcoal')}>{it.title}</span>
        <span className={cn('block text-xs', it.overdue && (it.kind === 'goal' || it.kind === 'task' || it.kind === 'content') ? 'font-semibold text-danger' : 'text-muted')}>
          {it.overdue && (it.kind === 'goal' || it.kind === 'task' || it.kind === 'content') ? `Overdue · ${sub}` : sub}
          {it.kind === 'event' && it.event.repeat !== 'NONE' && <Repeat className="ml-1 inline h-3 w-3" aria-label="repeats" />}
        </span>
        {it.kind === 'event' && it.event.location && <span className="mt-0.5 flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" aria-hidden="true" />{it.event.location}</span>}
      </span>
    </button>
  );
}
