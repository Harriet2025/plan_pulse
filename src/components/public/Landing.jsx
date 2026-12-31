import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useInView, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, BarChart3, BookMarked, CalendarDays, Check, Clapperboard, ClipboardList, Command, Ellipsis, FileText, Flame, FolderKanban,
  LayoutDashboard, LifeBuoy, Moon, NotebookPen, Plus, Settings, Tags, Telescope, Users, Wallet,
} from 'lucide-react';
import { Link } from '../../lib/route';
import { APP_NAME } from '../../lib/brand';
import { cn } from '../../lib/utils';
import { Medal, StreakFlame } from '../ui';
import PublicLayout from './PublicLayout';

// The home page for visitors. Every picture of the app is a real screenshot of Daylo, taken with sample data by
// scripts/shots/take.mjs (public/shots/): laptop pictures on wide screens, phone pictures (m-*.webp) on phones.
// Words are kept short on purpose: a headline, one line, a few chips.

const wrap = 'mx-auto w-full max-w-6xl px-5 sm:px-6';
const h2 = 'font-display text-[2.1rem] font-[800] leading-[1.06] tracking-[-0.035em] text-charcoal text-balance sm:text-5xl';
const lead = 'text-pretty text-lg leading-relaxed text-muted';
const ease = [0.22, 1, 0.36, 1];

/** Rises into place the first time it scrolls into view. */
function Reveal({ as = 'div', delay = 0, y = 22, className, children, ...rest }) {
  const M = motion[as];
  return (
    <M initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.7, delay, ease }} className={className} {...rest}>
      {children}
    </M>
  );
}

/** The hand-drawn underline from the logo, drawn in when it comes into view. */
function Swoosh({ className, delay = 0.35 }) {
  return (
    <svg viewBox="0 0 200 16" preserveAspectRatio="none" className={className} aria-hidden="true">
      <motion.path d="M3 12.5C52 5 122 2.4 197 7" fill="none" stroke="#1673F2" strokeWidth="5.5" strokeLinecap="round"
        initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, delay, ease: [0.65, 0, 0.35, 1] }} />
    </svg>
  );
}
const Underlined = ({ children, delay }) => (
  <span className="relative inline-block whitespace-nowrap">{children}<Swoosh delay={delay} className="absolute -bottom-[0.1em] left-[1%] h-[0.26em] w-[98%]" /></span>
);

/** The logo's three spark lines: the moment something gets done. */
function Sparks({ className, delay = 1.2 }) {
  return (
    <svg viewBox="0 0 36 30" className={className} aria-hidden="true">
      {['M9.5 2.5L7.8 10', 'M25 6.5L16.6 13.2', 'M33.5 19L23.6 19.9'].map((d, i) => (
        <motion.path key={d} d={d} stroke="#1673F2" strokeWidth="3.6" strokeLinecap="round" fill="none"
          initial={{ pathLength: 0, opacity: 0 }} whileInView={{ pathLength: 1, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.3, delay: delay + i * 0.09 }} />
      ))}
    </svg>
  );
}

/** A laptop screenshot of the app, with soft edges. */
function Screen({ src, alt, className, children }) {
  return (
    <div className={cn('overflow-hidden rounded-[18px] bg-white ring-1 ring-[#0E1E4E]/10 shadow-[0_1px_2px_rgba(14,30,78,.06),0_30px_60px_-30px_rgba(14,30,78,.45)]', className)}>
      {children ?? <img src={src} alt={alt} width="1184" height="740" loading="lazy" decoding="async" className="block h-auto w-full" />}
    </div>
  );
}

/** A phone screenshot of the app, in a navy phone body. */
function PhoneFrame({ src, alt, className }) {
  return (
    <div className={cn('rounded-[2.1rem] bg-[#0E1E4E] p-[6px] shadow-[0_30px_60px_-24px_rgba(14,30,78,.6)]', className)}>
      <div className="overflow-hidden rounded-[1.7rem] bg-white">
        <img src={src} alt={alt} width="390" height="844" loading="lazy" decoding="async" className="block h-auto w-full" />
      </div>
    </div>
  );
}

/** The right picture for the screen: the phone screenshot on phones, the laptop one from tablets up. */
function Shot({ d, m, alt, className }) {
  return (
    <div className={className}>
      <PhoneFrame src={m} alt={alt} className="mx-auto w-[72%] max-w-[300px] md:hidden" />
      <Screen src={d} alt={alt} className="hidden md:block" />
    </div>
  );
}

/** Runs `next` after `ms` while `on` is true: the slideshows below only move while they can be seen. */
function useTicker(on, ms, next) {
  const saved = useRef(next);
  saved.current = next;
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => saved.current(), ms);
    return () => clearTimeout(t);
  });
}

// ---- 1. The first screen: the year, this week and today, one after the other ---------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const NOW_MONTH = 10;
// Ama's year, from the same sample data as the screenshots (her categories' colours)
const YEAR = [
  { t: 'Lead the youth choir', c: '#5E5A85', from: 0, to: 12 },
  { t: 'Launch my catering side business', c: '#2F4A6D', from: 2, to: 12 },
  { t: 'Read two books every month', c: '#2F7470', from: 0, to: 12 },
  { t: 'Save GH₵ 2,000 for a new laptop', c: '#6F6A3C', from: 5, to: 12 },
  { t: 'Pass my final exams with a First Class', c: '#3B6690', from: 8, to: 11 },
  { t: 'Run 5 km', c: '#4A7A58', from: 9, to: 11 },
];
const WEEK = [
  ['Mon', 9, [['Lecture: Auditing', '#3B6690'], ['3 km easy run', '#4A7A58'], ['Price the menu', '#2F4A6D']]],
  ['Tue', 10, [['Group study with Kofi', '#3B6690'], ['Pick the songs', '#5E5A85']]],
  ['Wed', 11, [['Revise Statistics', '#3B6690'], ['Lecture: Auditing', '#3B6690'], ['Photograph dishes', '#2F4A6D'], ['Reply to enquiries', '#2F4A6D'], ['Read 20 pages', '#2F7470']]],
  ['Thu', 12, [['Past paper', '#3B6690'], ['GH₵ 100 aside', '#6F6A3C']]],
  ['Fri', 13, [['4 km steady', '#4A7A58'], ['Choir rehearsal', '#5E5A85']]],
  ['Sat', 14, [['Mock exam', '#3B6690'], ['Tasting for friends', '#2F4A6D']]],
  ['Sun', 15, [['Plan next week', '#1466D8'], ['Rest', '#8A6440']]],
];
const TODAY_COL = 2;
const STAGES = ['Year', 'Week', 'Today'];
const STAGE_MS = 3600;

function YearView() {
  return (
    <div className="flex h-full flex-col p-4 sm:p-6">
      <div className="flex items-baseline justify-between">
        <p className="font-display text-xl font-[800] tracking-[-0.02em] text-charcoal sm:text-2xl">2026</p>
        <p className="text-xs font-semibold text-faint sm:text-sm">6 goals</p>
      </div>
      <div className="relative mt-3 flex-1 sm:mt-4">
        <div className="absolute inset-0 grid grid-cols-12" aria-hidden="true">
          {MONTHS.map((m, i) => (
            <div key={m} className={cn('border-l border-[#0E1E4E]/[.06] text-center', i === NOW_MONTH && 'rounded-md bg-[#1466D8]/[.08]')}>
              <span className={cn('text-[10px] font-semibold sm:text-[11px]', i === NOW_MONTH ? 'text-[#1466D8]' : 'text-faint')}>{m.slice(0, 1)}<span className="hidden sm:inline">{m.slice(1)}</span></span>
            </div>
          ))}
        </div>
        <div className="relative grid grid-cols-12 gap-y-2 pt-7 sm:pt-8 xl:gap-y-2.5">
          {YEAR.map((g) => (
            <div key={g.t} className="truncate rounded-md border-l-[3px] px-2 py-1 text-[10px] font-semibold sm:text-[12px] xl:py-1.5"
              style={{ gridColumn: `${g.from + 1} / ${g.to + 1}`, borderColor: g.c, background: `${g.c}1F`, color: g.c }}>{g.t}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

function WeekView() {
  return (
    <div className="flex h-full flex-col p-4 sm:p-6">
      <div className="flex items-baseline justify-between">
        <p className="font-display text-xl font-[800] tracking-[-0.02em] text-charcoal sm:text-2xl">9 – 15 November</p>
        <p className="text-xs font-semibold text-faint sm:text-sm">18 plans</p>
      </div>
      <div className="mt-3 grid flex-1 grid-cols-7 gap-1 sm:mt-4 sm:gap-1.5">
        {WEEK.map(([d, n, plans], i) => (
          <div key={d} className={cn('rounded-lg p-1 sm:p-1.5', i === TODAY_COL ? 'bg-[#1466D8]/[.08] ring-1 ring-[#1466D8]/40' : 'bg-[#0E1E4E]/[.03]')}>
            <p className={cn('text-center text-[10px] font-semibold sm:text-[11px]', i === TODAY_COL ? 'text-[#1466D8]' : 'text-faint')}>{d}</p>
            <p className={cn('text-center font-display text-sm font-[800] sm:text-base', i === TODAY_COL ? 'text-[#1466D8]' : 'text-charcoal')}>{n}</p>
            <div className="mt-1.5 space-y-1">
              {plans.map(([t, c]) => (
                <div key={t} className="h-2 rounded-sm border-l-2 sm:h-auto sm:truncate sm:rounded sm:px-1 sm:py-0.5 sm:text-[9.5px] sm:font-semibold lg:text-[10px]"
                  style={{ borderColor: c, background: `${c}22`, color: c }}><span className="hidden sm:inline">{t}</span></div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TodayView() {
  return (
    <picture>
      <source media="(max-width: 639px)" srcSet="/shots/m-planner.webp" />
      <img src="/shots/planner-day.webp" width="1184" height="740" decoding="async" className="h-full w-full object-cover object-left-top"
        alt="The planner on Wednesday: plans laid out by the hour, with a red line at the current time." />
    </picture>
  );
}

// Each view zooms in from the one before: the year towards November, the week towards Wednesday
const ORIGINS = [[(NOW_MONTH + 0.5) / 12, 0.55], [(TODAY_COL + 0.5) / 7, 0.5], [0.5, 0.5]];
const VIEWS = [YearView, WeekView, TodayView];

function Hero() {
  const reduce = useReducedMotion();
  const box = useRef(null);
  const inView = useInView(box, { amount: 0.3 });
  const [stage, setStage] = useState(0);
  const [held, setHeld] = useState(false);
  useTicker(inView && !held && !reduce, STAGE_MS, () => setStage((s) => (s + 1) % STAGES.length));
  const View = VIEWS[stage];
  const [ox, oy] = ORIGINS[stage];

  return (
    <section aria-labelledby="heroTitle" className="canvas relative -mt-16 overflow-hidden">
      <div className="glow" aria-hidden="true" />
      <div ref={box} className={cn(wrap, 'relative grid gap-8 pb-16 pt-24 sm:pt-28 lg:min-h-[88svh] lg:grid-cols-2 lg:items-center lg:gap-14 lg:pb-20')}>
        <div>
          <motion.h1 id="heroTitle" initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease }}
            className="isolate font-display text-[2.6rem] font-[800] leading-[1.02] tracking-[-0.04em] text-charcoal sm:text-6xl lg:text-[4.1rem] xl:text-[4.5rem]">
            <span className="block">Plan the <Marked active={stage === 0}>year</Marked>.</span>
            <span className="block">Win the <Marked active={stage === 1}>week</Marked>.</span>
            <span className="relative block w-fit pr-1">Finish <Marked active={stage === 2}><Underlined delay={0.8}>today</Underlined></Marked>.
              <Sparks delay={1.3} className="absolute -right-[0.6em] top-[0.06em] h-[0.42em] w-[0.5em]" />
            </span>
          </motion.h1>
          <motion.div initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.25, ease }}>
            <p className="mt-5 max-w-md text-pretty text-[17px] leading-snug text-muted sm:mt-6 sm:text-xl">Write a goal. {APP_NAME} puts it in your day.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8">
              <Link to="/start" className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#1466D8] px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(20,102,216,.8)] transition-colors hover:bg-[#0E1E4E]">
                Start planning<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <a href="#features" className="inline-flex h-12 items-center rounded-full bg-white/60 px-5 text-[15px] font-semibold text-charcoal ring-1 ring-[#0E1E4E]/15 transition-colors hover:bg-white">See the features</a>
            </div>
          </motion.div>
        </div>

        <motion.div initial={reduce ? false : { opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 1, delay: 0.2, ease }}>
          {/* The lens: one plan seen at three distances, one after the other */}
          <div className="relative aspect-[10/9] overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(14,30,78,.06),0_40px_80px_-40px_rgba(14,30,78,.5)] ring-1 ring-[#0E1E4E]/10 sm:aspect-[16/10] lg:aspect-[4/3] xl:aspect-[16/11]">
            <AnimatePresence initial={false}>
              <motion.div key={stage} className="absolute inset-0 bg-white" style={{ originX: ox, originY: oy }}
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.55 }} animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 2.4 }} transition={{ duration: 0.7, ease }}>
                <View />
              </motion.div>
            </AnimatePresence>
          </div>
          <div role="group" aria-label="Show" className="mx-auto mt-4 flex w-max gap-1 rounded-full bg-white/80 p-1 ring-1 ring-[#0E1E4E]/[.08] backdrop-blur lg:mx-0">
            {STAGES.map((s, k) => (
              <button key={s} type="button" aria-pressed={stage === k} onClick={() => { setStage(k); setHeld(true); }}
                className={cn('relative rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors', stage === k ? 'text-white' : 'text-muted hover:text-charcoal')}>
                {stage === k && <motion.span layoutId="lensTab" className="absolute inset-0 rounded-full bg-[#1466D8]" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                <span className="relative">{s}</span>
              </button>
            ))}
          </div>
        </motion.div>
      </div>
      <div hidden><img src="/shots/planner-day.webp" alt="" /></div>
    </section>
  );
}

/** A word of the headline with the soft blue marker behind it, which moves to the next word with the lens. */
function Marked({ active, children }) {
  return (
    <span className="relative inline-block">
      {active && <motion.span layoutId="heroMark" className="absolute -inset-x-[0.1em] bottom-[0.04em] top-[0.14em] -z-10 rounded-[0.16em] bg-[#DCE6FA]" transition={{ type: 'spring', stiffness: 260, damping: 30 }} aria-hidden="true" />}
      <span className={cn('transition-colors duration-500', active && 'text-[#1466D8]')}>{children}</span>
    </span>
  );
}

// ---- 2. Who it is for ------------------------------------------------------------------------------------------

const PEOPLE = [
  { who: 'Students', img: '/images/student.webp', pos: 'object-[38%_center]', card: '/shots/goal-school.webp', line: 'Lectures, revision, exams. One plan.',
    alt: 'A goal in Daylo: Pass my final exams with a First Class, with its steps and progress.' },
  { who: 'Working people', img: '/images/office.jpg', pos: 'object-[72%_center]', card: '/shots/goal-work.webp', line: 'Your job, a side business and savings, all moving.',
    alt: 'A goal in Daylo: Launch my catering side business, with its steps and progress.' },
  { who: 'Faith and family', img: '/images/family.jpg', pos: 'object-[55%_center]', card: '/shots/goal-church.webp', line: 'Church, family and rest get their time too.',
    alt: 'A goal in Daylo: Lead the youth choir rehearsal, with its steps and progress.' },
];
const PEOPLE_MS = 5000;

function People() {
  const reduce = useReducedMotion();
  const box = useRef(null);
  const inView = useInView(box, { amount: 0.4 });
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const play = inView && !reduce && !held;
  useTicker(play, PEOPLE_MS, () => setI((n) => (n + 1) % PEOPLE.length));
  const p = PEOPLE[i];
  const pick = (n) => { setI(n); setHeld(true); };
  const onKey = (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const n = (i + d + PEOPLE.length) % PEOPLE.length;
    pick(n);
    document.getElementById(`who-${n}`)?.focus();
  };
  return (
    <section aria-labelledby="peopleTitle" className="relative overflow-hidden bg-white py-20 md:py-28">
      <div ref={box} className={cn(wrap, 'grid items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16')}>
        <div>
          <Reveal><h2 id="peopleTitle" className={h2}>Made for full lives.</h2></Reveal>
          <Reveal delay={0.08} role="tablist" aria-label="Who uses it" aria-orientation="vertical" onKeyDown={onKey} className="mt-8 border-t border-oat">
            {PEOPLE.map((x, n) => (
              <button key={x.who} id={`who-${n}`} type="button" role="tab" aria-selected={i === n} aria-controls="whoPanel" tabIndex={i === n ? 0 : -1} onClick={() => pick(n)}
                className="relative block w-full border-b border-oat py-5 text-left">
                <span className={cn('flex items-center justify-between font-display text-2xl font-[800] tracking-[-0.025em] transition-colors sm:text-[1.9rem]', i === n ? 'text-charcoal' : 'text-faint hover:text-charcoal')}>
                  {x.who}
                  <ArrowRight className={cn('h-5 w-5 transition-all duration-300', i === n ? 'translate-x-0 text-[#1466D8] opacity-100' : '-translate-x-2 opacity-0')} aria-hidden="true" />
                </span>
                <AnimatePresence initial={false}>
                  {i === n && (
                    <motion.span className="block overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease }}>
                      <span className="block pt-2 text-[16px] text-muted">{x.line}</span>
                    </motion.span>
                  )}
                </AnimatePresence>
                {i === n && (
                  <motion.span key={`${n}-${play}`} className="absolute -bottom-px left-0 h-[2px] w-full origin-left bg-[#1466D8]" aria-hidden="true"
                    initial={{ scaleX: play ? 0 : 1 }} animate={{ scaleX: 1 }} transition={{ duration: play ? PEOPLE_MS / 1000 : 0, ease: 'linear' }} />
                )}
              </button>
            ))}
          </Reveal>
        </div>

        <Reveal delay={0.12} id="whoPanel" role="tabpanel" aria-labelledby={`who-${i}`} className="relative pb-16 sm:pb-10 lg:pb-0">
          <div className="relative ml-auto aspect-[4/5] w-[88%] sm:aspect-[5/4] lg:aspect-[4/5] overflow-hidden rounded-[28px] bg-[#EAF0FC] sm:w-[78%]">
            <AnimatePresence initial={false}>
              <motion.img key={p.img} src={p.img} alt="" className={cn('absolute inset-0 h-full w-full object-cover', p.pos)}
                initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9, ease }} />
            </AnimatePresence>
          </div>
          {/* That person's goal, as it looks in the app */}
          <div className="absolute bottom-0 left-0 w-[70%] max-w-[400px] sm:w-[58%]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.img key={p.card} src={p.card} alt={p.alt} loading="lazy" className="block h-auto w-full rounded-[18px]"
                style={{ filter: 'drop-shadow(0 24px 34px rgba(14,30,78,.25))' }}
                initial={{ opacity: 0, y: 40, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.55, ease }} />
            </AnimatePresence>
          </div>
          <div hidden>{PEOPLE.map((x) => <img key={x.img} src={x.img} alt="" loading="lazy" />)}{PEOPLE.map((x) => <img key={x.card} src={x.card} alt="" loading="lazy" />)}</div>
        </Reveal>
      </div>
    </section>
  );
}

// ---- 3. How it works: four steps from a goal to today ---------------------------------------------------------------

const STEPS = [
  { title: 'Write a goal', body: 'For a week, a month or a year.', img: '/shots/newgoal.webp', w: 576, h: 828, card: true,
    alt: 'The New goal form: a goal for this week, Get my driving licence, with three plans and a finish date.' },
  { title: 'Break it into steps', body: 'Each step you tick fills the bar.', img: '/shots/goal-work.webp', w: 588, h: 567, card: true,
    alt: 'A goal, Launch my catering side business: 2 of 6 plans done, with the rest listed.' },
  { title: 'Plan your week', body: 'Put the steps on the days you are free.', img: '/shots/planner-week.webp', m: '/shots/m-week.webp', mPos: 'max-md:object-[center_64%]',
    alt: "The planner on Week: the seven days with today highlighted, and this week's goals with their steps." },
  { title: 'Finish today', body: 'Your day, hour by hour.', img: '/shots/planner-day.webp', m: '/shots/m-day.webp', mPos: 'max-md:object-[center_80%]',
    alt: 'The planner on Day: plans laid out by the hour with a red line at the current time.' },
];

function StepPicture({ s }) {
  if (s.card) {
    return (
      <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-[#E4EBF8] ring-1 ring-[#0E1E4E]/[.06]">
        <img src={s.img} alt={s.alt} width={s.w} height={s.h} loading="lazy" className="absolute inset-0 m-auto block h-auto max-h-[86%] w-auto max-w-[88%] rounded-[14px]" style={{ filter: 'drop-shadow(0 18px 26px rgba(14,30,78,.22))' }} />
      </div>
    );
  }
  return (
    <div className="aspect-[4/3] overflow-hidden rounded-[18px] bg-white ring-1 ring-[#0E1E4E]/10">
      <picture>
        <source media="(max-width: 767px)" srcSet={s.m} />
        <img src={s.img} alt={s.alt} width="1184" height="740" loading="lazy" className={cn('h-full w-full object-cover object-left-top', s.mPos)} />
      </picture>
    </div>
  );
}

function How() {
  return (
    <section id="how" aria-labelledby="howTitle" className="canvas scroll-mt-16 py-20 md:py-28">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <h2 id="howTitle" className={h2}>From a goal to <span className="whitespace-nowrap"><Underlined>today</Underlined>,</span> in four steps.</h2>
        </Reveal>
        <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 0.08}>
              <StepPicture s={s} />
              <p className="mt-5 flex items-center gap-2.5 font-display text-xl font-[800] tracking-[-0.02em] text-charcoal">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#1466D8] text-[13px] text-white">{i + 1}</span>{s.title}
              </p>
              <p className="mt-1.5 text-[15px] text-muted">{s.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ---- 4. Every feature, one at a time ------------------------------------------------------------------------------

const FEATURES = [
  { id: 'goals', name: 'Goal books', Icon: BookMarked, line: 'Every goal, kept like a book.', where: 'Goals',
    chips: ['Weekly, monthly, yearly', 'Missed? Try again', 'Your journal inside'], d: '/shots/goals-book.webp', m: '/shots/m-book.webp',
    alt: 'The Monthly goals book open: contents on the left, this month with each goal, its steps and a Reached or In progress stamp on the right.' },
  { id: 'vision', name: 'Vision board', Icon: Telescope, line: 'Your year, in pictures.', where: 'Vision board',
    chips: ['A photo for each area', 'Your own quote', 'Wheel of life'], d: '/shots/vision.webp', m: '/shots/m-vision.webp',
    alt: 'A 2026 vision board: the line This is my year, the word Discipline, and a photo for School, Work, Spiritual, Family and Personal.' },
  { id: 'projects', name: 'Projects', Icon: FolderKanban, line: 'Each project in its own folder.', where: 'Projects',
    chips: ['Your colour and sticker', 'Board and milestones', 'A ready-made page'], d: '/shots/folders.webp', m: '/shots/m-folders.webp',
    alt: 'Projects as folders, each in its own colour with a sticker, the first tasks peeking out, progress and days left.' },
  { id: 'calendar', name: 'Calendar & events', Icon: CalendarDays, line: 'Events, plans and deadlines together.', where: 'Calendar & events',
    chips: ['Year down to the hour', 'Reminders', 'Photos on events'], d: '/shots/calendar.webp', m: '/shots/m-calendar.webp',
    alt: "The calendar's week view: lectures, plans and habits placed by the hour, with a red line at the time now." },
  { id: 'habits', name: 'Habits', Icon: Flame, line: 'Small things, done often.', where: 'Habits',
    chips: ['One-tap tick', 'Streaks', 'Doses through the day'], d: '/shots/habits.webp', m: '/shots/m-habits.webp',
    alt: 'Habits: today\u2019s check-ins, a 9-day streak for drinking water and twelve weeks of check-ins.' },
  { id: 'pages', name: 'Pages', Icon: FileText, line: 'Notes, right next to your goals.', where: 'Pages',
    chips: ['Type / for blocks', 'Templates', 'Saves as you type'], d: '/shots/pages.webp', m: '/shots/m-pages.webp',
    alt: 'A page called Data structures with headings, a list, a toggle and code, beside the list of pages.' },
  { id: 'money', name: 'Money', Icon: Wallet, line: 'Know where your money goes.', where: 'Dashboard › My dashboards',
    chips: ['Accounts and budgets', 'Savings goals', 'Typed in by you'], d: '/shots/money.webp', m: '/shots/m-money.webp',
    alt: 'The Money dashboard: accounts, this month in and out, spending by category and budgets.' },
  { id: 'content', name: 'Content', Icon: Clapperboard, line: 'Plan your posts.', where: 'Content',
    chips: ['Idea to posted', 'Scripts and captions', 'See what worked'], d: '/shots/content.webp', m: '/shots/m-content.webp',
    alt: 'The content planner as a board: ideas, writing, making, ready and posted.' },
  { id: 'journal', name: 'Journal', Icon: NotebookPen, line: 'Look back, go further.', where: 'Journal',
    chips: ['A line a day', 'Your mood', 'Goal reflections'], d: '/shots/journal.webp', m: '/shots/m-journal.webp',
    alt: 'The journal: entries by date, each with a mood.' },
  { id: 'partners', name: 'Partners', Icon: Users, line: 'Someone in your corner.', where: 'Partners',
    chips: ['Chat and cheer', 'Weekly challenge', 'You choose what they see'], d: '/shots/partners.webp', m: '/shots/m-partners.webp',
    alt: "Partners: chatting with Kofi and this week's challenge, 11 plans done against 9." },
];
const FEATURE_MS = 6000;

function Tour() {
  const reduce = useReducedMotion();
  const box = useRef(null);
  const inView = useInView(box, { amount: 0.35 });
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const play = inView && !reduce && !held;
  useTicker(play, FEATURE_MS, () => setI((n) => (n + 1) % FEATURES.length));
  const f = FEATURES[i];
  const pick = (n) => { setI(n); setHeld(true); };
  const tab = (x, n, small) => (
    <button key={x.id} type="button" role="tab" aria-selected={i === n} aria-controls="featurePanel" onClick={() => pick(n)}
      className={small
        ? cn('flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-center text-[11px] font-semibold leading-tight transition-colors', i === n ? 'bg-[#1466D8] text-white' : 'bg-[#EAF0FC] text-[#0E1E4E]')
        : cn('relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-semibold transition-colors', i === n ? 'bg-[#EAF0FC] text-charcoal' : 'text-muted hover:text-charcoal')}>
      <x.Icon className={cn(small ? 'h-5 w-5' : 'h-[18px] w-[18px]', !small && i === n && 'text-[#1466D8]')} aria-hidden="true" />
      <span>{x.name}</span>
      {!small && i === n && (
        <motion.span key={`${n}-${play}`} className="absolute bottom-0 left-3 right-3 h-[2px] origin-left rounded bg-[#1466D8]" aria-hidden="true"
          initial={{ scaleX: play ? 0 : 1 }} animate={{ scaleX: 1 }} transition={{ duration: play ? FEATURE_MS / 1000 : 0, ease: 'linear' }} />
      )}
    </button>
  );

  return (
    <section id="features" aria-labelledby="featuresTitle" className="scroll-mt-16 bg-white py-20 md:py-28">
      <div ref={box} className={wrap}>
        <Reveal className="max-w-3xl">
          <h2 id="featuresTitle" className={h2}>Everything in <Underlined>one place</Underlined>.</h2>
          <p className={cn(lead, 'mt-4')}>Tap a feature to see it.</p>
        </Reveal>
        <div className="mt-10 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
          <div role="tablist" aria-label="Features" className="grid grid-cols-5 gap-1.5 lg:hidden">{FEATURES.map((x, n) => tab(x, n, true))}</div>
          <div role="tablist" aria-label="Features" aria-orientation="vertical" className="hidden space-y-1 lg:block">{FEATURES.map((x, n) => tab(x, n, false))}</div>
          <div id="featurePanel" role="tabpanel" aria-live="polite" className="mt-8 lg:mt-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={f.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4, ease }}>
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                  <div>
                    <h3 className="font-display text-[1.9rem] font-[800] leading-tight tracking-[-0.03em] text-charcoal sm:text-4xl">{f.name}</h3>
                    <p className="mt-1 text-lg text-muted">{f.line}</p>
                  </div>
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-[#0E1E4E] px-3 py-1.5 text-xs font-semibold text-white">
                    <span className="text-white/60">Find it:</span>{f.where}
                  </p>
                </div>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {f.chips.map((c) => (
                    <li key={c} className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF0FC] px-3 py-1.5 text-sm font-semibold text-[#0E1E4E]">
                      <Check className="h-3.5 w-3.5 text-[#1466D8]" strokeWidth={3} aria-hidden="true" />{c}
                    </li>
                  ))}
                </ul>
                <Shot d={f.d} m={f.m} alt={f.alt} className="mt-7" />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- 5. Your day: the moments it helps ------------------------------------------------------------------------------

const MOMENTS = [
  { at: '6:30', name: 'Morning', title: 'Your day is ready.', body: "Today's plans, on your phone.", kind: 'phone', img: '/shots/phone.webp',
    alt: `${APP_NAME} on a phone in the morning: good morning, the week at 57% and today's plans.` },
  { at: '9:40', name: 'What now?', title: '"What should I do now?"', body: 'Say your time and energy. Get one step.', kind: 'card', img: '/shots/next.webp', w: 544, h: 524,
    alt: 'What should I do now: 48 minutes before the next lecture, so do this next: meet Dr. Owusu about the project chapter.' },
  { at: '10:15', name: 'Focus', title: 'Start it. Stay with it.', body: 'A timer while you work.', kind: 'card', img: '/shots/focus.webp', w: 352, h: 139,
    alt: 'The focus timer with buttons for I finished, five more minutes and stop.' },
  { at: '13:10', name: 'Catch up', title: 'Something slipped? No guilt.', body: 'Move it, or let it go.', kind: 'phone', img: '/shots/phone-catchup.webp',
    alt: 'Catch up: two things slipped, with buttons to mark them done, move them or let them go.' },
  { at: '21:30', name: 'Wind down', title: 'Close the day.', body: 'Two minutes: done, moved, one line.', kind: 'browser', img: '/shots/winddown.webp',
    alt: "Reviewing the day: what was finished and what was not." },
];
const MOMENT_MS = 4500;

function MomentMedia({ m }) {
  if (m.kind === 'phone') return <PhoneFrame src={m.img} alt={m.alt} className="mx-auto w-[60%] max-w-[250px]" />;
  if (m.kind === 'browser') return <Screen src={m.img} alt={m.alt} />;
  return (
    <div className="grid place-items-center rounded-[22px] bg-[#EAF0FC] px-6 py-10 sm:px-10">
      <img src={m.img} alt={m.alt} width={m.w} height={m.h} loading="lazy" className="block h-auto w-full max-w-[420px] rounded-2xl" style={{ filter: 'drop-shadow(0 20px 28px rgba(14,30,78,.22))' }} />
    </div>
  );
}

function Moments() {
  const reduce = useReducedMotion();
  const box = useRef(null);
  const inView = useInView(box, { amount: 0.35 });
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  useTicker(inView && !reduce && !held, MOMENT_MS, () => setI((n) => (n + 1) % MOMENTS.length));
  const m = MOMENTS[i];
  return (
    <section id="day" aria-labelledby="dayTitle" className="canvas scroll-mt-16 py-20 md:py-28">
      <div ref={box} className={wrap}>
        <Reveal className="max-w-2xl">
          <h2 id="dayTitle" className={h2}>There for the <Underlined>whole day</Underlined>.</h2>
        </Reveal>
        <div role="tablist" aria-label="Moments in the day" className="mt-10 grid grid-cols-5 gap-1.5 sm:gap-2">
          {MOMENTS.map((x, n) => (
            <button key={x.at} type="button" role="tab" aria-selected={i === n} aria-controls="momentPanel" onClick={() => { setI(n); setHeld(true); }}
              className={cn('rounded-xl border-t-[3px] px-1.5 py-2 text-left text-[11px] font-semibold leading-tight transition-colors sm:px-3 sm:text-sm',
                i === n ? 'border-[#1466D8] bg-[#1466D8] text-white' : 'border-[#1466D8]/40 bg-white text-[#0E1E4E] hover:bg-[#EAF0FC]')}>
              <span className="block tabular-nums opacity-75">{x.at}</span>{x.name}
            </button>
          ))}
        </div>
        <div id="momentPanel" role="tabpanel" aria-live="polite" className="mt-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={m.at} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4, ease }}
              className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
              <div>
                <h3 className="font-display text-[1.9rem] font-[800] leading-tight tracking-[-0.03em] text-charcoal sm:text-4xl">{m.title}</h3>
                <p className="mt-2 text-lg text-muted">{m.body}</p>
              </div>
              <MomentMedia m={m} />
            </motion.div>
          </AnimatePresence>
          <div hidden>{MOMENTS.map((x) => <img key={x.img} src={x.img} alt="" loading="lazy" />)}</div>
        </div>
      </div>
    </section>
  );
}

// ---- 6. Find your way: where everything is ----------------------------------------------------------------------

const MENU = [
  [LayoutDashboard, 'Dashboard', 'Your day at a glance'],
  [ClipboardList, 'Planner', 'Day, week, month, year'],
  [BookMarked, 'Goals', 'Your goal books'],
  [CalendarDays, 'Calendar & events', 'Events and reminders'],
  [Telescope, 'Vision board', 'Your year in photos'],
  [FolderKanban, 'Projects', 'A folder for each'],
  [FileText, 'Pages', 'Notes and documents'],
  [NotebookPen, 'Journal', 'Write and reflect'],
  [Users, 'Partners', 'Friends who cheer you on'],
  [Flame, 'Habits', 'Daily streaks'],
  [Clapperboard, 'Content', 'Plan your posts'],
  [LifeBuoy, 'Catch up', 'What slipped'],
  [Tags, 'Categories', 'Your areas of life'],
  [BarChart3, 'History & Analytics', 'Points, medals, charts'],
  [Settings, 'Settings', 'Colours and reminders'],
];
const PHONE_BAR = [[LayoutDashboard, 'Home'], [ClipboardList, 'Planner'], [BookMarked, 'Goals'], [FolderKanban, 'Projects'], [NotebookPen, 'Journal'], [Users, 'Partners'], [Ellipsis, 'More']];
const TIPS = [
  [Plus, 'New goal', 'Top right, on every page.'],
  [Command, 'Ctrl K', 'Finds anything.'],
  [Wallet, 'Money', 'Dashboard › My dashboards.'],
];

function FindYourWay() {
  return (
    <section id="find" aria-labelledby="findTitle" className="scroll-mt-16 bg-white py-20 md:py-28">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <h2 id="findTitle" className={h2}>Find your way <Underlined>in seconds</Underlined>.</h2>
        </Reveal>
        <div className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-10">
          <Reveal className="order-2 lg:order-1 rounded-[24px] bg-[#F3F6FB] p-4 ring-1 ring-[#0E1E4E]/[.06] sm:p-6">
            <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#1466D8]">On a laptop: the menu on the left</p>
            <ul className="mt-4 grid gap-1 rounded-2xl bg-white p-2 shadow-[0_20px_40px_-28px_rgba(14,30,78,.5)] ring-1 ring-[#0E1E4E]/[.06] sm:grid-cols-2">
              {MENU.map(([Icon, name, hint]) => (
                <li key={name} className="flex min-w-0 items-center gap-3 rounded-xl px-2.5 py-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#EAF0FC] text-[#1466D8]"><Icon className="h-4 w-4" aria-hidden="true" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-charcoal">{name}</span>
                    <span className="block truncate text-xs text-muted">{hint}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Reveal>
          <div className="order-1 grid content-start gap-8 lg:order-2">
            <Reveal delay={0.08} className="rounded-[24px] bg-[#F3F6FB] p-4 ring-1 ring-[#0E1E4E]/[.06] sm:p-6">
              <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#1466D8]">On a phone: the bar at the bottom</p>
              <ul className="mt-4 grid grid-cols-7 rounded-2xl bg-white px-1 py-2 shadow-[0_20px_40px_-28px_rgba(14,30,78,.5)] ring-1 ring-[#0E1E4E]/[.06]">
                {PHONE_BAR.map(([Icon, name]) => (
                  <li key={name} className={cn('flex flex-col items-center gap-1 text-[10px] font-semibold sm:text-[11px]', name === 'More' ? 'text-[#1466D8]' : 'text-muted')}>
                    <Icon className="h-5 w-5" aria-hidden="true" />{name}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-muted"><strong className="font-semibold text-charcoal">More</strong> holds the rest: Vision board, Pages, Habits, Calendar…</p>
            </Reveal>
            <Reveal delay={0.12} as="ul" className="grid gap-3">
              {TIPS.map(([Icon, t, b]) => (
                <li key={t} className="flex items-center gap-3 rounded-2xl bg-[#0E1E4E] px-4 py-3 text-white">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10"><Icon className="h-4 w-4" aria-hidden="true" /></span>
                  <p className="text-sm"><strong className="font-semibold">{t}</strong> <span className="text-white/70">{b}</span></p>
                </li>
              ))}
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- 7. Progress you can see -----------------------------------------------------------------------------------

function Progress() {
  const items = [
    [<StreakFlame key="f" burning={false} className="h-5 w-5" />, 'Streaks', 'Days in a row.'],
    [<Medal key="m" metal="gold" className="h-6 w-6" />, 'Medals', 'For your best weeks.'],
    [<span key="l" className="font-display text-[13px] font-[800] text-[#1466D8]">Lv</span>, 'Levels', 'Every step earns points.'],
    [<span key="c" className="font-display text-[13px] font-[800] text-[#1466D8]">%</span>, 'Areas', 'See where time goes.'],
  ];
  return (
    <section id="progress" aria-labelledby="progressTitle" className="canvas scroll-mt-16 py-20 md:py-28">
      <div className={cn(wrap, 'grid items-center gap-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]')}>
        <Reveal className="order-2 lg:order-1">
          <Shot d="/shots/history.webp" m="/shots/m-history.webp" alt="History and analytics: level 4, points, perfect days, weekly medals and progress by category." />
        </Reveal>
        <Reveal className="order-1 lg:order-2">
          <h2 id="progressTitle" className={h2}>Watch the effort add up.</h2>
          <dl className="mt-8 grid grid-cols-2 gap-5">
            {items.map(([icon, t, b]) => (
              <div key={t}>
                <dt className="flex items-center gap-2.5 font-display text-lg font-[800] text-charcoal"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white">{icon}</span>{t}</dt>
                <dd className="mt-1.5 text-[15px] text-muted">{b}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}

// ---- 8. Make it yours ------------------------------------------------------------------------------------------

const LOOKS = [
  { id: 'blue', name: 'Navy', swatch: '#1E4EA0', img: '/shots/dashboard.webp', m: '/shots/phone.webp' },
  { id: 'pink', name: 'Pink', swatch: '#D5296E', img: '/shots/look-pink-light.webp', m: '/shots/m-look-pink-light.webp' },
  { id: 'teal', name: 'Teal', swatch: '#0F7D8A', img: '/shots/look-teal-light.webp', m: '/shots/m-look-teal-light.webp' },
  { id: 'purple', name: 'Purple', swatch: '#7045D3', img: '/shots/look-purple-light.webp', m: '/shots/m-look-purple-light.webp' },
  { id: 'green', name: 'Green', swatch: '#268245', img: '/shots/look-green-light.webp', m: '/shots/m-look-green-light.webp' },
  { id: 'dark', name: 'Dark', swatch: '#1B2130', img: '/shots/look-blue-dark.webp', m: '/shots/m-look-blue-dark.webp' },
];

function Yours() {
  const [look, setLook] = useState(LOOKS[0]);
  return (
    <section id="yours" aria-labelledby="yoursTitle" className="scroll-mt-16 bg-white py-20 md:py-28">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <h2 id="yoursTitle" className={h2}>Your planner, <Underlined>your colours</Underlined>.</h2>
          <p className={cn(lead, 'mt-4')}>20 colour themes. Light or dark. Try one:</p>
        </Reveal>
        <Reveal delay={0.1} className="mt-7">
          <div role="group" aria-label="Show the app in a colour" className="flex flex-wrap gap-2">
            {LOOKS.map((l) => (
              <button key={l.id} type="button" aria-pressed={look.id === l.id} onClick={() => setLook(l)}
                className={cn('inline-flex h-11 items-center gap-2.5 rounded-full pl-2 pr-4 text-sm font-semibold transition-all',
                  look.id === l.id ? 'bg-white text-charcoal shadow-md ring-2 ring-[#0E1E4E]' : 'bg-[#F3F6FB] text-muted ring-1 ring-[#0E1E4E]/10 hover:text-charcoal')}>
                <span className="grid h-7 w-7 place-items-center rounded-full text-white" style={{ background: l.swatch }}>
                  {l.id === 'dark' ? <Moon className="h-3.5 w-3.5" aria-hidden="true" /> : look.id === l.id && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />}
                </span>
                {l.name}
              </button>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.15} className="mt-8">
          <div className="mx-auto w-[64%] max-w-[260px] rounded-[2.1rem] bg-[#0E1E4E] p-[6px] shadow-[0_30px_60px_-24px_rgba(14,30,78,.6)] md:hidden">
            <div className="relative aspect-[390/844] overflow-hidden rounded-[1.7rem] bg-white">
              <AnimatePresence initial={false}>
                <motion.img key={look.m} src={look.m} width="390" height="844" loading="lazy"
                  alt={`The ${APP_NAME} home screen in ${look.name === 'Dark' ? 'dark mode' : look.name.toLowerCase()}.`}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}
                  className="absolute inset-0 h-full w-full object-cover object-top" />
              </AnimatePresence>
            </div>
          </div>
          <Screen className="hidden md:block">
            <div className="relative aspect-[16/10] bg-white">
              <AnimatePresence initial={false}>
                <motion.img key={look.img} src={look.img} width="1280" height="800" loading="lazy"
                  alt={`The ${APP_NAME} dashboard in ${look.name === 'Dark' ? 'dark mode' : look.name.toLowerCase()}.`}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}
                  className="absolute inset-0 h-full w-full object-cover object-top" />
              </AnimatePresence>
            </div>
          </Screen>
        </Reveal>
        <div hidden>{LOOKS.slice(1).map((l) => <img key={l.id} src={l.img} alt="" loading="lazy" />)}</div>
      </div>
    </section>
  );
}

// ---- 9. Questions, and the way in --------------------------------------------------------------------------------

const FAQ = [
  ['Is it free?', `Yes. ${APP_NAME} is free.`],
  ['Does it work on my phone?', 'Yes. Any phone, tablet or computer. Add it to your home screen and it opens like an app.'],
  ['Who can see my goals?', 'Only you, until you share one with a partner.'],
  ['Do I need to download anything?', 'No. Open the website and sign up.'],
  ['How do I sign up?', 'With your email, or one tap with Google.'],
];

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" aria-labelledby="faqTitle" className="canvas scroll-mt-16 py-20 md:py-28">
      <div className={cn(wrap, 'grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-20')}>
        <Reveal>
          <h2 id="faqTitle" className={h2}>Questions</h2>
          <p className={cn(lead, 'mt-4')}>Anything else? <Link to="/contact" className="font-semibold text-charcoal underline decoration-[#1673F2] decoration-2 underline-offset-4 hover:text-[#1466D8]">Talk to us</Link>.</p>
        </Reveal>
        <Reveal as="ul" className="border-t border-oat">
          {FAQ.map(([q, a], n) => (
            <li key={q} className="border-b border-oat">
              <h3>
                <button type="button" aria-expanded={open === n} aria-controls={`faq${n}`} onClick={() => setOpen(open === n ? -1 : n)}
                  className="flex w-full items-center justify-between gap-6 rounded py-5 text-left font-display text-lg font-[700] text-charcoal">
                  {q}
                  <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors duration-300', open === n ? 'bg-[#1466D8] text-white' : 'bg-[#EAF0FC] text-[#1466D8]')}>
                    <Plus className={cn('h-4 w-4 transition-transform duration-300', open === n && 'rotate-45')} aria-hidden="true" />
                  </span>
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {open === n && (
                  <motion.div id={`faq${n}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                    <p className="pb-6 pr-12 text-pretty leading-relaxed text-muted">{a}</p>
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
    <section aria-labelledby="ctaTitle" className="canvas px-4 pb-20 sm:px-6 md:pb-28">
      <Reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[#0E1E4E]">
        <img src="/images/graduate.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[center_30%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E1E4E] via-[#0E1E4E]/85 to-[#1466D8]/25" />
        <div className="relative max-w-xl px-7 py-16 text-white sm:px-12 md:py-24">
          <h2 id="ctaTitle" className="font-display text-4xl font-[800] leading-[1.05] tracking-[-0.035em] sm:text-[3.4rem]">Your goals deserve a plan.</h2>
          <p className="mt-4 text-lg text-white/90">Free. Start with one goal.</p>
          <Link to="/start" className="group mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-[#0E1E4E] transition-colors hover:bg-[#EAF0FC]">
            Start planning<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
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
        <People />
        <How />
        <Tour />
        <Moments />
        <FindYourWay />
        <Progress />
        <Yours />
        <Faq />
        <Closing />
      </PublicLayout>
    </MotionConfig>
  );
}
