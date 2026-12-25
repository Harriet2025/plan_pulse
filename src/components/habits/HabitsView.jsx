import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Check, Pencil, Plus, Sparkles, Trash2, Trophy, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WEEKDAY_SHORT } from '../../lib/constants';
import { bestStreak, completion, doneInWeek, doneOn, dueOn, habitsOf, history, milestones, scheduleText, streak, totalDone, weeklyCounts } from '../../lib/habits';
import { POINTS } from '../../lib/rewards';
import { cn, isoWeekday, localDate } from '../../lib/utils';
import EmojiPicker from '../EmojiPicker';
import { StreakFlame, TwoTapButton, cardShadow, heroStyle } from '../ui';

// Habits (supabase/habits.sql): repeating day plans marked as habits. A check-in is the plan's DONE mark for the day,
// so it keeps the Daylo streak going, earns points like any plan, shows in the day's plans, and can carry a reminder.

const IDEAS = [
  { icon: '💧', title: 'Drink 8 glasses of water', freq: 'DAILY' },
  { icon: '📖', title: 'Read for 20 minutes', freq: 'DAILY' },
  { icon: '🏃', title: 'Exercise', freq: 'TIMES', perWeek: 3 },
  { icon: '🙏', title: 'Quiet time and prayer', freq: 'DAILY' },
  { icon: '🧘', title: 'Stretch or meditate', freq: 'DAILY' },
  { icon: '📵', title: 'No phone in bed', freq: 'DAILY' },
  { icon: '📝', title: 'Revise for 1 hour', freq: 'DAYS', days: [1, 2, 3, 4, 5] },
  { icon: '💰', title: 'Write down what I spent', freq: 'DAILY' },
];
const unitText = (s) => `${s.count} ${s.unit}${s.count === 1 ? '' : 's'}`;
const chip = (on) => cn('rounded-full border px-3 py-1.5 text-xs font-bold transition-colors', on ? 'border-rust bg-rust text-white' : 'border-oat bg-ivory text-charcoal hover:border-rust');

export default function HabitsView() {
  const { dayPlans, now, toggleDayPlan } = useApp();
  const habits = useMemo(() => habitsOf(dayPlans), [dayPlans]);
  const today = localDate(now);
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(null);   // null | { habit?, idea? }
  const selected = habits.find((h) => h.id === selectedId) ?? habits[0] ?? null;

  const live = habits.filter((h) => h.date <= today && (!h.until || h.until >= today));
  const todayList = live.filter((h) => dueOn(h, today));
  const notToday = live.filter((h) => !dueOn(h, today));
  const upcoming = habits.filter((h) => h.date > today);
  // Weekly-target habits that are met for the week no longer count as "to do"
  const counted = todayList.filter((h) => !h.perWeek || doneOn(h, today) || doneInWeek(h, now) < h.perWeek);
  const doneCount = counted.filter((h) => doneOn(h, today)).length;
  const toggle = (h) => toggleDayPlan(h.id, today, !doneOn(h, today));

  return (
    <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] items-start gap-5 xl:max-w-none xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
        <section className="relative overflow-hidden rounded-3xl p-5 text-white md:p-6" style={heroStyle} aria-label="Today's habits">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-white/70">Habits</p>
              <h2 className="mt-1 font-display text-2xl font-extrabold">
                {!habits.length ? 'Small things, every day' : counted.length ? `${doneCount} of ${counted.length} done today` : 'Nothing due today'}
              </h2>
              <p className="mt-1 max-w-md text-sm text-white/80">
                {!habits.length
                  ? 'Pick a habit, tick it off when you do it, and watch the streak grow.'
                  : counted.length && doneCount === counted.length ? 'All done. Lovely work.' : `Each tick earns ${POINTS.plan} points and keeps your Daylo streak going.`}
              </p>
            </div>
            <button type="button" onClick={() => setForm({})} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-soft px-4 py-2.5 text-sm font-extrabold text-rust-dark hover:bg-panel">
              <Plus className="h-4 w-4" aria-hidden="true" />New habit
            </button>
          </div>
          {counted.length > 0 && (
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-label="Done today" aria-valuemin={0} aria-valuemax={counted.length} aria-valuenow={doneCount}>
              <div className="h-full rounded-full bg-white transition-[width] duration-500" style={{ width: `${(doneCount / counted.length) * 100}%` }} />
            </div>
          )}
        </section>

        <AnimatePresence initial={false}>
          {form && (
            <HabitForm key={form.habit?.id ?? 'new'} habit={form.habit} idea={form.idea} today={today} now={now}
              onClose={(id) => { setForm(null); if (id) setSelectedId(id); }} />
          )}
        </AnimatePresence>

        {!habits.length && !form && <Ideas onPick={(idea) => setForm({ idea })} />}

        {habits.length > 0 && (
          <section className="rounded-3xl border border-oat bg-soft p-4 md:p-5" style={cardShadow} aria-label="Your habits">
            <HabitGroup title="Today" list={todayList} empty="Nothing due today." selected={selected} today={today} now={now} onSelect={setSelectedId} onToggle={toggle} />
            {notToday.length > 0 && <HabitGroup title="Not today" list={notToday} selected={selected} today={today} now={now} onSelect={setSelectedId} />}
            {upcoming.length > 0 && <HabitGroup title="Starting later" list={upcoming} selected={selected} today={today} now={now} onSelect={setSelectedId} />}
          </section>
        )}
        {habits.length > 0 && !form && <Ideas compact onPick={(idea) => setForm({ idea })} />}
      </div>

      {selected && <HabitDetail habit={selected} now={now} today={today} onEdit={() => setForm({ habit: selected })} />}
    </div>
  );
}

function HabitGroup({ title, list, empty, selected, today, now, onSelect, onToggle }) {
  return (
    <div className="mb-4 last:mb-0">
      <h3 className="mb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-muted">{title}</h3>
      {!list.length && <p className="text-sm text-muted">{empty}</p>}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {list.map((h) => <HabitRow key={h.id} h={h} active={selected?.id === h.id} today={today} now={now} onSelect={() => onSelect(h.id)} onToggle={onToggle && (() => onToggle(h))} />)}
      </ul>
    </div>
  );
}

function HabitRow({ h, active, today, now, onSelect, onToggle }) {
  const done = doneOn(h, today);
  const s = streak(h, now);
  const week = h.perWeek ? doneInWeek(h, now) : null;
  return (
    <li className={cn('flex items-center gap-3 rounded-2xl border bg-ivory p-2.5 pr-3 transition-colors', active ? 'border-rust' : 'border-oat')}>
      {onToggle ? (
        <button type="button" onClick={onToggle} aria-pressed={done} aria-label={done ? `Undo ${h.title} today` : `Tick off ${h.title} for today`}
          className={cn('relative grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 text-2xl transition-all active:scale-90', done ? 'border-success bg-success/15' : 'border-oat bg-soft hover:border-rust')}>
          <span aria-hidden="true">{h.icon || '✅'}</span>
          {done && <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-success text-white"><Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /></span>}
        </button>
      ) : (
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-oat bg-soft text-2xl opacity-60" aria-hidden="true">{h.icon || '✅'}</span>
      )}
      <button type="button" onClick={onSelect} className="min-w-0 flex-1 text-left" aria-label={`Open ${h.title}`}>
        <p className={cn('truncate text-sm font-bold text-charcoal', done && 'text-muted line-through decoration-2')}>{h.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          <span>{scheduleText(h)}</span>
          {week !== null && <span className={cn('font-semibold', week >= h.perWeek ? 'text-success' : 'text-charcoal')}>{week} of {h.perWeek} this week</span>}
          {h.start && <span className="inline-flex items-center gap-0.5"><Bell className="h-3 w-3" aria-hidden="true" />{h.start}</span>}
        </p>
      </button>
      <span className="flex shrink-0 items-center gap-1 text-sm font-extrabold tabular-nums text-charcoal" title={`Streak: ${unitText(s)}`}>
        <StreakFlame lit={s.count > 0} burning={false} className="h-4 w-4" />{s.count}<span className="sr-only"> {s.unit}{s.count === 1 ? '' : 's'} in a row</span>
      </span>
    </li>
  );
}

function Ideas({ onPick, compact }) {
  return (
    <section className={cn('rounded-3xl border border-oat bg-soft p-4 md:p-5', compact && 'border-dashed bg-transparent')} style={compact ? undefined : cardShadow} aria-label="Habit ideas">
      <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-charcoal"><Sparkles className="h-4 w-4 text-rust-dark" aria-hidden="true" />{compact ? 'More ideas' : 'Start with one of these'}</h3>
      {!compact && <p className="mt-1 text-xs text-muted">Tap one to set it up. You can change the name, icon and how often before you save it.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {IDEAS.map((idea) => (
          <button key={idea.title} type="button" onClick={() => onPick(idea)} className="inline-flex items-center gap-1.5 rounded-full border border-oat bg-ivory px-3 py-1.5 text-xs font-semibold text-charcoal hover:border-rust">
            <span aria-hidden="true">{idea.icon}</span>{idea.title}
          </button>
        ))}
      </div>
    </section>
  );
}

function HabitForm({ habit, idea, today, now, onClose }) {
  const { addDayPlan, editDayPlan, partners } = useApp();
  const editing = !!habit;
  const start = habit ?? idea ?? {};
  const [title, setTitle] = useState(start.title ?? '');
  const [icon, setIcon] = useState(start.icon ?? '✅');
  const [picking, setPicking] = useState(false);
  const [freq, setFreq] = useState(habit ? (habit.perWeek ? 'TIMES' : habit.repeat === 'WEEKLY' ? 'DAYS' : 'DAILY') : idea?.freq ?? 'DAILY');
  const [days, setDays] = useState(habit?.repeat === 'WEEKLY' ? habit.days : idea?.days ?? [isoWeekday(now)]);
  const [perWeek, setPerWeek] = useState(habit?.perWeek ?? idea?.perWeek ?? 3);
  const [remind, setRemind] = useState(!!habit?.start);
  const [time, setTime] = useState(habit?.start ?? '07:00');
  const [isPrivate, setIsPrivate] = useState(habit?.private ?? false);
  const [busy, setBusy] = useState(false);
  const dayShared = partners.partners.filter((p) => p.my_shares?.day_plans);

  const problem = !title.trim() ? 'Give your habit a name.' : freq === 'DAYS' && !days.length ? 'Pick at least one day.' : '';
  const toggleDay = (d) => setDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d].sort()));

  const submit = async (e) => {
    e.preventDefault();
    if (problem || busy) return;
    setBusy(true);
    const fields = {
      title: title.trim(), icon, private: isPrivate,
      repeat: freq === 'DAYS' ? 'WEEKLY' : 'DAILY', days: freq === 'DAYS' ? days : [], perWeek: freq === 'TIMES' ? Number(perWeek) : null,
      start: remind ? time : null, minutes: habit?.minutes ?? null,
    };
    const ok = editing
      ? await editDayPlan(habit.id, fields, 'Habit updated.')
      : await addDayPlan({ ...fields, kind: 'habit', date: today, until: null }, 'Habit added. Tick it off when you do it.');
    setBusy(false);
    if (ok) onClose(editing ? habit.id : null);
  };

  return (
    <motion.form onSubmit={submit} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
      className="rounded-3xl border border-rust/40 bg-soft p-4 md:p-5" style={cardShadow} aria-label={editing ? 'Edit habit' : 'New habit'}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-charcoal">{editing ? 'Edit habit' : 'New habit'}</h3>
        <button type="button" onClick={() => onClose(null)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-oat/60 hover:text-charcoal"><X className="h-4 w-4" aria-hidden="true" /></button>
      </div>

      <div className="relative mt-3 flex items-end gap-2">
        <div className="relative">
          <span className="block text-[11px] font-semibold text-muted">Icon</span>
          <button type="button" data-emoji-toggle onClick={() => setPicking((p) => !p)} aria-label={`Icon: ${icon}. Change`} aria-expanded={picking}
            className="mt-1 grid h-[42px] w-12 place-items-center rounded-xl border border-oat bg-ivory text-2xl hover:border-rust">{icon}</button>
        </div>
        <label className="min-w-0 flex-1 text-[11px] font-semibold text-muted">Name
          <input className="field mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Drink 8 glasses of water" maxLength={200} autoFocus={!idea} />
        </label>
        <AnimatePresence>{picking && <EmojiPicker placement="below" onPick={(e) => { setIcon(e); setPicking(false); }} onClose={() => setPicking(false)} />}</AnimatePresence>
      </div>

      <p className="mt-4 text-[11px] font-semibold text-muted">How often</p>
      <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="How often">
        <button type="button" aria-pressed={freq === 'DAILY'} className={chip(freq === 'DAILY')} onClick={() => setFreq('DAILY')}>Every day</button>
        <button type="button" aria-pressed={freq === 'DAYS'} className={chip(freq === 'DAYS')} onClick={() => setFreq('DAYS')}>On certain days</button>
        <button type="button" aria-pressed={freq === 'TIMES'} className={chip(freq === 'TIMES')} onClick={() => setFreq('TIMES')}>A number of times a week</button>
      </div>
      {freq === 'DAYS' && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Days of the week">
          {WEEKDAY_SHORT.map((d, i) => <button key={d} type="button" aria-pressed={days.includes(i + 1)} className={chip(days.includes(i + 1))} onClick={() => toggleDay(i + 1)}>{d}</button>)}
        </div>
      )}
      {freq === 'TIMES' && (
        <label className="mt-2 flex flex-wrap items-center gap-2 text-sm text-charcoal">
          <select className="field !w-auto !py-1.5" value={perWeek} onChange={(e) => setPerWeek(Number(e.target.value))} aria-label="Times a week">
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n === 1 ? 'Once' : `${n} times`}</option>)}
          </select>
          a week, on any days you like
        </label>
      )}

      <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs font-semibold text-charcoal">
        <input type="checkbox" className="h-4 w-4 accent-rust" checked={remind} onChange={(e) => setRemind(e.target.checked)} />Remind me
      </label>
      {remind && (
        <label className="mt-2 block text-[11px] font-semibold text-muted sm:max-w-[10rem]">At
          <input type="time" className="field mt-1 !py-1.5" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} required />
        </label>
      )}
      {(dayShared.length > 0 || isPrivate) && (
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-charcoal">
          <input type="checkbox" className="h-4 w-4 accent-rust" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />Hide from partners
        </label>
      )}

      {problem && title && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{problem}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy || !!problem} className="rounded-lg bg-rust px-4 py-2 text-xs font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">{editing ? 'Save' : 'Add habit'}</button>
        <button type="button" onClick={() => onClose(null)} className="rounded-lg px-3 py-2 text-xs font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">Cancel</button>
      </div>
    </motion.form>
  );
}

const CELL = { done: 'bg-success', missed: 'bg-danger/25', open: 'bg-soft ring-2 ring-inset ring-rust', free: 'bg-oat/60', future: 'bg-transparent', before: 'bg-transparent' };
const CELL_TEXT = { done: 'done', missed: 'missed', open: 'not done yet', free: 'no check-in', future: '', before: '' };
const nice = (key) => new Date(`${key}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

function HabitDetail({ habit: h, now, today, onEdit }) {
  const { toggleDayPlan, deleteDayPlan } = useApp();
  const s = streak(h, now), best = bestStreak(h, now), rate = completion(h, now, 30);
  const grid = history(h, now, 12), weeks = weeklyCounts(h, now, 8), goals = milestones(h, now);
  const maxBar = Math.max(1, ...weeks.map((w) => Math.max(w.done, w.target)));
  // A past day can be fixed: day habits on the days they repeat, weekly-target habits on any day
  const canTick = (c) => c.state === 'done' || c.state === 'missed' || c.state === 'open' || (h.perWeek && c.state === 'free');

  return (
    <aside className="grid gap-4 rounded-3xl border border-oat bg-soft p-4 md:p-5 xl:sticky xl:top-6" style={cardShadow} aria-label={`${h.title}: history and stats`}>
      <div className="flex items-start gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-oat bg-ivory text-2xl" aria-hidden="true">{h.icon || '✅'}</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-extrabold leading-tight text-charcoal">{h.title}</h2>
          <p className="mt-0.5 text-xs text-muted">{scheduleText(h)}{h.start ? ` · reminder at ${h.start}` : ''} · since {nice(h.date)}</p>
        </div>
        <button type="button" onClick={onEdit} aria-label="Edit habit" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-oat bg-ivory text-muted hover:border-rust hover:text-charcoal"><Pencil className="h-4 w-4" aria-hidden="true" /></button>
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
        <Stat label="Streak" value={unitText(s)} icon={<StreakFlame lit={s.count > 0} burning={s.count > 0} className="h-4 w-4" />} />
        <Stat label="Best streak" value={unitText(best)} icon={<Trophy className="h-4 w-4 text-warning" aria-hidden="true" />} />
        <Stat label="Last 30 days" value={rate === null ? '—' : `${rate}%`} />
        <Stat label="Check-ins" value={totalDone(h, now)} />
      </dl>

      <div>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Last 12 weeks</h3>
        <p className="mt-0.5 text-[11px] text-muted">Forgot to tick a day? Tap it.</p>
        <div className="mt-2 flex gap-2">
          <div className="grid grid-rows-7 gap-1 text-[9px] font-semibold leading-none text-faint" aria-hidden="true">
            {WEEKDAY_SHORT.map((d, i) => <span key={d} className="flex h-4 items-center sm:h-5">{i % 2 === 0 ? d[0] : ''}</span>)}
          </div>
          <div className="grid flex-1 grid-flow-col grid-rows-7 gap-1" role="grid" aria-label="Check-ins, last 12 weeks">
            {grid.flat().map((c) => {
              const label = `${nice(c.key)}${CELL_TEXT[c.state] ? `: ${CELL_TEXT[c.state]}` : ''}`;
              const base = cn('h-4 rounded-[4px] sm:h-5', CELL[c.state], c.key === today && 'outline outline-2 outline-offset-1 outline-charcoal/40');
              return canTick(c) && c.key <= today
                ? <button key={c.key} type="button" title={label} aria-label={`${label}. ${c.state === 'done' ? 'Untick' : 'Tick'}`} aria-pressed={c.state === 'done'}
                    onClick={() => toggleDayPlan(h.id, c.key, c.state !== 'done')} className={cn(base, 'hover:opacity-75')} />
                : <span key={c.key} title={label || undefined} className={base} />;
            })}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted" aria-hidden="true">
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-success" />Done</span>
          {!h.perWeek && <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-danger/25" />Missed</span>}
          {(h.perWeek || h.repeat === 'WEEKLY') && <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-oat/60" />{h.perWeek ? 'Not done' : 'Rest day'}</span>}
        </div>
      </div>

      <div>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Week by week</h3>
        <div className="mt-2 flex h-28 items-end gap-1.5" role="img" aria-label={`Check-ins per week, last 8 weeks: ${weeks.map((w) => `${w.done} of ${w.target}`).join(', ')}`}>
          {weeks.map((w, i) => (
            <div key={w.monday} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10px] font-bold tabular-nums text-charcoal">{w.done}</span>
              <div className="relative w-full flex-1">
                {w.target > 0 && <div className="absolute inset-x-0 bottom-0 rounded-t-md border border-dashed border-faint/60" style={{ height: `${(w.target / maxBar) * 100}%` }} />}
                <div className={cn('absolute inset-x-[3px] bottom-0 rounded-t-md', w.target && w.done >= w.target ? 'bg-success' : 'bg-rust/70')} style={{ height: `${(w.done / maxBar) * 100}%` }} />
              </div>
              <span className="text-[9px] text-faint">{i === weeks.length - 1 ? 'Now' : new Date(`${w.monday}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
            </div>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-muted">Dashed outline: what the week asked for.</p>
      </div>

      <div>
        <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Milestones</h3>
        <ul className="mt-2 grid grid-cols-4 gap-2">
          {goals.map((g) => (
            <li key={g.n} className={cn('rounded-xl border px-1 py-2 text-center', g.reached ? 'border-success/50 bg-success/10' : 'border-oat bg-ivory')}>
              <span className="block text-base" aria-hidden="true">{g.reached ? '🏅' : '🔒'}</span>
              <span className={cn('block text-[11px] font-bold', g.reached ? 'text-charcoal' : 'text-muted')}>{g.n} {g.unit}s</span>
              <span className="sr-only">{g.reached ? 'reached' : 'not reached yet'}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex justify-end border-t border-oat pt-3">
        <TwoTapButton icon={Trash2} label="Delete habit" confirmText="Tap again: delete it and its history" onConfirm={() => deleteDayPlan(h.id, 'Habit deleted.')}
          className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger">Delete</TwoTapButton>
      </div>
    </aside>
  );
}

function Stat({ label, value, icon }) {
  return (
    <div className="rounded-xl border border-oat bg-ivory px-3 py-2">
      <dt className="text-[11px] font-semibold text-muted">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-1 text-sm font-extrabold tabular-nums text-charcoal">{icon}{value}</dd>
    </div>
  );
}

