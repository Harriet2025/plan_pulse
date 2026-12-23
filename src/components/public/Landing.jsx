import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BellRing, CalendarRange, Check, Play, Plus, Undo2, Wand2 } from 'lucide-react';
import { Link } from '../../lib/route';
import { APP_NAME } from '../../lib/brand';
import { TIERS, tierOf } from '../../lib/constants';
import { cn } from '../../lib/utils';
import { Bar, DayloMark, Medal, Ring, StreakFlame } from '../ui';
import PublicLayout from './PublicLayout';

// "/" for visitors: what Daylo is and who it is for, told with photos and with small working copies of the app's
// screens (sample data, nothing saved), then the way in (/start). Every claim is something the app does today.
// Photos: public/images (Unsplash, see CREDITS.md).

const wrap = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
const lift = { boxShadow: '0 1px 2px rgba(28,25,20,.06), 0 18px 40px -18px rgba(28,25,20,.35)' };
const heading = 'font-display font-semibold tracking-tight text-charcoal';

/** Fades and rises into place the first time it scrolls into view. */
function Reveal({ children, delay = 0, className, as = 'div' }) {
  const M = motion[as];
  return (
    <M className={className} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </M>
  );
}

/** A photo in a rounded frame. */
function Photo({ src, alt, className, imgClassName, eager }) {
  return (
    <div className={cn('overflow-hidden bg-raised', className)}>
      <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className={cn('h-full w-full object-cover', imgClassName)} />
    </div>
  );
}

/** A small app card, floating over a photo. */
function Float({ children, className, delay = 0, drift = 6 }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={cn('absolute rounded-2xl border border-oat/80 bg-soft p-3.5', className)} style={lift}
      initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.6, delay }}>
      <motion.div animate={reduce ? undefined : { y: [0, -drift, 0] }} transition={{ duration: 5 + delay * 2, repeat: Infinity, ease: 'easeInOut' }}>
        {children}
      </motion.div>
    </motion.div>
  );
}

/* ---------------------------------------------------------------------------------------------------------------
   Copies of the app's screens, with sample data
   --------------------------------------------------------------------------------------------------------------- */

function Window({ title, children }) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-oat bg-soft text-left" style={lift}>
      <div className="flex items-center gap-2 border-b border-oat bg-panel px-4 py-2.5">
        <DayloMark className="h-4 w-4 text-rust-dark" />
        <span className="truncate text-xs font-semibold text-charcoal">{title}</span>
      </div>
      {children}
    </div>
  );
}

const SAMPLE_TASKS = [
  ['Review lecture notes, weeks 1 to 4', true], ['Summarise the probability rules', true],
  ['Practise 20 hypothesis-test questions', true], ['Make a one-page formula sheet', true],
  ['Redo the mistakes from quiz 2', true], ['Sit the 2024 past paper, timed', false],
  ['Sit the 2025 past paper, timed', false], ['Revise with the study group', false],
];
const metal = { 1: 'bronze', 2: 'silver', 3: 'gold' };

function GoalScreen() {
  const [done, setDone] = useState(() => SAMPLE_TASKS.map(([, d]) => d));
  const count = done.filter(Boolean).length;
  const pct = Math.round((100 * count) / done.length);
  const tier = tierOf(pct);
  return (
    <Window title="Pass the Stats exam">
      <div className="border-b border-oat px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted">School · due 14 January</span>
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
    </Window>
  );
}

const WEEK = [['Mon', 2], ['Tue', 2], ['Wed', 3], ['Thu', 6, true], ['Fri', 1], ['Sat', 1], ['Sun', 2]];
function PlanScreen() {
  return (
    <Window title="Planner · this week">
      <div className="border-b border-oat p-4">
        <div className="flex items-center gap-2 rounded-xl border border-oat bg-panel px-3 py-2 text-sm text-charcoal">
          <Plus className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" /><span className="truncate">gym tomorrow 6am</span>
        </div>
        <p className="mt-2 text-xs text-muted">Added to <b className="font-semibold text-charcoal">Thursday, 06:00</b></p>
      </div>
      <div className="grid grid-cols-7 gap-1.5 p-4">
        {WEEK.map(([day, n, full]) => (
          <div key={day} className={cn('rounded-lg border p-1.5', full ? 'border-warning/50 bg-warning/5' : 'border-oat')}>
            <p className={cn('text-center text-[11px] font-semibold', full ? 'text-warning' : 'text-muted')}>{day}</p>
            <div className="mt-1.5 space-y-1">{Array.from({ length: Math.min(n, 4) }, (_, k) => <div key={k} className="h-1.5 rounded-full bg-oat" />)}</div>
            {n > 4 && <p className="mt-1 text-center text-[10px] font-semibold text-warning">+{n - 4}</p>}
          </div>
        ))}
      </div>
      <div className="mx-4 mb-4 flex items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/5 px-3 py-2.5">
        <p className="text-xs text-charcoal"><b className="font-semibold">Thursday is too full.</b> Move 2 plans to Friday?</p>
        <span className="shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white">Lighten</span>
      </div>
    </Window>
  );
}

function NextScreen() {
  return (
    <Window title="What should I do now?">
      <div className="p-5">
        <p className="text-xs text-muted">Best next task</p>
        <p className="mt-1 text-lg font-semibold text-charcoal">Sit the 2024 past paper, timed</p>
        <p className="text-sm text-muted">Your exam is in 9 days, and this is the goal you are furthest behind on.</p>
        <div className="mt-5 flex items-center gap-4 rounded-xl bg-panel p-4">
          <div className="relative h-20 w-20 shrink-0">
            <Ring pct={46} track="rgb(var(--oat))" stroke="rgb(var(--primary))" strokeWidth={10} />
            <span className="absolute inset-0 grid place-items-center text-sm font-bold tabular-nums text-charcoal">24:13</span>
          </div>
          <p className="text-sm text-muted">The focus timer stays in the corner while you work, rings when time is up, and ticks the task off.</p>
        </div>
      </div>
    </Window>
  );
}

function CatchUpScreen() {
  return (
    <Window title="Catch up · 2 things slipped">
      <ul className="divide-y divide-oat">
        {[['Create a content portfolio', 'Was due Monday'], ['Send the visa documents', 'Was due last Friday']].map(([t, d]) => (
          <li key={t} className="px-4 py-3.5">
            <p className="text-sm font-semibold text-charcoal">{t}</p>
            <p className="text-xs text-muted">{d}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <span className="inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-white"><Check className="h-3.5 w-3.5" aria-hidden="true" />Done</span>
              <span className="inline-flex h-7 items-center gap-1 rounded-full border border-oat px-3 text-xs font-semibold text-charcoal"><CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />Move to Saturday</span>
              <span className="inline-flex h-7 items-center rounded-full border border-oat px-3 text-xs font-semibold text-muted">Let it go</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="flex items-center gap-1.5 border-t border-oat bg-panel px-4 py-2.5 text-xs text-muted"><Undo2 className="h-3.5 w-3.5" aria-hidden="true" />Changed your mind? Every move can be undone.</p>
    </Window>
  );
}

function ReflectScreen() {
  const pts = [8, 14, 13, 22, 27, 31, 38];
  const x = (k) => 10 + k * 46, y = (v) => 110 - v * 2;
  return (
    <Window title="Week wind-down · Sunday evening">
      <div className="grid gap-3 border-b border-oat p-4 text-sm sm:grid-cols-3">
        {[['What went well?', 'Finished both past papers.'], ['What got in the way?', 'Thursday was overloaded.'], ['Next week', 'Keep Thursdays light.']].map(([q, a]) => (
          <div key={q}><p className="text-xs text-muted">{q}</p><p className="mt-0.5 text-charcoal">{a}</p></div>
        ))}
      </div>
      <div className="p-4">
        <div className="flex items-baseline justify-between"><p className="text-sm font-semibold text-charcoal">School fees saved</p><p className="text-xs text-muted">Target GH₵ 5,000</p></div>
        <svg viewBox="0 0 300 120" className="mt-2 h-28 w-full" role="img" aria-label="Line chart: savings rising week by week towards the target">
          {[30, 60, 90].map((g) => <line key={g} x1="0" x2="300" y1={g} y2={g} style={{ stroke: 'rgb(var(--oat))' }} strokeWidth="1" />)}
          <line x1="0" x2="300" y1={y(50)} y2={y(50)} style={{ stroke: 'rgb(var(--muted))' }} strokeWidth="1.5" strokeDasharray="5 4" />
          <polyline points={pts.map((v, k) => `${x(k)},${y(v)}`).join(' ')} fill="none" style={{ stroke: 'rgb(var(--primary))' }} strokeWidth="2.5" strokeLinejoin="round" />
          {pts.map((v, k) => <circle key={k} cx={x(k)} cy={y(v)} r="4" style={{ fill: 'rgb(var(--primary))', stroke: 'rgb(var(--soft))' }} strokeWidth="2" />)}
        </svg>
      </div>
    </Window>
  );
}

/* ---------------------------------------------------------------------------------------------------------------
   Sections
   --------------------------------------------------------------------------------------------------------------- */

function Hero() {
  return (
    <section aria-labelledby="heroTitle" className="relative overflow-hidden">
      <div className={cn(wrap, 'grid items-center gap-14 pb-20 pt-10 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pb-24')}>
        <div>
          <Reveal>
            <h1 id="heroTitle" className={cn(heading, 'text-balance text-[2.6rem] leading-[1.05] sm:text-6xl lg:text-[4.1rem]')}>
              Big goals, finished one day at a time.
            </h1>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-muted">
              {APP_NAME} is a goal planner for students and working people. Write down what you want to achieve, break it into
              steps, and fit those steps into the days you really have, around lectures, work, church and family.
              Every day, {APP_NAME} shows you what to do next.
            </p>
          </Reveal>
          <Reveal delay={0.16} className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link to="/start" className="group inline-flex h-12 items-center gap-2 rounded-full bg-primary px-7 text-[15px] font-semibold text-white transition-colors hover:bg-primary-hover">
              Get started free<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <a href="#how" className="inline-flex items-center gap-1.5 rounded text-[15px] font-semibold text-charcoal underline decoration-oat decoration-2 underline-offset-[6px] hover:decoration-charcoal">
              See how it works
            </a>
          </Reveal>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <Photo src="/images/hero.webp" eager alt="A young woman at her desk, writing in a notebook next to her laptop" className="aspect-[4/5] rounded-[32px] sm:aspect-square" />
          <Float className="-left-3 bottom-10 w-60 sm:-left-8" delay={0.35}>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-rust-dark"><Wand2 className="h-3.5 w-3.5" aria-hidden="true" />Next up</p>
            <p className="mt-1 text-sm font-semibold text-charcoal">Client report, first draft</p>
            <p className="text-xs text-muted">Due today · about 45 min</p>
            <span className="mt-2.5 inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-white"><Play className="h-3 w-3" aria-hidden="true" />Start focus timer</span>
          </Float>
          <Float className="-right-2 top-8 sm:-right-6" delay={0.55} drift={5}>
            <div className="flex items-center gap-3">
              <div className="relative h-12 w-12 shrink-0">
                <Ring pct={62} track="rgb(var(--oat))" stroke="rgb(var(--primary))" strokeWidth={11} />
                <span className="absolute inset-0 grid place-items-center text-[11px] font-bold text-charcoal">62%</span>
              </div>
              <div><p className="text-sm font-semibold text-charcoal">This week</p><p className="text-xs text-muted">10 of 16 done</p></div>
            </div>
          </Float>
          <Float className="-bottom-5 right-6 sm:right-10" delay={0.75} drift={4}>
            <p className="flex items-center gap-2 text-sm font-semibold text-charcoal"><StreakFlame burning={false} className="h-5 w-5" />12 days in a row</p>
          </Float>
        </div>
      </div>
    </section>
  );
}

const PEOPLE = [
  ['/images/student.webp', 'Two students writing at a classroom desk', 'Students', 'Lectures, assignments and exams, planned so deadlines never sneak up on you.'],
  ['/images/team.webp', 'Three colleagues working together at a table', 'Working people', 'Projects, reports and the career goals that keep waiting for "someday".'],
  ['/images/church.webp', 'A congregation worshipping with raised hands', 'Church and family', 'Rehearsals, Bible study and family time, in the same plan as everything else.'],
];

function WhatItIs() {
  return (
    <section aria-labelledby="whatTitle" className="bg-soft py-20 md:py-28">
      <div className={wrap}>
        <Reveal className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 id="whatTitle" className={cn(heading, 'text-3xl sm:text-4xl')}>Not another to-do list.</h2>
          <p className="text-pretty text-xl leading-relaxed text-charcoal sm:text-2xl sm:leading-relaxed">
            To-do lists collect tasks. {APP_NAME} starts with the goal you care about, like passing an exam, saving for
            school fees or launching a side business. It turns that goal into steps, puts the steps on your calendar, and
            keeps you going with reminders, a partner and a short review at the end of every week.
          </p>
        </Reveal>
        <ul className="mt-16 grid gap-8 md:grid-cols-3 md:gap-6">
          {PEOPLE.map(([src, alt, head, body], i) => (
            <Reveal as="li" key={head} delay={i * 0.08} className="group">
              <Photo src={src} alt={alt} className="aspect-[4/3] rounded-[24px]" imgClassName="transition-transform duration-700 group-hover:scale-[1.04] motion-reduce:transition-none" />
              <h3 className="mt-5 text-lg font-semibold text-charcoal">{head}</h3>
              <p className="mt-1.5 text-pretty leading-relaxed text-muted">{body}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS = [
  ['/images/journal.webp', 'A woman writing in a notebook outdoors', 'Write down the goal', 'Give it a name, a category and a deadline: this week, this month or this year. Then list the steps it takes.'],
  ['/images/planner.webp', 'A planner open on a desk beside a cup of coffee', 'Give each step a day', 'Type plans the way you would say them, "revise chapter 3 Friday 7pm", and they land on the right day.'],
  ['/images/work.webp', 'A woman with braids working on her laptop', 'Do the next thing', `Not sure where to start? Ask ${APP_NAME}. It picks the best task for right now and starts a focus timer.`],
];

function HowItWorks() {
  return (
    <section id="how" aria-labelledby="howTitle" className="scroll-mt-16 py-20 md:py-28">
      <div className={wrap}>
        <Reveal className="max-w-2xl">
          <h2 id="howTitle" className={cn(heading, 'text-4xl sm:text-5xl')}>How it works</h2>
          <p className="mt-4 text-lg text-muted">Three steps, and the plan carries the rest.</p>
        </Reveal>
        <ol className="relative mt-14 grid gap-12 md:grid-cols-3 md:gap-8">
          {/* The line that joins the steps on wide screens */}
          <span aria-hidden="true" className="absolute left-0 right-0 top-[22px] hidden border-t-2 border-dashed border-oat md:block" />
          {STEPS.map(([src, alt, head, body], i) => (
            <Reveal as="li" key={head} delay={i * 0.12} className="relative">
              <span className="relative grid h-11 w-11 place-items-center rounded-full bg-charcoal font-display text-lg font-semibold text-ivory">{i + 1}</span>
              <Photo src={src} alt={alt} className="mt-6 aspect-[4/3] rounded-[24px]" />
              <h3 className="mt-5 text-xl font-semibold text-charcoal">{head}</h3>
              <p className="mt-2 text-pretty leading-relaxed text-muted">{body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

const TOUR = [
  { id: 'goals', label: 'Goals and steps', head: 'Every goal gets its own page', body: 'Steps you tick off, a bar that fills as you go, notes you can pin to the top, and numbers tracked on a chart. Try ticking a step.', screen: <GoalScreen /> },
  { id: 'plan', label: 'Weekly planning', head: 'A week that fits your real life', body: 'Add plans in plain words. On Sunday, look back and choose what matters next. When a day is too full, it suggests what to move and where.', screen: <PlanScreen /> },
  { id: 'next', label: 'What to do now', head: 'One clear answer, not a long list', body: 'It weighs your deadlines, priorities and the goals you are behind on, and recommends the single best next task.', screen: <NextScreen /> },
  { id: 'catch', label: 'Catch up', head: 'Fall behind without falling apart', body: 'Everything that slipped past its date, in one place. Finish it, move it to a better day, or let it go.', screen: <CatchUpScreen /> },
  { id: 'reflect', label: 'Wind-downs', head: 'See how far you have come', body: 'Short reviews at the end of each day, week, month and year, a journal, and charts of the numbers you track.', screen: <ReflectScreen /> },
];

function Tour() {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const reduce = useReducedMotion();
  const tabs = useRef([]);
  // Moves on by itself every 7 seconds until someone picks a tab
  useEffect(() => {
    if (!auto || reduce) return undefined;
    const t = setTimeout(() => setI((n) => (n + 1) % TOUR.length), 7000);
    return () => clearTimeout(t);
  }, [i, auto, reduce]);
  const pick = (n) => { setAuto(false); setI(n); };
  const onKey = (e) => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + TOUR.length) % TOUR.length;
    pick(n); tabs.current[n]?.focus();
  };
  const t = TOUR[i];
  return (
    <section id="tour" aria-labelledby="tourTitle" className="scroll-mt-16 rounded-t-[40px] bg-soft py-20 md:rounded-t-[56px] md:py-28">
      <div className={wrap}>
        <Reveal className="max-w-2xl">
          <h2 id="tourTitle" className={cn(heading, 'text-4xl sm:text-5xl')}>Inside {APP_NAME}</h2>
          <p className="mt-4 text-lg text-muted">The parts you will use every day. These are working copies of the real screens.</p>
        </Reveal>
        <div className="mt-12 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
          {/* Pausing on hover or focus lets people read without the tour moving on */}
          <div role="tablist" aria-label="Parts of the app" aria-orientation="vertical" onKeyDown={onKey}
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
            {TOUR.map((x, n) => (
              <button key={x.id} ref={(el) => { tabs.current[n] = el; }} type="button" role="tab" id={`tab-${x.id}`} aria-selected={n === i} aria-controls="tourPanel" tabIndex={n === i ? 0 : -1}
                onClick={() => pick(n)}
                className={cn('relative shrink-0 overflow-hidden rounded-2xl border px-4 py-2.5 text-left transition-colors lg:p-5',
                  n === i ? 'border-charcoal/15 bg-ivory' : 'border-transparent hover:bg-panel')}>
                <span className={cn('block whitespace-nowrap text-[15px] font-semibold', n === i ? 'text-charcoal' : 'text-muted')}>{x.label}</span>
                <span className={cn('mt-1.5 hidden text-pretty text-sm leading-relaxed text-muted', n === i && 'lg:block')}>{x.body}</span>
                {n === i && auto && !reduce && (
                  <motion.span key={`bar${i}`} aria-hidden="true" className="absolute bottom-0 left-0 h-0.5 bg-primary" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 7, ease: 'linear' }} />
                )}
              </button>
            ))}
          </div>
          <div id="tourPanel" role="tabpanel" aria-labelledby={`tab-${t.id}`} className="lg:min-h-[460px]">
            <AnimatePresence mode="wait">
              <motion.div key={t.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }}>
                <h3 className="sr-only">{t.head}</h3>
                <p className="mb-5 text-pretty text-muted lg:hidden">{t.body}</p>
                {t.screen}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

function Partners() {
  return (
    <section id="partners" aria-labelledby="partnersTitle" className="scroll-mt-16 py-20 md:py-28">
      <div className={cn(wrap, 'grid items-center gap-16 lg:grid-cols-2 lg:gap-20')}>
        <div className="relative">
          <Reveal>
            <Photo src="/images/partners.webp" alt="Three friends laughing together while studying at a table" className="aspect-[5/4] rounded-[32px]" />
          </Reveal>
          <Float className="-bottom-10 left-3 w-60 sm:left-8 sm:w-64" delay={0.2}>
            <p className="text-xs text-muted">This week's challenge</p>
            <p className="mt-0.5 text-sm font-semibold text-charcoal">Read 20 minutes, 5 days</p>
            {[['Ama', 3], ['Kofi', 4]].map(([n, v]) => (
              <div key={n} className="mt-2 flex items-center gap-2">
                <span className="w-9 text-xs text-charcoal">{n}</span>
                <Bar pct={(v / 5) * 100} className="flex-1" fill="bg-primary" label={`${n}: ${v} of 5 days`} />
                <span className="text-xs font-semibold tabular-nums text-charcoal">{v}/5</span>
              </div>
            ))}
          </Float>
          <Float className="-right-2 -top-6 max-w-[14rem] sm:-right-6" delay={0.4} drift={5}>
            <p className="text-sm text-charcoal">"Menu costing is done. Can you take the flyer design?"</p>
            <p className="mt-1 text-xs text-muted">Kofi, on your shared goal</p>
          </Float>
        </div>
        <Reveal>
          <h2 id="partnersTitle" className={cn(heading, 'text-4xl sm:text-5xl')}>Better with a partner</h2>
          <p className="mt-5 text-pretty text-lg leading-relaxed text-muted">
            Invite a friend, a classmate or a colleague. Choose which goals to share and work on them together on one page,
            with comments, reactions and live progress. Take on a weekly challenge side by side, and keep each other honest.
          </p>
          <p className="mt-5 text-pretty text-lg leading-relaxed text-muted">
            Everything else stays private. A partner only ever sees the goals you decide to share.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function Rewards() {
  return (
    <section aria-labelledby="keepTitle" className="bg-soft py-20 md:py-28">
      <div className={wrap}>
        <Reveal className="max-w-2xl">
          <h2 id="keepTitle" className={cn(heading, 'text-4xl sm:text-5xl')}>Reminders that bring you back</h2>
          <p className="mt-4 text-lg text-muted">And credit for every day you show up, not only the day you finish.</p>
        </Reveal>
        <div className="mt-12 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          <Reveal className="relative overflow-hidden rounded-[28px] lg:row-span-2">
            <Photo src="/images/phone.webp" alt="A woman checking her phone" className="h-full min-h-[400px]" imgClassName="object-[center_25%]" />
            <div className="absolute inset-x-4 top-4 sm:inset-x-6 sm:top-6">
              <div className="mx-auto max-w-sm rounded-2xl bg-white/95 p-3.5 text-[#111827] backdrop-blur" style={lift}>
                <div className="flex items-center gap-2 text-xs text-[#4B5563]"><span className="grid h-5 w-5 place-items-center rounded-md bg-[#1E4EA0] text-white"><DayloMark className="h-3.5 w-3.5" /></span>{APP_NAME} · now</div>
                <p className="mt-1.5 text-sm font-semibold">Choir rehearsal starts at 18:30</p>
                <p className="text-xs text-[#4B5563]">18:30 to 20:00 · Church</p>
              </div>
            </div>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent p-6 pt-24 text-white">
              <p className="flex items-center gap-2 font-semibold"><BellRing className="h-5 w-5" aria-hidden="true" />On your phone or computer</p>
              <p className="mt-1 text-sm text-white/90">A reminder when each plan starts, and a morning email with your day.</p>
            </div>
          </Reveal>
          <Reveal delay={0.08} className="rounded-[28px] border border-oat bg-ivory p-7">
            <div className="flex items-center gap-4">
              <StreakFlame className="h-12 w-12" />
              <div><p className="font-display text-4xl font-semibold text-charcoal">12</p><p className="text-sm text-muted">days in a row</p></div>
            </div>
            <p className="mt-5 text-pretty leading-relaxed text-muted">Get something done every day to grow your streak. Each plan earns 10 points, each step 15 and each finished goal 100. Points raise your level.</p>
          </Reveal>
          <Reveal delay={0.16} className="rounded-[28px] border border-oat bg-ivory p-7">
            <div className="flex items-end gap-1">
              <Medal metal="bronze" className="h-12 w-12" /><Medal metal="silver" className="h-14 w-14" /><Medal metal="gold" className="h-16 w-16" />
            </div>
            <p className="mt-5 text-pretty leading-relaxed text-muted">A perfect day is one where every plan gets done. Five perfect days in a week earn Bronze, six earn Silver, and all seven earn Gold.</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  ['Is it free?', `Yes. ${APP_NAME} is free to use.`],
  ['Does it work on my phone?', 'Yes, it does. Use it in the browser on any phone, tablet or computer, or add it to your home screen and it opens like an app.'],
  ['Who can see my goals?', 'Only you. A goal stays private until you choose to share it with a partner.'],
  ['Do I need to download anything?', 'No. Open the website and create an account. Adding it to your home screen is optional.'],
  ['How do I sign up?', 'With your email address and a password, or in one tap with your Google account.'],
];

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" aria-labelledby="faqTitle" className="scroll-mt-16 py-20 md:py-28">
      <div className={cn(wrap, 'grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-20')}>
        <Reveal>
          <h2 id="faqTitle" className={cn(heading, 'text-4xl sm:text-5xl')}>Questions</h2>
          <p className="mt-4 text-lg text-muted">Anything else? <Link to="/contact" className="font-semibold text-charcoal underline decoration-oat decoration-2 underline-offset-4 hover:decoration-charcoal">Talk to us</Link>.</p>
        </Reveal>
        <Reveal as="ul" className="border-t border-oat">
          {FAQ.map(([q, a], n) => (
            <li key={q} className="border-b border-oat">
              <h3>
                <button type="button" aria-expanded={open === n} aria-controls={`faq${n}`} onClick={() => setOpen(open === n ? -1 : n)}
                  className="flex w-full items-center justify-between gap-6 rounded py-5 text-left text-lg font-semibold text-charcoal">
                  {q}
                  <Plus className={cn('h-5 w-5 shrink-0 text-muted transition-transform duration-300', open === n && 'rotate-45')} aria-hidden="true" />
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {open === n && (
                  <motion.div id={`faq${n}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                    <p className="pb-5 pr-10 text-pretty leading-relaxed text-muted">{a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section aria-labelledby="ctaTitle" className="px-4 pb-20 sm:px-6 md:pb-28">
      <Reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px]">
        <img src="/images/graduate.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[center_30%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E1A30]/90 via-[#0E1A30]/70 to-[#0E1A30]/20" />
        <div className="relative max-w-xl px-7 py-16 text-white sm:px-12 md:py-24">
          <h2 id="ctaTitle" className="font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">The day you finish starts with today's plan.</h2>
          <p className="mt-4 text-lg text-white/90">Create your account and set your first goal. It's free.</p>
          <Link to="/start" className="group mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-[#0E1A30] transition-colors hover:bg-white/90">
            Get started free<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

export default function Landing() {
  // Arriving at "/#faq" from another page: scroll there once the page has drawn
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <PublicLayout>
        <Hero />
        <WhatItIs />
        <HowItWorks />
        <Tour />
        <Partners />
        <Rewards />
        <Faq />
        <Closing />
      </PublicLayout>
    </MotionConfig>
  );
}
