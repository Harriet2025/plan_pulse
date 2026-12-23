import { useEffect, useState } from 'react';
import {
  ArrowRight, BellRing, CalendarRange, Check, CircleCheck, Flame, Handshake, Lock, MonitorSmartphone,
  MoonStar, NotebookPen, Play, RotateCcw, Sparkles, Tags, Target, Trophy, Undo2, Wand2,
} from 'lucide-react';
import { Link } from '../../lib/route';
import { APP_NAME } from '../../lib/brand';
import { TIERS, tierOf } from '../../lib/constants';
import { cn } from '../../lib/utils';
import { Bar, Medal, Ring, StreakFlame } from '../ui';
import PublicLayout from './PublicLayout';

// "/" for visitors: what the app is, what each part of it does (each shown as a small copy of the real screen, with
// sample data), and the way in (/start). Every claim here is something the app does today. No testimonials, user
// counts or prices beyond "free".

const wrap = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
const frameShadow = { boxShadow: '0 1px 2px rgba(16,24,40,.06), 0 12px 32px -12px rgba(16,24,40,.22)' };
const primaryBtn = 'inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover';

/* ---------------------------------------------------------------------------------------------------------------
   Small copies of the app's screens. Sample data only; none of it is saved.
   --------------------------------------------------------------------------------------------------------------- */

/** A window around a screen copy, with the screen's name in a slim title bar. */
function Frame({ title, children, className }) {
  return (
    <div className={cn('overflow-hidden rounded-xl border border-oat bg-soft text-left', className)} style={frameShadow}>
      <div className="flex items-center justify-between gap-3 border-b border-oat bg-panel px-4 py-2.5">
        <span className="truncate text-xs font-semibold text-charcoal">{title}</span>
        <span className="text-[11px] font-medium text-faint">Sample</span>
      </div>
      {children}
    </div>
  );
}

const TODAY = [
  ['07:00', 'Morning devotion', 'Church', true],
  ['09:00', 'Statistics lecture', 'School', true],
  ['13:00', 'Client report, first draft', 'Work', false],
  ['18:30', 'Choir rehearsal', 'Church', false],
];

/** The hero's picture: the dashboard's week ring, today's plans and the "What should I do now?" answer. */
function HeroMock() {
  return (
    <div className="relative lg:mb-28">
      <Frame title="Dashboard · Wednesday">
        <div className="grid gap-4 p-4 sm:grid-cols-[150px_1fr]">
          <div className="flex flex-row items-center gap-4 rounded-lg border border-oat bg-panel p-3 sm:flex-col sm:justify-center">
            <div className="relative h-20 w-20 shrink-0 sm:h-24 sm:w-24">
              <Ring pct={62} track="rgb(var(--oat))" stroke="rgb(var(--primary))" />
              <div className="absolute inset-0 grid place-items-center text-center">
                <span className="text-lg font-bold tabular-nums text-charcoal">62%</span>
              </div>
            </div>
            <div className="text-sm sm:text-center">
              <p className="font-semibold text-charcoal">This week</p>
              <p className="text-xs text-muted">10 of 16 done</p>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-faint">Today</p>
            <ul className="mt-2 divide-y divide-oat rounded-lg border border-oat">
              {TODAY.map(([time, text, cat, done]) => (
                <li key={text} className="flex items-center gap-3 px-3 py-2">
                  <span className={cn('grid h-4 w-4 shrink-0 place-items-center rounded border', done ? 'border-primary bg-primary text-white' : 'border-oat bg-soft')}>
                    {done && <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
                  </span>
                  <span className="w-10 shrink-0 text-xs tabular-nums text-muted">{time}</span>
                  <span className={cn('min-w-0 flex-1 truncate text-sm', done ? 'text-muted line-through' : 'text-charcoal')}>{text}</span>
                  <span className="hidden shrink-0 rounded border border-oat px-1.5 text-[11px] text-muted sm:inline">{cat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-oat px-4 py-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5"><StreakFlame burning={false} className="h-4 w-4" /><b className="font-semibold text-charcoal">12-day</b> streak</span>
          <span className="inline-flex items-center gap-1.5"><Trophy className="h-4 w-4 text-rust-dark" aria-hidden="true" /><b className="font-semibold text-charcoal">Level 6</b> · 2,140 points</span>
          <span className="inline-flex items-center gap-1.5"><Medal metal="silver" className="h-4 w-4" />Silver week</span>
        </div>
      </Frame>
      {/* The "do now" answer, overlapping the window on wide screens */}
      <div className="mt-4 rounded-xl border border-oat bg-soft p-4 lg:absolute lg:-bottom-32 lg:-left-10 lg:mt-0 lg:w-72" style={frameShadow}>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-rust-dark"><Wand2 className="h-3.5 w-3.5" aria-hidden="true" />What should I do now?</p>
        <p className="mt-1.5 text-sm font-semibold text-charcoal">Client report, first draft</p>
        <p className="text-xs text-muted">Due today · high priority · about 45 min</p>
        <span className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-white"><Play className="h-3.5 w-3.5" aria-hidden="true" />Start focus timer</span>
      </div>
    </div>
  );
}

const SAMPLE_TASKS = [
  ['Review lecture notes, weeks 1 to 4', true],
  ['Summarise the probability rules', true],
  ['Practise 20 hypothesis-test questions', true],
  ['Make a one-page formula sheet', true],
  ['Redo the mistakes from quiz 2', true],
  ['Sit the 2024 past paper, timed', false],
  ['Sit the 2025 past paper, timed', false],
  ['Revise with the study group', false],
];
const metal = { 1: 'bronze', 2: 'silver', 3: 'gold' };

/** A goal with its steps. Ticking them works: the bar and the badge update. Nothing is saved. */
function GoalMock() {
  const [done, setDone] = useState(() => SAMPLE_TASKS.map(([, d]) => d));
  const count = done.filter(Boolean).length;
  const pct = Math.round((100 * count) / done.length);
  const tier = tierOf(pct);
  return (
    <Frame title="Goal · Pass the Stats exam">
      <div className="border-b border-oat px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-muted">School · this month · high priority</span>
          <span className={cn('inline-flex items-center gap-1 text-xs font-semibold text-charcoal', !tier && 'opacity-60')} aria-live="polite">
            <Medal metal={metal[tier] ?? 'steel'} className="h-5 w-5" />{tier ? TIERS[tier].name : 'No badge yet'}
          </span>
        </div>
        <div className="mt-2.5 flex items-center gap-3">
          <Bar pct={pct} className="flex-1" height="h-2" fill="bg-primary" label="Goal progress" />
          <span className="shrink-0 text-sm font-semibold tabular-nums text-charcoal" aria-live="polite">{count} of {done.length}</span>
        </div>
      </div>
      <ul className="divide-y divide-oat">
        {SAMPLE_TASKS.map(([text], i) => (
          <li key={text}>
            <label className="flex cursor-pointer items-start gap-3 px-4 py-2 hover:bg-panel">
              <input type="checkbox" checked={done[i]} onChange={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[rgb(var(--primary))]" />
              <span className="ttext text-sm" data-done={done[i]}>{text}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="border-t border-oat bg-panel px-4 py-2 text-xs text-muted">Try it: tick a step. Sample data, nothing is saved.</p>
    </Frame>
  );
}

const WEEK = [
  ['Mon', ['Lecture', 'Gym']], ['Tue', ['Report', 'Bible study']], ['Wed', ['Lecture', 'Report', 'Choir']],
  ['Thu', ['Lecture', 'Meeting', 'Report', 'Assignment', 'Gym', 'Call mum'], true], ['Fri', ['Past paper']],
  ['Sat', ['Market']], ['Sun', ['Church', 'Plan week']],
];

function WeekMock() {
  return (
    <Frame title="Planner · This week">
      <div className="border-b border-oat p-4">
        <div className="flex items-center gap-2 rounded-md border border-oat bg-panel px-3 py-2 text-sm text-charcoal">
          <Sparkles className="h-4 w-4 shrink-0 text-rust-dark" aria-hidden="true" />
          <span className="truncate">gym tomorrow 6am</span>
        </div>
        <p className="mt-2 text-xs text-muted">Understood as <b className="font-semibold text-charcoal">Thursday · 06:00 · Gym</b></p>
      </div>
      <div className="grid grid-cols-7 gap-1 p-3">
        {WEEK.map(([day, items, full]) => (
          <div key={day} className={cn('min-w-0 rounded-md border p-1', full ? 'border-warning/50 bg-warning/5' : 'border-oat')}>
            <p className={cn('text-center text-[11px] font-semibold', full ? 'text-warning' : 'text-muted')}>{day}</p>
            <div className="mt-1 space-y-0.5">
              {items.slice(0, 4).map((t, i) => <div key={i} className="h-1.5 rounded-full bg-oat" title={t} />)}
              {items.length > 4 && <p className="text-center text-[10px] font-semibold text-warning">+{items.length - 4}</p>}
            </div>
          </div>
        ))}
      </div>
      <div className="mx-3 mb-3 flex items-center justify-between gap-3 rounded-md border border-warning/40 bg-warning/5 px-3 py-2">
        <p className="text-xs text-charcoal"><b className="font-semibold">Thursday is full.</b> Move 2 plans to Friday?</p>
        <span className="shrink-0 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-white">Lighten</span>
      </div>
    </Frame>
  );
}

function FocusMock() {
  return (
    <Frame title="What should I do now?">
      <div className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-faint">Best next task</p>
        <p className="mt-1 font-semibold text-charcoal">Sit the 2024 past paper, timed</p>
        <p className="text-sm text-muted">Exam in 9 days · the goal you are furthest behind on</p>
        <div className="mt-4 flex items-center gap-4 rounded-lg border border-oat bg-panel p-3">
          <div className="relative h-16 w-16 shrink-0">
            <Ring pct={46} track="rgb(var(--oat))" stroke="rgb(var(--primary))" strokeWidth={10} />
            <span className="absolute inset-0 grid place-items-center text-sm font-bold tabular-nums text-charcoal">24:13</span>
          </div>
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-charcoal">Focus timer running</p>
            <p className="text-muted">Stays in the corner while you use the app, rings when time is up, then ticks the task off.</p>
          </div>
        </div>
      </div>
    </Frame>
  );
}

function CatchUpMock() {
  const rows = [['Create a content portfolio', 'Was due Monday'], ['Send the visa documents', 'Was due last Friday']];
  return (
    <Frame title="Catch up · 2 things slipped">
      <ul className="divide-y divide-oat">
        {rows.map(([t, d]) => (
          <li key={t} className="px-4 py-3">
            <p className="text-sm font-semibold text-charcoal">{t}</p>
            <p className="text-xs text-muted">{d}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-semibold text-white"><Check className="h-3.5 w-3.5" aria-hidden="true" />Done</span>
              <span className="inline-flex h-7 items-center gap-1 rounded-md border border-oat px-2.5 text-xs font-semibold text-charcoal"><CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />Move to Saturday</span>
              <span className="inline-flex h-7 items-center gap-1 rounded-md border border-oat px-2.5 text-xs font-semibold text-muted">Let it go</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="flex items-center gap-1.5 border-t border-oat bg-panel px-4 py-2 text-xs text-muted"><Undo2 className="h-3.5 w-3.5" aria-hidden="true" />Every change can be undone.</p>
    </Frame>
  );
}

function Initial({ ch, className }) {
  return <span aria-hidden="true" className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold', className)}>{ch}</span>;
}

function PartnersMock() {
  return (
    <Frame title="Partners · Mary and Kofi">
      <div className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-faint">This week's challenge</p>
        <p className="mt-1 font-semibold text-charcoal">Read for 20 minutes, 5 days</p>
        {[['M', 'Mary', 3, 'bg-raised text-blush-dark'], ['K', 'Kofi', 4, 'bg-primary/15 text-rust-dark']].map(([c, n, v, cls]) => (
          <div key={n} className="mt-3 flex items-center gap-3">
            <Initial ch={c} className={cls} />
            <span className="w-10 text-sm text-charcoal">{n}</span>
            <Bar pct={(v / 5) * 100} className="flex-1" fill="bg-primary" label={`${n}: ${v} of 5 days`} />
            <span className="w-9 text-right text-xs font-semibold tabular-nums text-charcoal">{v}/5</span>
          </div>
        ))}
      </div>
      <div className="border-t border-oat p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-faint">Shared goal</p>
        <p className="mt-1 font-semibold text-charcoal">Launch the catering side business</p>
        <div className="mt-3 flex items-start gap-2">
          <Initial ch="K" className="bg-primary/15 text-rust-dark" />
          <div className="rounded-lg rounded-tl-none border border-oat bg-panel px-3 py-2 text-sm text-charcoal">
            Menu costing is done. Can you take the flyer design?
            <span className="mt-1 block text-xs text-muted">👍 Mary</span>
          </div>
        </div>
      </div>
    </Frame>
  );
}

function ReflectMock() {
  // A progress log: savings against a target, as the goal page draws it
  const pts = [8, 14, 13, 22, 27, 31, 38];
  const x = (i) => 10 + i * 46;
  const y = (v) => 110 - v * 2;
  return (
    <Frame title="Week wind-down · Sunday">
      <div className="space-y-2 border-b border-oat p-4 text-sm">
        {[['What went well?', 'Finished both past papers.'], ['What got in the way?', 'Thursday was overloaded.'], ['One thing for next week', 'Keep Thursdays light.']].map(([q, a]) => (
          <div key={q}>
            <p className="text-xs font-semibold text-muted">{q}</p>
            <p className="text-charcoal">{a}</p>
          </div>
        ))}
      </div>
      <div className="p-4">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-semibold text-charcoal">Money saved</p>
          <p className="text-xs text-muted">Target GH₵ 50</p>
        </div>
        <svg viewBox="0 0 300 120" className="mt-2 h-28 w-full" role="img" aria-label="Line chart: savings rising from 8 to 38 over seven weeks, towards a target of 50">
          {[30, 60, 90].map((g) => <line key={g} x1="0" x2="300" y1={g} y2={g} style={{ stroke: 'rgb(var(--oat))' }} strokeWidth="1" />)}
          <line x1="0" x2="300" y1={y(50)} y2={y(50)} style={{ stroke: 'rgb(var(--muted))' }} strokeWidth="1.5" strokeDasharray="5 4" />
          <polyline points={pts.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" style={{ stroke: 'rgb(var(--primary))' }} strokeWidth="2" strokeLinejoin="round" />
          {pts.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="3.5" style={{ fill: 'rgb(var(--primary))', stroke: 'rgb(var(--soft))' }} strokeWidth="2" />)}
        </svg>
      </div>
    </Frame>
  );
}

/* ---------------------------------------------------------------------------------------------------------------
   Content
   --------------------------------------------------------------------------------------------------------------- */

const STEPS = [
  [Target, 'Set a goal', 'Name it, pick a category and a timeframe (this week, month or year), and break it into steps. Templates get you started.'],
  [CalendarRange, 'Plan your week', 'Every Sunday, look back, choose what matters, and place your plans on the days you actually have free.'],
  [Wand2, 'Do the next thing', 'Not sure where to start? Ask, and it picks the best next task and starts a focus timer for it.'],
];

const FEATURES = [
  {
    id: 'goals', eyebrow: 'Goals', icon: Target,
    title: 'Big goals, broken into steps you can tick off',
    body: 'Every goal gets its own page: a checklist of steps, a progress bar that fills as you go, and space for notes. Track numbers over time, like money saved or pages read, and see them on a chart with your target.',
    points: ['Daily, weekly, monthly and yearly goals', 'Notes you can pin to the top of the page', 'Bronze, Silver and Gold as a goal comes together'],
    mock: <GoalMock />,
  },
  {
    id: 'plan', eyebrow: 'Planning', icon: CalendarRange,
    title: 'A week that fits around classes, work and church',
    body: 'Type plans the way you say them, "gym tomorrow 6am", and they land on the right day and time. A weekly planning ritual helps you look back and choose what matters. When a day is too full, it suggests what to move and where it fits.',
    points: ['Quick add in plain words', 'A calendar of everything you have planned', '"Lighten this day" in one tap, with Undo'],
    mock: <WeekMock />,
  },
  {
    id: 'focus', eyebrow: 'Focus', icon: Wand2,
    title: '"What should I do now?" answered in one tap',
    body: 'It looks at your deadlines, priorities and the goals you are behind on, and recommends the single best next task. Start a focus timer for it and get on with the work.',
    points: ['One clear recommendation, not a long list', 'A focus timer that follows you around the app', 'The task is ticked off when you finish'],
    mock: <FocusMock />,
  },
  {
    id: 'catchup', eyebrow: 'Catch up', icon: RotateCcw,
    title: 'When life gets in the way, get back on track',
    body: 'Missed a few things? Catch up gathers everything that slipped past its date in one place. Finish it, move it to a day that works, or let it go, without guilt and without losing track.',
    points: ['Everything overdue, in one list', 'Finish, move or let go', 'Nothing disappears silently'],
    mock: <CatchUpMock />,
  },
  {
    id: 'partners', eyebrow: 'Partners', icon: Handshake,
    title: 'Keep each other going',
    body: 'Invite a friend, colleague or study partner. Share the goals you choose, work on them together on a shared page, see each other\'s progress live, and take on a weekly challenge side by side.',
    points: ['Every goal is private until you share it', 'Shared goal pages with comments and reactions', 'A weekly challenge and a chat for each partner'],
    mock: <PartnersMock />,
  },
  {
    id: 'reflect', eyebrow: 'Reflect', icon: NotebookPen,
    title: 'Look back, learn, and do better next time',
    body: 'Wind down at the end of a day, week, month or year with a few short questions. Keep a journal, write down what each finished goal taught you, and see your history and trends over time.',
    points: ['Evening, week, month and year wind-downs', 'Journal and goal reflections', 'History and analytics of what you have done'],
    mock: <ReflectMock />,
  },
];

const MORE = [
  [BellRing, 'Reminders', 'A reminder on your phone or computer when a plan is due, and a morning email with your day.'],
  [MonitorSmartphone, 'Works everywhere', 'Use it in the browser, or install it on your phone or computer like an app. It tells you when you are offline.'],
  [Lock, 'Private by default', 'Your goals are yours. Nothing is shown to a partner until you share it.'],
  [Tags, 'Your own categories', 'School, Work, Church, Health, Personal, or make your own.'],
  [MoonStar, 'Light and dark', 'A light or dark look, and a choice of app colours.'],
  [CircleCheck, 'Quick to start', 'Sign up with your email, or continue with your Google account.'],
];

const AUDIENCE = [
  ['Students', 'Lectures, assignments, exams and revision, planned so the deadlines never sneak up on you.'],
  ['Working professionals', 'Projects, reports, meetings and the career goals that usually wait until "someday".'],
  ['Anyone with a full life', 'Church, family, fitness, a side business: everything you care about, in one plan.'],
];

const FAQ = [
  ['Is it free?', `Yes. ${APP_NAME} is free to use. Create an account and start planning.`],
  ['Does it work on my phone?', 'Yes. It works in any modern browser on a phone, tablet or computer, and you can install it to your home screen so it opens like an app.'],
  ['Who can see my goals?', 'Only you. A goal stays private until you choose to share it with a partner you have invited.'],
  ['Do I need to download anything?', 'No. Open the site and sign up. Installing it as an app is optional.'],
  ['Can I sign in with Google?', 'Yes. Use "Continue with Google" on the sign-up page, or sign up with your email and a password.'],
];

/* ---------------------------------------------------------------------------------------------------------------
   Page
   --------------------------------------------------------------------------------------------------------------- */

function Eyebrow({ icon: Icon, children, onDark }) {
  return (
    <p className={cn('inline-flex items-center gap-1.5 text-sm font-semibold', onDark ? 'text-white/80' : 'text-rust-dark')}>
      {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}{children}
    </p>
  );
}

export default function Landing() {
  // Arriving at "/#faq" from another page: scroll there once the page has drawn
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <PublicLayout>
      {/* Hero */}
      <section aria-labelledby="heroTitle" className="overflow-hidden bg-primary-deep text-white">
        <div className={cn(wrap, 'grid items-center gap-12 py-14 md:py-20 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:pb-28')}>
          <div>
            <Eyebrow onDark>The goal planner for students and working professionals</Eyebrow>
            <h1 id="heroTitle" className="mt-4 text-balance text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Turn your big goals into a plan you can finish.
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-white/80">
              Set a goal, break it into steps, and plan your week around classes, work and church. {APP_NAME} tells you what to do next, and partners, streaks and weekly reviews keep you going until it's done.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/start" className="inline-flex h-12 items-center gap-2 rounded-md bg-white px-6 text-sm font-semibold text-rust-strong hover:bg-white/90">
                Get started free<ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a href="#features" className="inline-flex h-12 items-center rounded-md border border-white/30 px-6 text-sm font-semibold text-white hover:bg-white/10">
                See what it does
              </a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/75">
              {['Free to use', 'Phone and computer', 'Sign in with Google'].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-white" aria-hidden="true" />{t}</li>
              ))}
            </ul>
          </div>
          <div className="text-charcoal"><HeroMock /></div>
        </div>
      </section>

      {/* Everything in one place: the parts of the app, as a quick index */}
      <section aria-label="What's inside" className="border-b border-oat bg-soft">
        <ul className={cn(wrap, 'grid grid-cols-2 gap-x-6 gap-y-3 py-6 text-sm font-medium text-charcoal sm:grid-cols-3 lg:grid-cols-6')}>
          {FEATURES.map((f) => (
            <li key={f.id}><a href={`#${f.id}`} className="inline-flex items-center gap-2 rounded hover:text-rust-dark hover:underline"><f.icon className="h-4 w-4 text-rust-dark" aria-hidden="true" />{f.eyebrow}</a></li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section id="how" aria-labelledby="howTitle" className="scroll-mt-16 py-16 md:py-24">
        <div className={wrap}>
          <div className="max-w-2xl">
            <Eyebrow>How it works</Eyebrow>
            <h2 id="howTitle" className="mt-2 text-balance text-3xl font-bold tracking-tight text-charcoal sm:text-4xl">From "I want to" to "I did it", in three steps</h2>
          </div>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map(([Icon, head, body], i) => (
              <li key={head} className="rounded-xl border border-oat bg-soft p-6">
                <div className="flex items-center justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-lg bg-primary text-white"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="text-sm font-semibold tabular-nums text-faint">0{i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-charcoal">{head}</h3>
                <p className="mt-2 text-pretty leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Features, one at a time, alternating sides */}
      <div id="features" className="scroll-mt-16 border-t border-oat bg-soft">
        <h2 className="sr-only">Features</h2>
        {FEATURES.map((f, i) => (
          <section key={f.id} id={f.id} aria-labelledby={`${f.id}Title`} className={cn('scroll-mt-16 py-16 md:py-20', i > 0 && 'border-t border-oat')}>
            <div className={cn(wrap, 'grid items-center gap-10 lg:grid-cols-2 lg:gap-16')}>
              <div className={cn(i % 2 === 1 && 'lg:order-2')}>
                <Eyebrow icon={f.icon}>{f.eyebrow}</Eyebrow>
                <h3 id={`${f.id}Title`} className="mt-2 text-balance text-2xl font-bold tracking-tight text-charcoal sm:text-3xl">{f.title}</h3>
                <p className="mt-4 text-pretty text-base leading-relaxed text-muted sm:text-lg">{f.body}</p>
                <ul className="mt-6 space-y-2.5">
                  {f.points.map((p) => (
                    <li key={p} className="flex items-start gap-2.5 text-charcoal">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-rust-dark" aria-hidden="true" />{p}
                    </li>
                  ))}
                </ul>
              </div>
              <div className={cn('mx-auto w-full max-w-lg', i % 2 === 1 && 'lg:order-1')}>{f.mock}</div>
            </div>
          </section>
        ))}
      </div>

      {/* Rewards */}
      <section aria-labelledby="rewardsTitle" className="bg-primary-deep py-16 text-white md:py-20">
        <div className={cn(wrap, 'grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16')}>
          <div>
            <Eyebrow onDark icon={Trophy}>Rewards</Eyebrow>
            <h2 id="rewardsTitle" className="mt-2 text-balance text-3xl font-bold tracking-tight sm:text-4xl">Credit for showing up, not just for finishing</h2>
            <p className="mt-4 text-pretty text-lg leading-relaxed text-white/80">
              Big goals take time, so everyday effort counts. Every plan and step you finish earns points, and points raise your level. Finish everything you planned for a day and it's a perfect day. Five perfect days in a week earn a medal.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              [<StreakFlame key="f" className="h-7 w-7" />, 'Streaks', 'Days in a row with something done.'],
              [<Sparkles key="s" className="h-6 w-6 text-white" aria-hidden="true" />, 'Points and levels', '10 per plan, 15 per step, 100 per finished goal.'],
              [<Flame key="p" className="h-6 w-6 text-white" aria-hidden="true" />, 'Perfect days', 'Every plan for the day done: 25 extra points.'],
              [<span key="m" className="flex -space-x-1.5"><Medal metal="bronze" className="h-7 w-7" /><Medal metal="silver" className="h-7 w-7" /><Medal metal="gold" className="h-7 w-7" /></span>, 'Weekly medals', '5, 6 or 7 perfect days: Bronze, Silver or Gold.'],
            ].map(([icon, head, body]) => (
              <li key={head} className="rounded-xl border border-white/15 bg-white/[.06] p-5">
                <div className="flex h-8 items-center">{icon}</div>
                <h3 className="mt-3 font-semibold">{head}</h3>
                <p className="mt-1 text-sm leading-relaxed text-white/75">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Everything else */}
      <section aria-labelledby="moreTitle" className="py-16 md:py-24">
        <div className={wrap}>
          <div className="max-w-2xl">
            <Eyebrow>And there's more</Eyebrow>
            <h2 id="moreTitle" className="mt-2 text-balance text-3xl font-bold tracking-tight text-charcoal sm:text-4xl">Built for real, busy days</h2>
          </div>
          <ul className="mt-10 grid gap-px overflow-hidden rounded-xl border border-oat bg-oat sm:grid-cols-2 lg:grid-cols-3">
            {MORE.map(([Icon, head, body]) => (
              <li key={head} className="bg-soft p-6">
                <Icon className="h-6 w-6 text-rust-dark" aria-hidden="true" />
                <h3 className="mt-4 font-semibold text-charcoal">{head}</h3>
                <p className="mt-1.5 text-pretty text-sm leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Who it's for */}
      <section aria-labelledby="forTitle" className="border-y border-oat bg-soft py-16 md:py-20">
        <div className={wrap}>
          <div className="max-w-2xl">
            <Eyebrow>Who it's for</Eyebrow>
            <h2 id="forTitle" className="mt-2 text-balance text-3xl font-bold tracking-tight text-charcoal sm:text-4xl">For people with more than one thing going on</h2>
          </div>
          <ul className="mt-10 grid gap-6 md:grid-cols-3">
            {AUDIENCE.map(([head, body]) => (
              <li key={head} className="border-l-2 border-primary pl-5">
                <h3 className="text-lg font-semibold text-charcoal">{head}</h3>
                <p className="mt-2 text-pretty leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" aria-labelledby="faqTitle" className="scroll-mt-16 py-16 md:py-24">
        <div className={cn(wrap, 'grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16')}>
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faqTitle" className="mt-2 text-3xl font-bold tracking-tight text-charcoal sm:text-4xl">Questions, answered</h2>
            <p className="mt-4 text-muted">Something else? <Link to="/contact" className="font-semibold text-rust-dark underline-offset-2 hover:underline">Get in touch</Link>.</p>
          </div>
          <div className="divide-y divide-oat rounded-xl border border-oat bg-soft">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded font-semibold text-charcoal">
                  {q}
                  <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-oat text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-pretty leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section aria-labelledby="ctaTitle" className="px-4 pb-16 sm:px-6 md:pb-24">
        <div className="mx-auto max-w-6xl rounded-2xl bg-primary-deep px-6 py-12 text-center text-white sm:px-12 md:py-16">
          <h2 id="ctaTitle" className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">Your goals deserve a plan.</h2>
          <p className="mx-auto mt-3 max-w-xl text-pretty text-lg text-white/80">Set your first goal today. It's free.</p>
          <Link to="/start" className="mt-8 inline-flex h-12 items-center gap-2 rounded-md bg-white px-6 text-sm font-semibold text-rust-strong hover:bg-white/90">
            Get started free<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
