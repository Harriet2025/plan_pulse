import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CalendarDays, CalendarPlus, Clapperboard, ClipboardCheck, Flame, FolderKanban, ListPlus, Target, Trophy, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { eventsOn } from '../lib/calendar';
import { doneInWeek, doneOn, dueOn, habitsOf } from '../lib/habits';
import { accountBalances, formatMoney, titheSummary, totalBalance } from '../lib/money';
import { myTasks, projectsOf } from '../lib/projects';
import { upcoming } from '../lib/content';
import { addDays, cn, daysUntil, dayLoad, fmtMinutes, localDate, plansOn, taskTotals } from '../lib/utils';
import { cardShadow } from './ui';
import EventForm from './calendar/EventForm';
import { EntryForm } from './money/MoneyForms';

// The top of the Dashboard: one tile for each part of life Daylo keeps (today, goals, habits, calendar, projects,
// money, content, streak). Each shows where things stand and opens its section. The buttons add a plan, an event or
// a money entry straight from here.

// Each tile has its own colour (its icon, the stripe on top and its bar), so the row never reads as one grey block
function Tile({ Icon, color, label, value, caption, onClick, warn = false, pct = null }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${label}: ${value}. ${caption}`}
      className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-oat bg-soft p-3.5 pt-4 text-left transition-colors hover:border-rust" style={cardShadow}>
      <span className="absolute inset-x-0 top-0 h-1" style={{ background: color }} aria-hidden="true" />
      <span className="flex min-w-0 items-center gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white" style={{ background: color }} aria-hidden="true"><Icon className="h-4 w-4" strokeWidth={2.2} /></span>
        <span className="truncate text-[11px] font-bold uppercase tracking-wider text-muted">{label}</span>
      </span>
      <span className="mt-2 truncate text-xl font-extrabold tabular-nums text-charcoal">{value}</span>
      <span className={cn('mt-0.5 truncate text-xs', warn ? 'font-semibold text-danger' : 'text-muted')}>{caption}</span>
      {pct != null && <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-oat" aria-hidden="true"><span className="block h-full rounded-full" style={{ width: `${pct}%`, background: color }} /></span>}
    </button>
  );
}

const dayName = (key, today) => (key === today ? 'Today' : daysUntil(key) === 1 ? 'Tomorrow'
  : new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }));

export default function LifeOverview({ rail = false }) {
  const { user, goals, activeGoals, dayPlans, events, money, content, now, setView, openDay } = useApp();
  const [form, setForm] = useState(null);   // { type: 'event' } | { type: 'money', kind }
  const today = localDate(now);

  // Today: the day's plans (habits included), done and left
  const load = dayLoad(dayPlans, user, today);
  const all = plansOn(dayPlans, today);
  const doneToday = all.filter((x) => x.done).length;

  // Goals: active ones (not projects), and the nearest deadline
  const mine = activeGoals.filter((g) => g.kind !== 'project');
  const next = mine.filter((g) => g.due_date).sort((a, b) => daysUntil(a.due_date) - daysUntil(b.due_date))[0];

  // Habits due today
  const habits = habitsOf(dayPlans).filter((h) => h.date <= today && (!h.until || h.until >= today) && dueOn(h, today)
    && (!h.perWeek || doneOn(h, today) || doneInWeek(h, now) < h.perWeek));
  const habitsDone = habits.filter((h) => doneOn(h, today)).length;

  // Events in the next 7 days (each once, on its first day)
  const soon = [];
  for (let n = 0; n < 7; n++) {
    const key = localDate(addDays(now, n));
    for (const o of eventsOn(events, key)) if (o.first || n === 0) soon.push({ key, o });
  }

  // Projects: tasks due by the end of the week
  const tasks = myTasks(goals, today);
  const due = tasks.late.length + tasks.today.length + tasks.week.length;
  const projects = projectsOf(goals).filter((p) => p.status === 'ACTIVE').length;

  // Money, following "Hide amounts"
  let hidden = false;
  try { hidden = localStorage.getItem('auragoal.money.hidden') === '1'; } catch { /* fine */ }
  const m = (n) => (hidden ? '•••••' : formatMoney(n, money.currency, { whole: n >= 1000 }));
  const hasMoney = money.ready && money.accounts.length > 0;
  const total = hasMoney ? totalBalance(money.accounts, accountBalances(money.accounts, money.tx)) : 0;
  const tithe = hasMoney && money.tithe?.percent ? titheSummary(money.tx, money.tithe, today, today).owed : 0;

  const posts = content ? upcoming(content, today) : null;
  const goTithe = () => { try { localStorage.setItem('auragoal.money.tab', tithe > 0 ? 'tithe' : 'overview'); } catch { /* fine */ } setView('money'); };
  const toGoals = () => document.getElementById('listHeading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const quick = 'inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-oat bg-soft px-3 text-xs font-bold text-charcoal hover:border-rust';

  return (
    <section aria-labelledby="lifeH">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="lifeH" className="text-sm font-extrabold text-charcoal">Your life at a glance</h2>
        <div className={rail ? 'grid w-full grid-cols-2 gap-1.5' : 'flex flex-wrap gap-1.5'}>
          <button type="button" onClick={() => openDay(today)} className={quick}><ListPlus className="h-4 w-4 text-rust-dark" aria-hidden="true" />Plan</button>
          <button type="button" onClick={() => setForm({ type: 'event' })} className={quick}><CalendarPlus className="h-4 w-4 text-rust-dark" aria-hidden="true" />Event</button>
          {hasMoney && (
            <>
              <button type="button" onClick={() => setForm({ type: 'money', kind: 'INCOME' })} className={quick}><ArrowDownLeft className="h-4 w-4 text-success" aria-hidden="true" />Money in</button>
              <button type="button" onClick={() => setForm({ type: 'money', kind: 'EXPENSE' })} className={quick}><ArrowUpRight className="h-4 w-4 text-rust-dark" aria-hidden="true" />Money out</button>
            </>
          )}
        </div>
      </div>

      <div className={cn('mt-3 grid grid-cols-2 gap-3', !rail && 'md:grid-cols-4')}>
        <Tile Icon={ClipboardCheck} color="#2563EB" pct={all.length ? Math.round((100 * doneToday) / all.length) : null} label="Today" onClick={() => openDay(today)}
          value={all.length ? `${doneToday} of ${all.length} done` : 'Free day'}
          caption={load.tasks.length ? `${load.tasks.length} left${load.planned ? ` · ${fmtMinutes(load.planned)}` : ''}` : all.length ? 'All done. Well done!' : 'Tap to plan your day'} />
        <Tile Icon={Target} color="#C2410C" pct={mine.length ? taskTotals(mine).pct : null}
          label="Goals" onClick={toGoals}
          value={`${mine.length} active`}
          caption={next ? `Next: ${next.title}` : mine.length ? 'No deadlines set' : 'Set your first goal'} />
        <Tile Icon={Flame} color="#15803D" pct={habits.length ? Math.round((100 * habitsDone) / habits.length) : null} label="Habits" onClick={() => setView('habits')}
          value={habits.length ? `${habitsDone} of ${habits.length}` : '—'}
          caption={!habits.length ? (habitsOf(dayPlans).length ? 'None due today' : 'Start a habit') : habitsDone === habits.length ? 'All done today' : `${habits.length - habitsDone} to go today`} />
        <Tile Icon={CalendarDays} color="#7E22CE" label="Next 7 days" onClick={() => setView('calendar')}
          value={`${soon.length} event${soon.length === 1 ? '' : 's'}`}
          caption={soon.length ? `${dayName(soon[0].key, today)} · ${soon[0].o.ev.title}` : 'Nothing on the calendar'} />
        <Tile Icon={FolderKanban} color="#4338CA" label="Projects" onClick={() => setView('projects')}
          value={`${due} task${due === 1 ? '' : 's'} due`} warn={tasks.late.length > 0}
          caption={tasks.late.length ? `${tasks.late.length} late` : projects ? `This week · ${projects} active project${projects === 1 ? '' : 's'}` : 'No projects yet'} />
        <Tile Icon={Wallet} color="#B45309" label="Money" onClick={goTithe}
          value={hasMoney ? m(total) : 'Set up'}
          caption={!hasMoney ? 'Track money in and out' : tithe > 0 ? `Tithe to pay: ${m(tithe)}` : 'In all your accounts'} />
        {posts && (
          <Tile Icon={Clapperboard} color="#BE185D" label="Content" onClick={() => setView('content')}
            value={`${posts.late.length + posts.soon.length} to post`} warn={posts.late.length > 0}
            caption={posts.late.length ? `${posts.late.length} late` : `${content.filter((c) => c.stage === 'IDEA').length} ideas waiting`} />
        )}
        <Tile Icon={Trophy} color="#DC2626" label="Streak" onClick={() => setView('history')}
          value={`${user.streak_count ?? 0} day${user.streak_count === 1 ? '' : 's'}`}
          caption={`Best ${user.best_streak ?? 0} · see your progress`} />
      </div>

      {form?.type === 'event' && <EventForm at={{ date: today }} onClose={() => setForm(null)} />}
      {form?.type === 'money' && <EntryForm start={{ kind: form.kind }} onClose={() => setForm(null)} />}
    </section>
  );
}
