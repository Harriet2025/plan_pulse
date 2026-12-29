import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BarChart3, Compass, BellRing, CalendarClock, Check, ClipboardCheck, Flame, Gauge, Handshake, LifeBuoy, Moon, Plus, Quote, Search, Snowflake, Star, Target, Award, CalendarCheck, Medal, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { HORIZONS, QUOTES, TEMPLATES, catIcon } from '../lib/constants';
import { addDays, callName, cn, dayLoad, daysUntil, fmtMinutes, fmtSpan, greeting, isRestDate, isoWeekday, localDate, nextHeavyDay, periodEnd, periodKey, periodStart, plansOn, shiftPeriod, shortDay, taskTotals } from '../lib/utils';
import { Bar, Emoji, InfoTip, Ring, cardShadow, glassShadow, heroStyle, StreakFlame } from './ui';
import { POINTS } from '../lib/rewards';
import { WIND_TITLE, windDownDone, windKey } from '../lib/winddown';
import GoalCard from './GoalCard';
import NotifList from './NotifList';
import { InstallNudge } from './AppStatus';
import { FocusCard, WeekNudge } from './WeeklyPlan';
import PagesCard from './pages/PagesCard';
import HabitsCard from './habits/HabitsCard';
import UpcomingCard from './calendar/UpcomingCard';
import LifeOverview from './LifeOverview';
import { ActivityChart, GoalsProgress, RailTabs, WeekCompare } from './dashboard/DashParts';
import { AreaProgress, DeadlinesNotes, DoneChart, EffortDonut, HabitsChart, PROGRESS_HELP, PeriodTabs, WeekSchedule } from './dashboard/Charts';
import Cover from './dashboard/Cover';
import MyDashboards from './dashboard/MyDashboards';

const REVIEWED_KEY = 'auragoal.reviewed';
const getReviewed = () => { try { return new Set(JSON.parse(localStorage.getItem(REVIEWED_KEY) || '[]')); } catch { return new Set(); } };
const addReviewed = (id) => { try { localStorage.setItem(REVIEWED_KEY, JSON.stringify([...getReviewed(), id].slice(-60))); } catch { /* ignore */ } };

/**
 * The period worth reviewing right now, if any: the year, month or week that ends today, or the one that ended in
 * the last two days (bigger periods first). Ones already opened or dismissed are skipped.
 */
function reviewDue(today, seen) {
  const words = { YEARLY: 'year', MONTHLY: 'month', WEEKLY: 'week' };
  for (const h of ['YEARLY', 'MONTHLY', 'WEEKLY']) {
    const endsToday = localDate(periodEnd(h, today)) === localDate(today);
    const prev = shiftPeriod(h, today, -1);
    const justEnded = [1, 2].some((n) => localDate(periodEnd(h, prev)) === localDate(addDays(today, -n)));
    const target = endsToday ? today : justEnded ? prev : null;
    if (!target) continue;
    const id = `${h}:${periodKey(h, target)}`;
    if (seen.has(id)) continue;
    return { id, horizon: h, key: localDate(target), text: endsToday ? `Your ${words[h]} ends today. Take a minute to review it.` : `Last ${words[h]} is over. How did it go?` };
  }
  return null;
}

/** From 6 pm: a gentle invitation to wind the day down, until it is done (or put off for tonight). */
const SKIP_KEY = 'auragoal.windSkip';
function EveningNudge() {
  const { now, dayPlans, goals, journal, openWindDown } = useApp();
  const today = localDate(now);
  const [skipped, setSkipped] = useState(() => { try { return localStorage.getItem(SKIP_KEY) === today; } catch { return false; } });
  const done = windDownDone(windKey('DAILY', now)) || journal.some((e) => e.kind === 'NOTE' && e.title === WIND_TITLE && e.date === today);
  if (now.getHours() < 18 || done || skipped || (!goals.length && !dayPlans.length)) return null;
  const left = plansOn(dayPlans, today).filter((x) => !x.done).length;
  const skip = () => { try { localStorage.setItem(SKIP_KEY, today); } catch { /* ignore */ } setSkipped(true); };
  return (
    <motion.section initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-3 rounded-3xl border border-oat bg-soft p-4" style={cardShadow} aria-label="Wind down">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-deep text-white"><Moon className="h-5 w-5" aria-hidden="true" /></span>
      <p className="min-w-0 flex-1 basis-[calc(100%-3.25rem)] text-sm font-semibold text-charcoal sm:basis-0">Wind down your day <span className="font-normal text-muted">· 2 minutes. {left ? `${left} plan${left === 1 ? '' : 's'} still open: finish, move or let go.` : 'Reflect and set up tomorrow.'}</span></p>
      <button type="button" onClick={() => openWindDown('DAILY', today)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong sm:flex-none">Start<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
      <button type="button" onClick={skip} className="rounded-xl px-3 py-2 text-xs font-bold text-muted hover:bg-oat/60 hover:text-charcoal">Not tonight</button>
    </motion.section>
  );
}

function ReviewNudge() {
  const { goals, dayPlans, now, setPlannerAt, setView, openWindDown } = useApp();
  const [seen, setSeen] = useState(getReviewed);
  const due = reviewDue(now, seen);
  if (!due || (!goals.length && !dayPlans.length)) return null;
  const done = () => { addReviewed(due.id); setSeen(getReviewed()); };
  return (
    <motion.section initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-3 rounded-3xl border border-blush/60 bg-blush/15 p-4" aria-label="Review">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-blush-dark text-on-status"><ClipboardCheck className="h-5 w-5" aria-hidden="true" /></span>
      <p className="min-w-0 flex-1 basis-[calc(100%-3.25rem)] text-sm font-semibold text-charcoal sm:basis-0">{due.text} <span className="font-normal text-muted">Look back, decide what carries over, and set up the next one.</span></p>
      <button type="button" onClick={() => { done(); openWindDown(due.horizon, due.key); }}
        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong sm:flex-none">Wind down<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
      <button type="button" onClick={() => { done(); setPlannerAt({ horizon: due.horizon, key: due.key, review: true }); setView('planner'); }} className="rounded-xl px-3 py-2 text-xs font-bold text-charcoal hover:bg-oat/60">Full review</button>
      <button type="button" onClick={done} className="rounded-xl px-3 py-2 text-xs font-bold text-muted hover:bg-oat/60 hover:text-charcoal">Not now</button>
    </motion.section>
  );
}

const REWARDS_HELP = `Points: +${POINTS.plan} per plan, +${POINTS.step} per goal step, +${POINTS.perfectDay} for a perfect day (every plan of the day done), +${POINTS.goal} per finished goal. 5 perfect days in a week earns Bronze, 6 Silver, 7 Gold.`;

/** One stat on the welcome card: an icon, a number and a short caption. */
function HeroStat({ emoji, value, caption, children, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag {...(onClick ? { type: 'button', onClick } : {})} className={cn('flex min-w-0 items-center gap-3 text-left text-white', onClick && 'rounded-xl transition-opacity hover:opacity-85')}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15"><Emoji {...emoji} className={emoji.char || emoji.name === 'medal' ? 'h-8 w-8' : 'h-5 w-5'} /></span>
      <span className="min-w-0">
        <span className="block text-lg font-extrabold leading-tight tabular-nums">{value}</span>
        <span className="block text-xs font-semibold leading-snug text-white/85">{caption}</span>
        {children}
      </span>
    </Tag>
  );
}

/** Today, your level and this week's perfect days, in one row on the welcome card. */
function HeroRewards() {
  const { rewards: r, setView } = useApp();
  const t = r.today, w = r.week;
  return (
    <>
    {/* Phones: one short row */}
    <div className="mt-4 flex items-center gap-1 border-t border-white/20 pt-3 sm:hidden">
      <dl className="grid min-w-0 flex-1 grid-cols-3 gap-2 text-white">
        <div className="min-w-0"><dt className="truncate text-[11px] text-white/80">Today</dt><dd className="truncate text-sm font-extrabold tabular-nums">{t.perfect ? 'Perfect' : t.total ? `${t.done} / ${t.total}` : '—'}</dd></div>
        <div className="min-w-0"><dt className="truncate text-[11px] text-white/80">Level {r.level.n}</dt><dd><button type="button" onClick={() => setView('history')} className="max-w-full truncate text-left text-sm font-extrabold hover:underline">{r.level.name}</button></dd></div>
        <div className="min-w-0"><dt className="truncate text-[11px] text-white/80">This week</dt><dd className="truncate text-sm font-extrabold">{w.medal ? w.medal.name : `${w.perfect} perfect`}</dd></div>
      </dl>
      <InfoTip text={REWARDS_HELP} label="How points and medals work" align="right" className="[&>button]:text-white [&>button:hover]:bg-white/20" />
    </div>
    <div className="relative mt-5 hidden grid-cols-1 gap-4 border-t border-white/20 pt-4 pr-8 sm:grid sm:grid-cols-3 sm:gap-6">
      <span className="absolute right-0 top-4"><InfoTip text={REWARDS_HELP} label="How points and medals work" align="right" className="[&>button]:text-white [&>button:hover]:bg-white/20" /></span>
      <HeroStat emoji={t.perfect ? { name: 'star' } : { name: 'check' }} value={t.perfect ? 'Perfect day' : t.total ? `${t.done} / ${t.total}` : '—'}
        caption={t.perfect ? 'Every plan for today is done' : t.total ? "Today's plans done" : 'Nothing planned today'} />
      <HeroStat emoji={{ name: 'trophy' }} value={`Level ${r.level.n} · ${r.level.name}`} caption={`${r.points.toLocaleString()} points${r.level.next ? ` · ${r.level.toNext} to ${r.level.next.name}` : ''}`} onClick={() => setView('history')}>
        <span className="mt-1.5 block h-1 w-full max-w-[9rem] overflow-hidden rounded-full bg-white/25" role="progressbar" aria-label="Progress to the next level" aria-valuenow={r.level.pct} aria-valuemin={0} aria-valuemax={100}>
          <span className="block h-full rounded-full bg-white" style={{ width: `${r.level.pct}%` }} />
        </span>
      </HeroStat>
      <HeroStat emoji={w.medal ? { char: w.medal.emoji } : { name: 'medal' }} value={w.medal ? w.medal.name : `${w.perfect} perfect day${w.perfect === 1 ? '' : 's'}`}
        caption={w.next ? `This week · ${w.next.days - w.perfect} more for ${w.next.name.replace(' week', '')}` : 'This week · top medal!'} />
    </div>
    </>
  );
}

function Hero() {
  const { user, goals, activeGoals, setView, openGoalModal, openNext, rewards, dayPlans, horizonFilter, setHorizonFilter, now, sharedGoals } = useApp();
  // The ring: this week / month / year so far (follows the period chosen under Your goals). It counts the steps of
  // that period's goals and the day plans from the start of the period up to today.
  const period = HORIZONS.find((h) => h.id === horizonFilter) ?? HORIZONS[0];
  // Projects have their own card and progress, so the ring and the sentence are about goals only
  // Goals finished during this period still count (their steps are done), or finishing a goal would lower the ring
  const since = periodStart(period.id, now);
  const finishedNow = (g) => g.status === 'COMPLETED' && g.completed_at && new Date(g.completed_at) >= since;
  const own = goals.filter((g) => g.timeframe === period.id && g.kind !== 'project' && (activeGoals.includes(g) || finishedNow(g)));
  const sharedNow = sharedGoals.filter((g) => g.timeframe === period.id);
  const ownSteps = taskTotals(own);
  // Steps of this period's goals: yours, and your part of the ones shared with a partner
  const steps = { done: ownSteps.done + sharedNow.reduce((n, g) => n + g.mine.done, 0), total: ownSteps.total + sharedNow.reduce((n, g) => n + g.mine.total, 0) };
  // Each period stands on its own: only that period's goals count (never another period's goals, never day plans)
  const doneAll = steps.done, totalAll = steps.total;
  const overall = totalAll ? Math.round((100 * doneAll) / totalAll) : 0;
  const word0 = { WEEKLY: "weekly", MONTHLY: "monthly", YEARLY: "yearly" }[period.id];
  const countText = totalAll ? `${doneAll} of ${totalAll} done` : `No ${word0} goals yet`;
  const ringHelp = totalAll
    ? `${period.this}: ${doneAll} of ${totalAll} steps done in your ${word0} goals (shared ones too). Only ${word0} goals count here.`
    : `No ${word0} goals yet, so nothing to count. Only ${word0} goals count here.`;
  const first = callName(user);   // their nickname, if they set one
  const dated = own.filter((g) => g.due_date && g.status !== 'COMPLETED').sort((a, b) => daysUntil(a.due_date) - daysUntil(b.due_date));
  const n = own.length + sharedNow.length;
  const word = period.label.toLowerCase();
  const sub = !activeGoals.length && !sharedGoals.length ? 'Set a goal for this week, month or year, and list the plans that will get you there.'
    : `${n ? `${n} goal${n === 1 ? '' : 's'} this ${word}${sharedNow.length ? ` (${sharedNow.length} shared)` : ''}.` : `No goals for this ${word} yet.`}${dated.length ? ` Next deadline: ${dated[0].title}.` : ''}`;

  return (
    // The welcome, on the user's own cover (a photo or a preset). The cover keeps a dark veil, so the white text reads.
    <Cover board="home" fallback="daylo" color="rgb(var(--rust))" label="Welcome" className="p-5 pt-11 md:p-7">
      <div className="relative flex flex-wrap items-center justify-between gap-6 md:flex-nowrap">
        <div className="min-w-0 max-w-xl">
          <p className="hidden text-xs font-bold uppercase tracking-[0.2em] text-white md:block">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h2 className="pr-24 text-2xl font-extrabold leading-tight tracking-tight text-white md:mt-2 md:pr-0 md:text-4xl">{greeting()}, {first}</h2>
          <p className="mt-2 pr-24 text-sm leading-relaxed text-white md:pr-0 md:text-base">{sub}</p>
          <div className="mt-4 flex gap-2 md:flex-wrap md:gap-3">
            <button type="button" onClick={openNext} className="inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-soft px-3 py-2.5 text-sm font-extrabold text-rust-dark hover:bg-panel md:flex-none md:px-5"><Compass className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate"><span className="md:hidden">What now?</span><span className="hidden md:inline">What should I do now?</span></span></button>
            <button type="button" onClick={() => openGoalModal()} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/15 px-3 py-2.5 md:px-5 text-sm font-bold text-white hover:bg-white/25"><Plus className="h-4 w-4" strokeWidth={3} aria-hidden="true" />New goal</button>
            <button type="button" onClick={() => setView('history')} aria-label="View progress" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/15 px-3 py-2.5 md:px-5 text-sm font-bold text-white hover:bg-white/25"><BarChart3 className="h-4 w-4" aria-hidden="true" /><span className="hidden md:inline">View progress</span></button>
          </div>
          {/* Phones: which period the ring shows, and the switch to change it */}
          <div className="mt-4 flex items-center justify-between gap-2 md:hidden">
            <div className="flex flex-1 rounded-xl bg-white/15 p-0.5" role="group" aria-label="Progress for">
              {HORIZONS.map((h) => (
                <button key={h.id} type="button" aria-pressed={h.id === period.id} onClick={() => setHorizonFilter(h.id)}
                  className={cn('flex-1 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors', h.id === period.id ? 'bg-white text-rust-dark' : 'text-white hover:bg-white/20')}>{h.label}</button>
              ))}
            </div>
            <span className="shrink-0 text-xs font-semibold tabular-nums text-white">{countText}</span>
            <InfoTip text={ringHelp} label="What this percentage counts" align="right" className="[&>button]:text-white [&>button:hover]:bg-white/20" />
          </div>
        </div>
        <div className="absolute right-0 top-0 md:relative md:flex md:flex-col md:items-center md:gap-3">
          <div className="relative h-20 w-20 md:h-36 md:w-36" role="img" aria-label={ringHelp}>
            <Ring pct={overall} track="rgba(255,255,255,.25)" stroke="#fff" />
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="text-lg font-extrabold tabular-nums text-white md:text-4xl">{overall}%</div>
                <div className="text-[10px] font-bold uppercase tracking-normal text-white md:text-[11px] md:tracking-[0.14em]">{period.this}</div>
                <div className="hidden text-[11px] font-semibold tabular-nums text-white/85 md:block">{countText}</div>
              </div>
            </div>
          </div>
          <div className="hidden items-center gap-1 md:flex">
            <div className="flex rounded-xl bg-white/15 p-0.5" role="group" aria-label="Progress for">
              {HORIZONS.map((h) => (
                <button key={h.id} type="button" aria-pressed={h.id === period.id} onClick={() => setHorizonFilter(h.id)}
                  className={cn('rounded-lg px-2.5 py-1 text-xs font-bold transition-colors', h.id === period.id ? 'bg-white text-rust-dark' : 'text-white hover:bg-white/20')}>{h.label}</button>
              ))}
            </div>
            <InfoTip text={ringHelp} label="What this percentage counts" align="right" className="[&>button]:text-white [&>button:hover]:bg-white/20" />
          </div>
        </div>
      </div>
      <div className="relative"><HeroRewards /></div>
    </Cover>
  );
}


// A gentle nudge toward the Catch up page. Only shows when something has slipped.
function CatchUpBanner() {
  const { slipped, setView } = useApp();
  if (!slipped.length) return null;
  const n = slipped.length;
  const quoted = slipped.slice(0, 2).map((s) => `“${s.title.length > 28 ? `${s.title.slice(0, 27)}…` : s.title}”`);
  const names = n > 2 ? `${quoted.join(', ')} and ${n - 2} more` : quoted.join(' and ');
  return (
    <motion.section
      initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} aria-label="Things that slipped"
      className="flex flex-wrap items-center gap-4 rounded-3xl border border-blush/60 bg-blush/15 p-4 md:p-5"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blush-dark text-on-status"><LifeBuoy className="h-5 w-5" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-extrabold text-charcoal">{n === 1 ? 'One thing slipped past its date' : `${n} things slipped past their date`}</p>
        <p className="mt-0.5 text-sm text-muted">{names}. That happens. Sort {n === 1 ? 'it' : 'them'} out in a minute: finish, move or let go.</p>
      </div>
      <button type="button" onClick={() => setView('catchup')} className="inline-flex items-center gap-2 rounded-xl bg-rust px-5 py-2.5 text-sm font-extrabold text-white hover:bg-rust-strong">
        Catch up<ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </motion.section>
  );
}

const LOAD_UI = {
  ok:   { label: 'Comfortable', bar: 'bg-success', pill: 'bg-success/10 text-success' },
  tight: { label: 'Full day', bar: 'bg-warning', pill: 'bg-warning/10 text-warning' },
  over: { label: 'Overloaded', bar: 'bg-danger', pill: 'bg-danger/10 text-danger' },
  rest: { label: 'Rest day', bar: 'bg-blush-dark', pill: 'bg-blush/30 text-charcoal' },
};

// Today's own plans to tick off, how full the day is against the time the user really has, and a fix when it is too much
function LoadCard() {
  const { dayPlans, user, openLighten, openCalendarDay, openDay, toggleDayPlan } = useApp();
  const today = localDate();
  const load = dayLoad(dayPlans, user, today);
  const heavy = nextHeavyDay(dayPlans, user, 7);
  const ui = LOAD_UI[load.state];
  const [all, setAll] = useState(false);   // "+3 more" shows the rest
  const pct = load.capacity ? Math.min(100, Math.round((100 * load.planned) / load.capacity)) : load.planned ? 100 : 0;
  const message = load.tasks.length === 0 ? 'Nothing left for today.'
    : load.state === 'rest' ? 'Planned on a rest day.'
    : load.state === 'over' ? `About ${fmtMinutes(load.over)} too much.`
    : load.state === 'tight' ? 'A full day.'
    : load.planned === 0 ? 'Add times to see how full today is.'
    : `${fmtMinutes(load.free)} free.`;

  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="loadH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="loadH" className="text-sm font-extrabold text-charcoal">Today</h2>
        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold', ui.pill)}><Gauge className="h-3.5 w-3.5" aria-hidden="true" />{ui.label}</span>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <motion.span key={load.planned} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="text-3xl font-extrabold tabular-nums text-charcoal">{fmtMinutes(load.planned)}</motion.span>
        <span className="text-sm font-semibold text-muted">to go{load.capacity > 0 && ` of ${fmtMinutes(load.capacity)}`}</span>
      </div>
      <Bar pct={pct} height="h-2.5" className="mt-2.5" fill={ui.bar} label="Time planned today" />
      {load.tasks.length > 0 && (
        <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-1" aria-label="Today's plans">
          {(all ? load.tasks : load.tasks.slice(0, 5)).map((x) => (
            <li key={x.plan.id}>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-oat/50">
                <input type="checkbox" className="h-4 w-4 accent-rust" checked={false} onChange={() => toggleDayPlan(x.plan.id, today, true)} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-charcoal">{x.plan.title}</span>
                {x.start && <span className="shrink-0 text-[11px] font-bold tabular-nums text-muted">{fmtSpan(x.start, x.minutes)}</span>}
              </label>
            </li>
          ))}
          {load.tasks.length > 5 && (
            <li><button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="rounded-md px-1.5 py-0.5 text-xs font-bold text-rust-dark hover:bg-rust/10">{all ? 'Show less' : `+${load.tasks.length - 5} more`}</button></li>
          )}
        </ul>
      )}
      <p className="mt-3 text-sm leading-snug text-muted" aria-live="polite">{message}</p>
      <button type="button" onClick={() => openDay(today)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-rust-dark hover:underline">
        Plan today hour by hour<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {load.state === 'over' && (
        <button type="button" onClick={() => openLighten(today)} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rust px-4 py-2.5 text-sm font-extrabold text-white hover:bg-rust-strong">
          Lighten today<ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {heavy && (
        <button type="button" onClick={() => openCalendarDay(heavy.key)} className="mt-3 flex w-full items-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-left text-xs font-semibold text-charcoal hover:bg-warning/15">
          <CalendarClock className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span className="min-w-0 flex-1">{shortDay(new Date(`${heavy.key}T00:00:00`))} is full: {fmtMinutes(heavy.planned)} of {fmtMinutes(heavy.capacity)}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
        </button>
      )}
    </section>
  );
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function WeekStrip() {
  const { user, setView } = useApp();
  const restDays = user.rest_days ?? [];
  const streak = user.streak_count;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayKey = localDate(today);
  const monday = new Date(today); monday.setDate(today.getDate() - (isoWeekday(today) - 1));

  // We only know how long the streak is and when it was last extended, so work out which days it covers.
  // Rest days inside it are skipped (they do not count), and days a freeze is covering are marked.
  const covered = new Set(), frozen = new Set();
  if (streak > 0 && user.last_active) {
    const d = new Date(`${user.last_active}T00:00:00`);
    for (let left = streak, guard = 0; left > 0 && guard < 400; guard++, d.setDate(d.getDate() - 1)) {
      if (isRestDate(d, restDays) && localDate(d) !== user.last_active) continue;
      covered.add(localDate(d)); left--;
    }
    if (user.streak_protected) {
      const f = new Date(`${user.last_active}T00:00:00`);
      f.setDate(f.getDate() + 1);
      while (f < today) {                       // every missed work day since the last task a freeze is standing in for
        if (!isRestDate(f, restDays)) frozen.add(localDate(f));
        f.setDate(f.getDate() + 1);
      }
    }
  }

  const resting = user.rest_today && !user.streak_active_today;
  const [tone, message] = user.streak_active_today ? ['ok', `Done for today. Your ${streak}-day streak is safe.`]
    : resting ? ['rest', streak > 0 ? 'Today is a rest day. Your streak is safe, and finishing a plan still counts.' : 'Today is a rest day. Take it easy, or finish a plan to start a streak.']
    : user.streak_protected ? ['freeze', `A streak freeze is covering you. Finish a plan today to keep your ${streak}-day streak.`]
    : streak > 0 ? ['todo', `Finish one plan today to keep your ${streak}-day streak going.`]
    : user.best_streak > 0 ? ['fresh', `Start a new streak today. Your best is ${user.best_streak} days.`]
    : ['fresh', 'Finish a plan to start your streak.'];
  const toneClass = { ok: 'bg-success/10 text-success', rest: 'bg-blush/25 text-charcoal', freeze: 'bg-blush/25 text-charcoal', todo: 'bg-rust/10 text-rust-dark', fresh: 'bg-oat/60 text-charcoal' }[tone];
  const ToneIcon = { ok: Check, rest: Moon, freeze: Snowflake, todo: Flame, fresh: Flame }[tone];

  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="weekH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="weekH" className="text-sm font-extrabold text-charcoal">This week</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 text-xs font-bold text-charcoal"><StreakFlame lit={streak > 0} burning={false} className="h-4 w-4" />{streak} day streak</span>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
        {DAY_LETTERS.map((letter, i) => {
          const day = new Date(monday); day.setDate(monday.getDate() + i);
          const key = localDate(day);
          const state = covered.has(key) ? 'done' : frozen.has(key) ? 'frozen' : isRestDate(day, restDays) ? 'rest' : 'none';
          const label = { done: 'streak day', frozen: 'covered by a freeze', rest: 'rest day', none: '' }[state];
          return (
            <div key={key} className="grid justify-items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase text-muted">{letter}</span>
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.04, type: 'spring', stiffness: 300, damping: 18 }}
                title={`${shortDay(day)}${label ? ` · ${label}` : ''}`}
                className={cn(
                  'grid h-8 w-8 place-items-center rounded-full text-xs font-bold',
                  state === 'done' && 'bg-rust text-white', state === 'frozen' && 'bg-blush text-charcoal', state === 'rest' && 'bg-blush/30 text-blush-dark', state === 'none' && 'bg-oat text-muted',
                  key === todayKey && 'ring-2 ring-rust ring-offset-2 ring-offset-soft',
                )}
              >
                {state === 'done' && <Check className="h-4 w-4" strokeWidth={3.2} aria-hidden="true" />}
                {state === 'frozen' && <Snowflake className="h-4 w-4" aria-hidden="true" />}
                {state === 'rest' && <Moon className="h-4 w-4" aria-hidden="true" />}
                <span className="sr-only">{label}</span>
              </motion.span>
            </div>
          );
        })}
      </div>

      <p className={cn('mt-4 flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-semibold leading-snug', toneClass)} aria-live="polite">
        <ToneIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{message}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
        <span className="inline-flex items-center gap-3">
          <span className="inline-flex items-center gap-1" title="Each freeze covers one missed day"><Snowflake className="h-3.5 w-3.5" aria-hidden="true" />{user.streak_freezes} freeze{user.streak_freezes === 1 ? '' : 's'}</span>
          <span className="inline-flex items-center gap-1" title="Your longest streak"><Trophy className="h-3.5 w-3.5" aria-hidden="true" />Best {user.best_streak}</span>
        </span>
        <button type="button" onClick={() => setView('settings')} className="font-bold text-rust-dark hover:underline">Rest days</button>
      </div>
    </section>
  );
}

// Types out one quote at a time, then fades to the next
function QuoteCard() {
  const { openGoalModal } = useApp();
  const reduce = useReducedMotion();
  const [qi, setQi] = useState(() => Math.floor(Math.random() * QUOTES.length));
  const [shown, setShown] = useState(0);
  const [fading, setFading] = useState(false);
  const [text, author] = QUOTES[qi];
  const typing = shown < text.length;

  useEffect(() => {
    let t;
    const next = () => { setFading(true); t = setTimeout(() => { setFading(false); setQi((q) => (q + 1) % QUOTES.length); }, 600); };
    if (reduce) { setShown(text.length); t = setTimeout(next, 9000); return () => clearTimeout(t); }
    let i = 0;
    setShown(0);
    const tick = () => { setShown(++i); t = setTimeout(i < text.length ? tick : next, i < text.length ? 28 : 6500); };
    t = setTimeout(tick, 28);
    return () => clearTimeout(t);
  }, [qi, text, reduce]);

  return (
    <section className="relative overflow-hidden rounded-3xl bg-deep p-5 text-white" aria-live="polite" style={cardShadow}>
      <div className="relative flex items-start gap-3">
        <Quote className="mt-0.5 h-5 w-5 shrink-0 text-blush" aria-hidden="true" />
        <div className="min-h-[5.5rem] min-w-0">
          <p className={cn('text-base font-semibold leading-relaxed text-white transition-opacity duration-500', typing && 'caret', fading && 'opacity-0')}>{text.slice(0, shown)}</p>
          <p className={cn('mt-2 text-xs font-semibold text-white/90 transition-opacity duration-500', typing || fading ? 'opacity-0' : 'opacity-100')}>— {author}</p>
        </div>
      </div>
      <button type="button" onClick={() => openGoalModal()} className="relative mt-3 rounded-lg bg-rust px-4 py-2 text-xs font-extrabold text-white hover:bg-rust-strong">Set a new goal</button>
    </section>
  );
}

/** Goals shared with a partner, for the period on show. Opens that partner's Together tab. */
function SharedGoals({ goals }) {
  const { openGoalPage } = useApp();
  return (
    <section className="mt-6" aria-labelledby="sharedH">
      <h3 id="sharedH" className="flex items-center gap-2 text-sm font-extrabold text-charcoal"><Handshake className="h-4 w-4 text-rust-dark" aria-hidden="true" />Shared with partners</h3>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 min-[1180px]:grid-cols-3 xl:grid-cols-2 min-[1850px]:grid-cols-3">
        {goals.map((g) => {
          const pct = g.mine.total ? Math.round((100 * g.mine.done) / g.mine.total) : 0;
          return (
            <button key={`${g.partnershipId}-${g.id}`} type="button" onClick={() => openGoalPage('team', g.id, g.partnershipId)}
              className="rounded-2xl border border-oat bg-soft p-4 text-left transition-colors hover:border-rust" style={cardShadow}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rust/10 text-xl" aria-hidden="true">{g.emoji || '🤝'}</span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-extrabold leading-snug text-charcoal">{g.title}</p>
                  <p className="text-xs font-semibold text-muted">With {g.partnerName.split(' ')[0]}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Bar pct={pct} height="h-1.5" className="flex-1" label={`${g.title}: your part`} />
                <span className="text-xs font-bold tabular-nums text-charcoal">{g.mine.done}/{g.mine.total} yours</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function GoalsPanel() {
  const { categories, activeCat, setActiveCat, horizonFilter, setHorizonFilter, visibleGoals, activeGoals, search, setSearch, prio, setPrio, user, openGoalModal, sharedGoals } = useApp();
  const cat = categories.find((c) => String(c.id) === String(activeCat));
  const filtered = !!search.trim() || prio !== 'all';
  const period = HORIZONS.find((h) => h.id === horizonFilter) ?? HORIZONS[0];
  const periodWord = period.label.toLowerCase();
  const firstTime = !filtered && !cat && activeGoals.length === 0 && sharedGoals.length === 0;
  const q = search.trim().toLowerCase();
  // Shared goals for this period (they have no category or priority, so those filters hide them)
  const shared = cat || prio !== 'all' ? [] : sharedGoals.filter((g) => g.timeframe === period.id && (!q || g.title.toLowerCase().includes(q)));
  const count = visibleGoals.filter((g) => g.sub_plans.length === 0 || g.status === 'ACTIVE').length + shared.length;
  const pills = [{ id: 'all', name: 'All', color: '#4A78D4' }, ...categories];

  const emptyTitle = firstTime ? `Welcome, ${callName(user)}! Let's set your first goal`
    : filtered ? 'No goals match your search' : cat ? `No ${cat.name} goals for this ${periodWord}` : `No goals for this ${periodWord} yet`;
  const emptyHint = firstTime ? 'Everything you add here is private to your account. Start from an idea or write your own.'
    : filtered ? 'Try a different search or priority.' : cat ? `Click New Goal to add one under ${cat.name}.` : 'Click New Goal to set your first goal.';

  return (
    <section className="min-w-0 rounded-xl border border-oat bg-soft p-4 max-md:order-1 md:p-6" style={glassShadow} aria-labelledby="listHeading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-rust-dark">Your goals</p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-charcoal" id="listHeading">{period.this}{cat ? ` · ${cat.name}` : ''}</h2>
        </div>
        <span className="rounded-full bg-soft px-3 py-1 text-xs font-bold tabular-nums text-rust-dark shadow-sm">{count} active</span>
      </div>
      <div className="mt-3 flex gap-2 md:max-w-xl">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <label htmlFor="searchPhone" className="sr-only">Search goals and tasks</label>
          <input id="searchPhone" type="search" className="field !pl-9" placeholder="Search goals" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="shrink-0">
          <label htmlFor="prioPhone" className="sr-only">Filter by priority</label>
          <select id="prioPhone" className="field !w-auto" value={prio} onChange={(e) => setPrio(e.target.value)}>
            <option value="all">Priority</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>
      </div>
      <div className="mt-3 grid w-full grid-cols-3 gap-1 rounded-2xl bg-oat/60 p-1 md:mt-4 md:inline-grid md:w-auto" role="group" aria-label="Show goals for">
        {HORIZONS.map((x) => {
          const on = horizonFilter === x.id;
          return (
            <button key={x.id} type="button" aria-pressed={on} onClick={() => setHorizonFilter(x.id)}
              className={cn('rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors duration-200', on ? 'bg-rust text-white shadow-sm' : 'text-charcoal hover:bg-soft/70 hover:text-rust-dark')}>
              {x.label}
            </button>
          );
        })}
      </div>
      <nav className="mt-3" aria-label="Filter goals by category">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          {pills.map((c) => {
            const on = String(c.id) === String(activeCat);
            return (
              <button key={c.id} type="button" aria-pressed={on} onClick={() => setActiveCat(c.id)}
                className={cn('flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors', !on && 'border-oat bg-soft text-charcoal hover:border-rust')}
                style={on ? { background: `${c.color}26`, borderColor: c.color, color: 'rgb(var(--charcoal))' } : undefined}>
                <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.name}
              </button>
            );
          })}
        </div>
      </nav>
      <div className="my-5 h-px bg-oat" />

      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 min-[1180px]:grid-cols-3 xl:grid-cols-2 min-[1850px]:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {visibleGoals.map((g) => <GoalCard key={g.id} goal={g} />)}
        </AnimatePresence>
      </div>

      {shared.length > 0 && <SharedGoals goals={shared} />}

      {visibleGoals.length === 0 && shared.length === 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-xl rounded-3xl border border-dashed border-blush/50 bg-soft p-10 text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-rust text-white"><Target className="h-7 w-7" aria-hidden="true" /></div>
          <p className="text-lg font-extrabold text-charcoal">{emptyTitle}</p>
          <p className="mt-1 text-sm text-muted">{emptyHint}</p>
          {firstTime && (
            <div className="mt-6 text-left">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Or start from an idea</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {TEMPLATES.map((t) => (
                  <button key={t.title} type="button" onClick={() => openGoalModal(t)} className="rounded-xl border border-oat bg-soft px-3 py-2.5 text-left hover:border-rust">
                    <span className="block text-sm font-bold text-charcoal">{t.title}</span>
                    <span className="block text-xs text-muted">{t.cat} &middot; {t.tasks.length} plans</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </section>
  );
}

// The layout (the 2026-12-29 redesign): the welcome on the user's cover; coloured tiles; progress for the day, week,
// month or year by area (bars, a donut, a stacked chart, habits); this week against last; money; the week's schedule;
// goals. The side column: My dashboards (one per area, each with its cover), deadlines and notes, a quote, reminders.
export default function Dashboard() {
  const [period, setPeriod] = useState('WEEKLY');
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
        <Hero />
        <WeekNudge />
        <EveningNudge />
        <ReviewNudge />
        <InstallNudge />
        <CatchUpBanner />
        <LifeOverview />
        <div className="xl:hidden"><MyDashboards /></div>
        <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:gap-6" aria-labelledby="progH">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="progH" className="text-lg font-extrabold text-charcoal">Your progress</h2>
            <span className="flex items-center gap-1"><PeriodTabs value={period} onChange={setPeriod} /><InfoTip text={PROGRESS_HELP} label="What progress counts" align="right" /></span>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 md:gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <AreaProgress period={period} />
            <EffortDonut period={period} />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 md:gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <DoneChart period={period} />
            <HabitsChart />
          </div>
        </section>
        <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 md:gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <ActivityChart />
          <WeekCompare />
        </div>
        <WeekSchedule />
        <GoalsProgress />
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-2 md:gap-6 2xl:grid-cols-3">
          <LoadCard />
          <UpcomingCard />
          <HabitsCard />
        </div>
        <GoalsPanel />
      </div>
      <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:gap-6" aria-label="At a glance">
        <div className="hidden xl:block"><MyDashboards /></div>
        <DeadlinesNotes />
        <QuoteCard />
        <RailTabs />
        <WeekStrip />
        <FocusCard />
        <PagesCard />
      </aside>
    </div>
  );
}
