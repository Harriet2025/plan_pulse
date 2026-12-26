import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useInView, useMotionValueEvent, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, Moon, Plus } from 'lucide-react';
import { Link } from '../../lib/route';
import { APP_NAME } from '../../lib/brand';
import { cn } from '../../lib/utils';
import { Medal, StreakFlame } from '../ui';
import PublicLayout from './PublicLayout';

// The home page for visitors. Every picture of the app is a real screenshot of Daylo, taken with sample data by
// scripts/shots/take.mjs (public/shots/), so what people see here is what they get after signing up.

const wrap = 'mx-auto w-full max-w-6xl px-5 sm:px-6';
const h2 = 'font-display text-[2.15rem] font-[800] leading-[1.06] tracking-[-0.035em] text-charcoal text-balance sm:text-5xl';
const lead = 'text-pretty text-lg leading-relaxed text-muted';
const ease = [0.22, 1, 0.36, 1];

/** Rises into place the first time it scrolls into view. */
function Reveal({ as = 'div', delay = 0, y = 22, className, children, ...rest }) {
  const M = motion[as];
  return (
    <M initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -12% 0px' }}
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

/** A screenshot of the app: just the screen, with soft edges. */
function Screen({ src, alt, className, w = 1184, h = 740, children }) {
  return (
    <div className={cn('overflow-hidden rounded-[18px] bg-white ring-1 ring-[#0E1E4E]/10 shadow-[0_1px_2px_rgba(14,30,78,.06),0_30px_60px_-30px_rgba(14,30,78,.45)]', className)}>
      {children ?? <img src={src} alt={alt} width={w} height={h} loading="lazy" decoding="async" className="block h-auto w-full" />}
    </div>
  );
}

/** A screenshot taken on a phone, in a navy phone body. */
function PhoneFrame({ src, alt, className }) {
  return (
    <div className={cn('rounded-[2.1rem] bg-[#0E1E4E] p-[6px] shadow-[0_30px_60px_-24px_rgba(14,30,78,.6)]', className)}>
      <div className="overflow-hidden rounded-[1.7rem] bg-white">
        <img src={src} alt={alt} width="390" height="844" loading="lazy" decoding="async" className="block h-auto w-full" />
      </div>
    </div>
  );
}

const Tick = ({ light = false }) => (
  <span className={cn('mt-[3px] grid h-5 w-5 shrink-0 place-items-center rounded-full', light ? 'bg-[#1673F2] text-white' : 'bg-[#1466D8] text-white')}>
    <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
  </span>
);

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

// ---- 1. The first screen: scroll and it zooms from the year, into this week, into today ----------------------------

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
const STAGES = [
  { tab: 'Year', note: 'Six goals for 2026, from exams to savings.' },
  { tab: 'Week', note: 'This week: their steps, spread over the days you are free.' },
  { tab: 'Today', note: 'Today: five plans, hour by hour. Start with the first.' },
];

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

function Hero() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const [stage, setStage] = useState(0);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  useMotionValueEvent(p, 'change', (v) => { if (!reduce) setStage(v < 0.36 ? 0 : v < 0.68 ? 1 : 2); });
  // The year grows past November and fades; the week grows out of it, then past Wednesday into today
  const yearScale = useTransform(p, [0.2, 0.38], [1, 7]);
  const yearOpacity = useTransform(p, [0.26, 0.36], [1, 0]);
  const weekScale = useTransform(p, [0.22, 0.38, 0.54, 0.72], [0.14, 1, 1, 6]);
  const weekOpacity = useTransform(p, [0.24, 0.34, 0.6, 0.7], [0, 1, 1, 0]);
  const weekOriginX = useTransform(p, [0.44, 0.46], [(NOW_MONTH + 0.5) / 12, (TODAY_COL + 0.5) / 7]);
  const dayScale = useTransform(p, [0.54, 0.72], [0.16, 1]);
  const dayOpacity = useTransform(p, [0.58, 0.68], [0, 1]);
  const still = (k) => ({ opacity: stage === k ? 1 : 0, transition: 'opacity .5s' });
  const go = (k) => {
    if (reduce) { setStage(k); return; }
    const el = ref.current;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (el.offsetHeight - window.innerHeight) * [0.06, 0.48, 0.94][k], behavior: 'smooth' });
  };

  return (
    <section ref={ref} aria-labelledby="heroTitle" className={cn('canvas relative -mt-16', !reduce && 'h-[250vh] lg:h-[290vh]')}>
      <div className={cn('relative overflow-hidden', !reduce && 'sticky top-0 h-[100svh]')}>
        <div className="glow" aria-hidden="true" />
        <div className={cn(wrap, 'flex h-full flex-col justify-center gap-6 pb-6 pt-20 sm:gap-8 lg:grid lg:grid-cols-2 lg:items-center lg:gap-14 lg:pb-10 lg:pt-16', reduce && 'py-16')}>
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
              <p className="mt-4 max-w-md text-pretty text-[17px] leading-snug text-muted sm:mt-6 sm:text-xl">Write a goal. {APP_NAME} breaks it into steps and puts them in your day.</p>
              <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-7">
                <Link to="/start" className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#1466D8] px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(20,102,216,.8)] transition-colors hover:bg-[#0E1E4E]">
                  Start planning<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <a href="#how" className="hidden h-12 items-center rounded-full bg-white/60 px-5 text-[15px] font-semibold text-charcoal ring-1 ring-[#0E1E4E]/15 transition-colors hover:bg-white sm:inline-flex">See how it works</a>
              </div>
            </motion.div>
          </div>

          <motion.div initial={reduce ? false : { opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 1, delay: 0.2, ease }}>
            {/* The lens: one plan seen at three distances */}
            <div className="relative aspect-[10/9] overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(14,30,78,.06),0_40px_80px_-40px_rgba(14,30,78,.5)] ring-1 ring-[#0E1E4E]/10 sm:aspect-[4/3] xl:aspect-[16/11]">
              <motion.div className="absolute inset-0" style={reduce ? still(0) : { scale: yearScale, opacity: yearOpacity, originX: (NOW_MONTH + 0.5) / 12, originY: 0.55 }} aria-hidden={stage !== 0}>
                <YearView />
              </motion.div>
              <motion.div className="absolute inset-0" style={reduce ? still(1) : { scale: weekScale, opacity: weekOpacity, originX: weekOriginX, originY: 0.5 }} aria-hidden={stage !== 1}>
                <WeekView />
              </motion.div>
              <motion.div className="absolute inset-0" style={reduce ? still(2) : { scale: dayScale, opacity: dayOpacity, originX: (TODAY_COL + 0.5) / 7, originY: 0.5 }} aria-hidden={stage !== 2}>
                <img src="/shots/planner-day.webp" width="1184" height="740" decoding="async" className="h-full w-full object-cover object-left-top"
                  alt="The planner on Wednesday: plans laid out by the hour, with a red line at the current time." />
              </motion.div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div role="group" aria-label="Zoom to" className="flex gap-1 rounded-full bg-white/80 p-1 ring-1 ring-[#0E1E4E]/[.08] backdrop-blur">
                {STAGES.map((s, k) => (
                  <button key={s.tab} type="button" aria-pressed={stage === k} onClick={() => go(k)}
                    className={cn('relative rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors', stage === k ? 'text-white' : 'text-muted hover:text-charcoal')}>
                    {stage === k && <motion.span layoutId="lensTab" className="absolute inset-0 rounded-full bg-[#1466D8]" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                    <span className="relative">{s.tab}</span>
                  </button>
                ))}
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.p key={stage} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}
                  className="hidden min-h-[2.5rem] min-w-0 flex-1 text-sm leading-5 text-muted sm:block">{STAGES[stage].note}</motion.p>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/** A word of the headline with the soft blue marker behind it, which slides to the next word as the lens zooms. */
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
  { who: 'Students', img: '/images/student.webp', pos: 'object-[38%_center]', card: '/shots/goal-school.webp',
    line: 'Lectures, revision, past papers and the project chapter, in one plan that knows when your exams are.',
    alt: 'A goal in Daylo: Pass my final exams with a First Class, with its steps and progress.' },
  { who: 'Working people', img: '/images/office.jpg', pos: 'object-[72%_center]', card: '/shots/goal-work.webp',
    line: 'A full-time job and a side business, with the savings goal still moving every week.',
    alt: 'A goal in Daylo: Launch my catering side business, with its steps and progress.' },
  { who: 'Church and family', img: '/images/family.jpg', pos: 'object-[55%_center]', card: '/shots/goal-church.webp',
    line: 'Choir rehearsal, the Bible reading plan and time with the family get their place in the week too.',
    alt: 'A goal in Daylo: Lead the youth choir rehearsal, with its steps and progress.' },
];
const PEOPLE_MS = 6000;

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
    <section aria-labelledby="peopleTitle" className="relative overflow-hidden bg-white py-24 md:py-32">
      <div ref={box} className={cn(wrap, 'grid items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16')}>
        <div>
          <Reveal>
            <h2 id="peopleTitle" className={h2}>Made for full lives, not perfect ones.</h2>
          </Reveal>
          <Reveal delay={0.08} role="tablist" aria-label="Who uses it" aria-orientation="vertical" onKeyDown={onKey} className="mt-10 border-t border-oat">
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
                      <span className="block max-w-md pt-2 text-pretty text-[16px] leading-relaxed text-muted">{x.line}</span>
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
          <div className="relative ml-auto aspect-[4/5] w-[88%] overflow-hidden rounded-[28px] bg-[#EAF0FC] sm:w-[78%]">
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

// ---- 3. How it works: from a goal to today's plan ----------------------------------------------------------------

// `fit: 'card'` pictures (a form, one goal) sit whole on a tinted panel; the others are full screens
const STEPS = [
  { tab: 'Goal', title: 'Write down what you want.', img: '/shots/newgoal.webp', fit: 'card', w: 576, h: 828,
    body: 'For a week, a month or the whole year. Give it a deadline and list the plans that will get you there, one per line.',
    alt: 'The New goal form: a goal for this week, Get my driving licence, with three plans and a finish date.' },
  { tab: 'Category', title: 'Put it where it belongs.', img: '/shots/categories.webp', fit: 'screen',
    body: 'School, Work, Church, Family, Health, Finance and Personal are ready for you. Missing one? Make your own, like Catering business, in your own colour.',
    alt: 'Categories: making a new one called Catering business with a colour, above the built-in categories and their progress.' },
  { tab: 'Steps', title: 'Tick it off, step by step.', img: '/shots/goal-work.webp', fit: 'card', w: 588, h: 567,
    body: "Every plan you finish fills the goal's bar, so you always know how far along you are and what is next.",
    alt: 'A goal, Launch my catering side business: 2 of 6 plans done, with the rest listed.' },
  { tab: 'Week', title: 'Plan the week on Sunday.', img: '/shots/planner-week.webp', fit: 'screen',
    body: 'A short weekly planning ritual: choose the goals to focus on, then put their steps on the days you can do them.',
    alt: "The planner on Week: the seven days with today highlighted, and this week's goals with their steps." },
  { tab: 'Today', title: 'Know exactly what today holds.', img: '/shots/planner-day.webp', fit: 'screen',
    body: 'Your day, hour by hour: classes, work, the steps you planned, and how full the day is before you add more.',
    alt: 'The planner on Day: plans laid out by the hour with a red line at the current time, and how full the day is.' },
];

function StepPicture({ s, className }) {
  if (s.fit === 'screen') return <Screen src={s.img} alt={s.alt} className={className} />;
  return (
    <div className={cn('grid place-items-center rounded-[18px] bg-[#E4EBF8] px-6 py-8 ring-1 ring-[#0E1E4E]/[.06] sm:px-10', className)}>
      <img src={s.img} alt={s.alt} width={s.w} height={s.h} loading="lazy" className="block h-auto max-h-[420px] w-auto max-w-full rounded-[16px]" style={{ filter: 'drop-shadow(0 20px 30px rgba(14,30,78,.22))' }} />
    </div>
  );
}

function How() {
  const [active, setActive] = useState(0);
  const steps = useRef([]);
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.i)); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    steps.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);
  const s = STEPS[active];

  return (
    <section id="how" aria-labelledby="howTitle" className="canvas scroll-mt-16 py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <h2 id="howTitle" className={h2}>One goal, from <Underlined>this year</Underlined> down to today.</h2>
          <p className={cn(lead, 'mt-5')}>Big goals stall because they never make it into a normal day. {APP_NAME} carries each one down, step by step, until it's something you can do this afternoon.</p>
        </Reveal>

        <div className="mt-14 lg:grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.45fr)] lg:gap-14">
          <ol className="space-y-16 lg:space-y-0">
            {STEPS.map((z, i) => (
              <li key={z.tab} ref={(el) => { steps.current[i] = el; }} data-i={i} className="lg:flex lg:min-h-[72vh] lg:items-center">
                <div className={cn('transition-opacity duration-500', active === i ? 'lg:opacity-100' : 'lg:opacity-35')}>
                  <p className="flex items-center gap-3 text-sm font-semibold text-[#1466D8]">
                    <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#1466D8] font-display text-[13px] font-[800]">{i + 1}</span>{z.tab}
                  </p>
                  <h3 className="mt-4 font-display text-3xl font-[800] leading-tight tracking-[-0.03em] text-charcoal">{z.title}</h3>
                  <p className="mt-3 max-w-md text-pretty text-[17px] leading-relaxed text-muted">{z.body}</p>
                  <StepPicture s={z} className="mt-8 lg:hidden" />
                </div>
              </li>
            ))}
          </ol>
          <div className="hidden lg:block">
            <div className="sticky top-[calc(50vh-17rem)]">
              <div className="mb-4 inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-[#0E1E4E]/[.08]" aria-hidden="true">
                {STEPS.map((t, i) => (
                  <span key={t.tab} className={cn('relative rounded-full px-4 py-1.5 text-sm font-semibold transition-colors', active === i ? 'text-white' : 'text-muted')}>
                    {active === i && <motion.span layoutId="howTab" className="absolute inset-0 rounded-full bg-[#1466D8]" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                    <span className="relative">{t.tab}</span>
                  </span>
                ))}
              </div>
              <div className="relative aspect-[16/10]">
                <AnimatePresence initial={false}>
                  <motion.div key={s.img} className="absolute inset-0" initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.55, ease }}>
                    {s.fit === 'screen'
                      ? <Screen className="h-full"><img src={s.img} alt={s.alt} width="1184" height="740" className="h-full w-full object-cover object-top" /></Screen>
                      : <div className="relative h-full rounded-[18px] bg-[#E4EBF8] ring-1 ring-[#0E1E4E]/[.06]">
                          <img src={s.img} alt={s.alt} width={s.w} height={s.h} className="absolute inset-0 m-auto block h-[86%] w-auto max-w-[86%] rounded-[16px] object-contain" style={{ filter: 'drop-shadow(0 24px 34px rgba(14,30,78,.25))' }} />
                        </div>}
                  </motion.div>
                </AnimatePresence>
              </div>
              <div hidden>{STEPS.map((x) => <img key={x.img} src={x.img} alt="" loading="lazy" />)}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- 4. The moments it helps: a day in the planner's own day view --------------------------------------------------

const FIRST_HOUR = 6;
const LAST_HOUR = 23;
const HOUR_PX = 38;
const MOMENTS = [
  { at: '6:30', h: 6.5, len: 0.5, name: 'Morning plan', title: 'Your day is ready before you are.', kind: 'phone', img: '/shots/phone.webp',
    body: "Open it on your phone: today's plans, how far along the week is, and your streak. You can get the day's plan by email too.",
    alt: `${APP_NAME} on a phone in the morning: good morning, the week at 57% and today's plans.` },
  { at: '9:40', h: 9.67, len: 0.5, name: 'What should I do now?', title: '"What should I do now?"', kind: 'card', img: '/shots/next.webp', w: 544, h2: 524,
    body: 'Tell it how much time you have and how much energy. It picks the one step that fits, from the goal that matters most.',
    alt: 'What should I do now: 48 minutes before the next lecture, okay energy, so do this next: meet Dr. Owusu about the project chapter.' },
  { at: '10:15', h: 10.25, len: 0.75, name: 'Focus: project chapter', title: 'Start it, and stay with it.', kind: 'card', img: '/shots/focus.webp', w: 352, h2: 139,
    body: 'A focus timer waits in the corner while you work. When you finish, tick it off and the goal moves forward.',
    alt: 'The focus timer with buttons for I finished, five more minutes and stop.' },
  { at: '13:10', h: 13.17, len: 0.5, name: 'Catch up', title: 'Something slipped? No guilt.', kind: 'browser', img: '/shots/catchup.webp',
    body: "Catch up gathers what didn't happen. Move each one to tomorrow, the weekend or next week, or let it go. Every change can be undone.",
    alt: 'Catch up: two things slipped, with buttons to mark them done, move them or let them go.' },
  { at: '21:30', h: 21.5, len: 0.5, name: 'Wind down', title: 'Close the day in two minutes.', kind: 'browser', img: '/shots/winddown.webp',
    body: 'What got done, what moves to tomorrow, and a line for your journal. Then sleep.',
    alt: "Reviewing the day: what was finished and what was not, with the day's plans listed." },
];
const MOMENT_MS = 5200;
const yOf = (h) => (h - FIRST_HOUR) * HOUR_PX;

function MomentMedia({ m }) {
  if (m.kind === 'phone') return <PhoneFrame src={m.img} alt={m.alt} className="mx-auto w-[56%] max-w-[250px]" />;
  if (m.kind === 'browser') return <Screen src={m.img} alt={m.alt} />;
  return (
    <div className="grid place-items-center rounded-[22px] bg-[#EAF0FC] px-6 py-10 sm:px-10">
      <img src={m.img} alt={m.alt} width={m.w} height={m.h2} loading="lazy" className="block h-auto w-full max-w-[420px] rounded-2xl" style={{ filter: 'drop-shadow(0 20px 28px rgba(14,30,78,.22))' }} />
    </div>
  );
}

function Moments() {
  const reduce = useReducedMotion();
  const box = useRef(null);
  const inView = useInView(box, { amount: 0.35 });
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const play = inView && !reduce && !held;
  useTicker(play, MOMENT_MS, () => setI((n) => (n + 1) % MOMENTS.length));
  const m = MOMENTS[i];
  const pick = (n) => { setI(n); setHeld(true); };
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, k) => FIRST_HOUR + k);

  return (
    <section id="day" aria-labelledby="dayTitle" className="scroll-mt-16 py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-2xl">
          <h2 id="dayTitle" className={h2}>It shows up when the day <Underlined>gets real</Underlined>.</h2>
          <p className={cn(lead, 'mt-5')}>Ama's Wednesday, in {APP_NAME}'s own day view. Tap a moment to see what the app does there.</p>
        </Reveal>

        <div ref={box} className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-16">
          {/* The day, drawn like the planner: hours down the side, the moments as blocks, and a red line for now */}
          <Reveal className="rounded-[22px] border border-[#0E1E4E]/10 bg-[#FBF9F4] p-3 shadow-[0_1px_2px_rgba(14,30,78,.05)]">
            <div className="flex items-baseline justify-between px-2 pb-3 pt-1">
              <p className="font-display text-lg font-[800] text-charcoal">Wednesday</p>
              <p className="text-sm font-medium text-faint">11 November</p>
            </div>
            <div role="tablist" aria-label="Moments in the day" className="relative hidden lg:block" style={{ height: (LAST_HOUR - FIRST_HOUR) * HOUR_PX }}>
              {hours.map((h) => (
                <div key={h} className="absolute inset-x-0 flex items-start gap-2" style={{ top: yOf(h) }} aria-hidden="true">
                  <span className="w-10 shrink-0 -translate-y-1/2 pr-1 text-right text-[11px] font-medium tabular-nums text-faint">{h}:00</span>
                  <span className="h-px flex-1 bg-[#0E1E4E]/[.07]" />
                </div>
              ))}
              {MOMENTS.map((x, n) => (
                <button key={x.at} type="button" role="tab" aria-selected={i === n} aria-controls="momentPanel" onClick={() => pick(n)}
                  className={cn('absolute left-12 right-1 flex items-center gap-2 overflow-hidden rounded-lg border-l-[3px] px-2.5 text-left text-[12.5px] font-semibold transition-all duration-300',
                    i === n ? 'z-10 border-[#1466D8] bg-[#1466D8] text-white shadow-[0_8px_18px_-8px_rgba(20,102,216,.8)]' : 'border-[#1466D8] bg-[#EAF0FC] text-[#0E1E4E] hover:bg-[#DCE6FA]')}
                  style={{ top: yOf(x.h) + 1, height: Math.max(x.len * HOUR_PX - 2, 22) }}>
                  <span className="tabular-nums opacity-75">{x.at}</span><span className="truncate">{x.name}</span>
                </button>
              ))}
              <motion.div className="pointer-events-none absolute left-10 right-0 z-20 flex items-center" initial={false} animate={{ top: yOf(m.h) - 4 }}
                transition={{ type: 'spring', stiffness: 120, damping: 22 }} aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-[#D93A3A]" /><span className="h-[2px] flex-1 bg-[#D93A3A]" />
              </motion.div>
            </div>
            {/* On a phone, the same moments as a row of times */}
            <div role="tablist" aria-label="Moments in the day" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden">
              {MOMENTS.map((x, n) => (
                <button key={x.at} type="button" role="tab" aria-selected={i === n} aria-controls="momentPanel" onClick={() => pick(n)}
                  className={cn('shrink-0 rounded-xl border-l-[3px] border-[#1466D8] px-3 py-2 text-left text-[13px] font-semibold transition-colors', i === n ? 'bg-[#1466D8] text-white' : 'bg-[#EAF0FC] text-[#0E1E4E]')}>
                  <span className="block tabular-nums opacity-75">{x.at}</span>{x.name}
                </button>
              ))}
            </div>
          </Reveal>

          <div id="momentPanel" role="tabpanel" aria-live="polite" className="lg:pt-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={m.at} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.45, ease }}>
                <p className="font-display text-sm font-[800] tabular-nums tracking-wide text-[#1466D8]">{m.at}</p>
                <h3 className="mt-2 font-display text-[1.9rem] font-[800] leading-tight tracking-[-0.03em] text-charcoal sm:text-4xl">{m.title}</h3>
                <p className="mt-3 max-w-xl text-pretty text-[17px] leading-relaxed text-muted">{m.body}</p>
                <div className="mt-8"><MomentMedia m={m} /></div>
              </motion.div>
            </AnimatePresence>
            <div hidden>{MOMENTS.map((x) => <img key={x.img} src={x.img} alt="" loading="lazy" />)}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- 5. In the evening: the journal and reflections ----------------------------------------------------------------

function Evening() {
  const points = [
    ['A journal for every day', 'A few lines and a mood, kept on the date. Scroll back and see how far you have come.'],
    ['Reflect on each goal', 'How did it go? The ups, the downs, what helped and what you would do differently next time.'],
    ['Two minutes to close the day', 'See what got done, move the rest to tomorrow, and sleep with a clear head.'],
  ];
  return (
    <section id="journal" aria-labelledby="eveTitle" className="night scroll-mt-16 overflow-hidden py-24 md:py-32">
      <div className={cn(wrap, 'grid items-center gap-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16')}>
        <Reveal>
          <p className="flex items-center gap-2 text-sm font-semibold text-[#A9B8E8]"><Moon className="h-4 w-4" aria-hidden="true" />When the day is done</p>
          <h2 id="eveTitle" className="mt-4 font-display text-[2.15rem] font-[800] leading-[1.06] tracking-[-0.035em] text-white text-balance sm:text-5xl">
            Look back, so you can <Underlined>go further</Underlined>.
          </h2>
          <p className="mt-5 text-pretty text-lg leading-relaxed text-white/75">Planning is half of it. The other half is noticing what worked. {APP_NAME} gives you a quiet place to write it down.</p>
          <ul className="mt-9 space-y-5">
            {points.map(([t, b]) => (
              <li key={t} className="flex gap-3"><Tick light /><p className="text-[16px] leading-relaxed text-white/70"><strong className="font-semibold text-white">{t}.</strong> {b}</p></li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={0.1} className="relative pb-28 sm:pb-20 lg:pb-12">
          <Screen src="/shots/journal.webp" className="w-[92%] ring-white/10"
            alt="The journal: entries by date with a mood for each, including First catering order!" />
          <motion.img src="/shots/reflect.webp" width="576" height="828" loading="lazy"
            alt="Reflecting on Run 5 km without stopping: how it felt, how it went, the ups, the downs and lessons learnt."
            initial={{ opacity: 0, y: 60, rotate: 3 }} whileInView={{ opacity: 1, y: 0, rotate: 0 }} viewport={{ once: true, margin: '0px 0px -15% 0px' }} transition={{ duration: 0.9, delay: 0.25, ease }}
            className="absolute bottom-0 right-0 block h-auto w-[44%] max-w-[300px] rounded-[16px] shadow-[0_40px_60px_-20px_rgba(0,0,0,.55)]" />
        </Reveal>
      </div>
    </section>
  );
}

// ---- 6. Partners -----------------------------------------------------------------------------------------------

function Partners() {
  return (
    <section id="partners" aria-labelledby="partnersTitle" className="scroll-mt-16 overflow-hidden bg-white py-24 md:py-32">
      <div className={cn(wrap, 'grid items-center gap-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]')}>
        <Reveal>
          <h2 id="partnersTitle" className={h2}>Goals are easier with someone in your corner.</h2>
          <p className={cn(lead, 'mt-5')}>Invite a friend, a classmate or your spouse as an accountability partner. You see each other's progress, never each other's private plans.</p>
          <ul className="mt-8 space-y-4">
            {[
              ['Chat and cheer', 'Send a message or a quick cheer when they finish something.'],
              ['A weekly challenge', 'Who finishes more plans this week? The scoreboard keeps it friendly.'],
              ['Goals you share', 'Plan a goal together and see both of your parts move.'],
              ['You choose what they see', 'Nothing is shared until you share it, one goal at a time.'],
            ].map(([t, b]) => <li key={t} className="flex gap-3"><Tick /><p className="text-[16px] leading-relaxed text-muted"><strong className="font-semibold text-charcoal">{t}.</strong> {b}</p></li>)}
          </ul>
        </Reveal>
        <Reveal delay={0.1} className="relative">
          <div className="ml-auto w-[86%] overflow-hidden rounded-[24px]">
            <img src="/images/partners.webp" alt="Two friends studying together in a library." loading="lazy" className="aspect-[4/3] w-full object-cover object-[center_42%]" />
          </div>
          <Screen src="/shots/partners.webp" alt="Partners: chatting with Kofi, a 6-day chat streak, and this week's challenge, 11 plans done against 9."
            className="relative -mt-20 w-[88%] sm:-mt-28 lg:-ml-8" />
        </Reveal>
      </div>
    </section>
  );
}

// ---- Pages: the workspace -----------------------------------------------------------------------------------------

const PAGE_POINTS = [
  ['Pages inside pages', 'Keep a whole subject together: a course, a business, a project, with its notes inside it.'],
  ['Write the way you think', 'Type / for headings, numbered lists, to-dos, toggles and code. Select words to make them bold or a link.'],
  ['Start from a template', 'Study notes, meeting notes, a project plan, exam revision, a business idea. Change anything after.'],
  ['Find anything in a second', 'Ctrl K searches the names of your pages, the words inside them, your goals and every part of Daylo.'],
  ['Never lose a word', 'It saves as you type. If the internet drops, your changes wait on your device and save when you are back.'],
  ['Make it yours', 'Star your favourites, drag pages into order, switch to a clean Document view, or export a page as Markdown.'],
];

function PagesSection() {
  return (
    <section id="pages" aria-labelledby="pagesTitle" className="canvas scroll-mt-16 overflow-hidden py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#1466D8]">New · Pages</p>
          <h2 id="pagesTitle" className={cn(h2, 'mt-3')}>One place for everything you write, <Underlined>next to your goals</Underlined>.</h2>
          <p className={cn(lead, 'mt-5')}>Lecture notes, a project plan, a business idea, the recipe your mum taught you. Pages is a workspace inside Daylo, so your notes live beside the goals and plans they belong to.</p>
        </Reveal>
        <div className="mt-14 grid items-start gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <Reveal className="relative pb-10">
            <Screen src="/shots/pages.webp" alt="A Daylo page called Data structures: a big heading, bold and italic text, a link, a numbered list with a nested step, a folded toggle and a code block, beside the list of pages." />
            <img src="/shots/pages-find.webp" alt="Find anything: typing tree finds the Data structures page by a word inside it." loading="lazy" width="576" height="260"
              className="absolute -bottom-2 right-2 w-[62%] max-w-sm rounded-2xl shadow-[0_24px_60px_-20px_rgba(10,25,60,0.45)] ring-1 ring-black/5 sm:right-6" />
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="space-y-5">
              {PAGE_POINTS.map(([t, b]) => <li key={t} className="flex gap-3"><Tick /><p className="text-[16px] leading-relaxed text-muted"><strong className="font-semibold text-charcoal">{t}.</strong> {b}</p></li>)}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ---- Habits ---------------------------------------------------------------------------------------------------------

const HABIT_POINTS = [
  ['As often as you mean it', 'Every day, on the days you choose, or a number of times a week on any days you like.'],
  ['One tap to tick it off', 'From the Habits page or straight from your Dashboard. Forgot yesterday? Tap the day in your history.'],
  ['Streaks for each habit', 'Your current and best streak, in days, or in weeks for a few-times-a-week habit. Rest days never break it.'],
  ['See the pattern', 'Twelve weeks of check-ins at a glance, week-by-week bars, your last 30 days and milestones at 7, 30, 100 and 365.'],
  ['Part of your day, not another app', 'Habits sit in your day\u2019s plans, can remind you at a set time, earn points and keep your Daylo streak going.'],
];

function HabitsSection() {
  return (
    <section id="habits" aria-labelledby="habitsTitle" className="scroll-mt-16 overflow-hidden bg-white py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#1466D8]">New · Habits</p>
          <h2 id="habitsTitle" className={cn(h2, 'mt-3')}>Small things, done often, <Underlined>add up</Underlined>.</h2>
          <p className={cn(lead, 'mt-5')}>Drink water, read, pray, go to the gym three times a week. Add the habits you want to keep, tick them off as you go, and watch each one grow its own streak.</p>
        </Reveal>
        <div className="mt-14 grid items-start gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)]">
          <Reveal className="lg:order-last">
            <Screen src="/shots/habits.webp" alt="Daylo's Habits page: one of three habits done today, and for Drink 8 glasses of water a 9-day streak, a 16-day best, 90% over 30 days, a 12-week grid of check-ins and week-by-week bars." />
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="space-y-5">
              {HABIT_POINTS.map(([t, b]) => <li key={t} className="flex gap-3"><Tick /><p className="text-[16px] leading-relaxed text-muted"><strong className="font-semibold text-charcoal">{t}.</strong> {b}</p></li>)}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ---- Calendar -------------------------------------------------------------------------------------------------------

const CAL_POINTS = [
  ['Year, month, week or day', 'Zoom out to the whole year, or in to the hour. Press Y, M, W or D to switch, and the arrow keys to move.'],
  ['Everything in one place', 'Your events, day plans, habits and goal deadlines on one calendar, each in its own colour. Turn any of them off.'],
  ['Events that fit real life', 'Lectures every week, services every Sunday, birthdays every year, trips over several days, all-day or at a time.'],
  ['Click a time to add it', 'Click an empty slot in the week or day and the event starts right there. Overlaps sit side by side.'],
  ['A nudge before it starts', 'Choose a reminder from when it starts to a day before. Coming events also wait in your bell and on your Dashboard.'],
];

function CalendarSection() {
  return (
    <section id="calendar" aria-labelledby="calendarTitle" className="canvas scroll-mt-16 overflow-hidden py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#1466D8]">New · Calendar</p>
          <h2 id="calendarTitle" className={cn(h2, 'mt-3')}>Your whole year, <Underlined>down to the hour</Underlined>.</h2>
          <p className={cn(lead, 'mt-5')}>One calendar for the things you go to and the things you do. See how a busy week fits together, or step back and see the whole year at once.</p>
        </Reveal>
        <div className="mt-14 grid items-start gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <Reveal className="relative pb-10">
            <Screen src="/shots/calendar.webp" alt="Daylo's calendar in week view: lectures, a call and plans placed by the hour across the week, habits and goal deadlines in the all-day row, and a red line at the time now." />
            <Screen src="/shots/calendar-year.webp" alt="The same calendar in year view: twelve small months, with busier days shaded darker." className="absolute -bottom-2 right-2 w-[52%] max-w-sm sm:right-6" />
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="space-y-5">
              {CAL_POINTS.map(([t, b]) => <li key={t} className="flex gap-3"><Tick /><p className="text-[16px] leading-relaxed text-muted"><strong className="font-semibold text-charcoal">{t}.</strong> {b}</p></li>)}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ---- Projects -------------------------------------------------------------------------------------------------------

const PROJECT_POINTS = [
  ['A board you can see', 'To do, Doing, Stuck and Done. Drag a card across, or open it and tap where it is.'],
  ['Subtasks and milestones', 'Break a task into smaller steps, and mark the checkpoints on the way, like "Proposal approved" or "First customer".'],
  ['Dates that show up', 'Give a task a due date and it appears in My tasks and on your calendar, with late ones in red.'],
  ['My tasks, across everything', 'Every open task from every project and goal, grouped into late, today, this week and later.'],
  ['Built on your goals', 'A project is a goal with more room, so finished tasks earn points, keep your streak and count towards badges. Turn any goal into a project.'],
];

function ProjectsSection() {
  return (
    <section id="projects" aria-labelledby="projectsTitle" className="scroll-mt-16 overflow-hidden bg-white py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#1466D8]">New · Projects</p>
          <h2 id="projectsTitle" className={cn(h2, 'mt-3')}>Big work, <Underlined>one task at a time</Underlined>.</h2>
          <p className={cn(lead, 'mt-5')}>A final year project, a business launch, a wedding, a move. Lay it out as tasks and milestones, see what is moving and what is stuck, and always know the next step.</p>
        </Reveal>
        <div className="mt-14 grid items-start gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)]">
          <Reveal className="lg:order-last relative pb-10">
            <Screen src="/shots/projects.webp" alt="A final year project in Daylo as a board: tasks in To do, Doing, Stuck and Done, with priorities, due dates, subtask counts and milestones marked with a diamond." />
            <Screen src="/shots/projects-tasks.webp" alt="My tasks: open tasks from every project, grouped into Late and This week, each with its project and due date." className="absolute -bottom-2 left-2 w-[52%] max-w-sm sm:left-6" />
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="space-y-5">
              {PROJECT_POINTS.map(([t, b]) => <li key={t} className="flex gap-3"><Tick /><p className="text-[16px] leading-relaxed text-muted"><strong className="font-semibold text-charcoal">{t}.</strong> {b}</p></li>)}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ---- Money ----------------------------------------------------------------------------------------------------------

const MONEY_POINTS = [
  ['Every cedi in its place', 'Cash, MoMo and your bank side by side, each with what is in it now. Log money out, money in, or a move between them in a few taps.'],
  ['The month at a glance', 'What came in, what went out, what you saved and what is left, with where it went by category and the last six months beside each other.'],
  ['Budgets that warn you', 'Set a limit for food, transport or airtime. Daylo shows how much is left and tells you when you are getting close.'],
  ['Savings tied to your goals', 'Save towards a laptop or school fees, see how much a month gets you there, and link it to the goal it belongs to.'],
  ['Private, and typed in by you', 'Nothing connects to your bank or mobile money, and Daylo never asks for account or PIN numbers. Hide the amounts with one tap when others are near.'],
];

function MoneySection() {
  return (
    <section id="money" aria-labelledby="moneyTitle" className="canvas scroll-mt-16 overflow-hidden py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#1466D8]">New · Money</p>
          <h2 id="moneyTitle" className={cn(h2, 'mt-3')}>Know where <Underlined>your money goes</Underlined>.</h2>
          <p className={cn(lead, 'mt-5')}>Allowance, salary, sales from your side business. Keep track of what comes in and goes out, spend within limits you set, and put money aside for the things you are working towards.</p>
        </Reveal>
        <div className="mt-14 grid items-start gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <Reveal className="relative pb-10">
            <Screen src="/shots/money.webp" alt="Daylo's Money page: the total across Cash, MoMo and a savings account, this month's money in, money out, saved and left over, spending by category and four budgets with how much is left." />
            <Screen src="/shots/money-savings.webp" alt="Savings goals: a new laptop three-quarters saved and linked to a Daylo goal, and an emergency fund, each with a Put money in button." className="absolute -bottom-2 right-2 w-[52%] max-w-sm sm:right-6" />
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="space-y-5">
              {MONEY_POINTS.map(([t, b]) => <li key={t} className="flex gap-3"><Tick /><p className="text-[16px] leading-relaxed text-muted"><strong className="font-semibold text-charcoal">{t}.</strong> {b}</p></li>)}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ---- Content planner -------------------------------------------------------------------------------------------------

const CONTENT_POINTS = [
  ['Never lose an idea', 'Type it in the box at the top and press Enter. It waits in Ideas until you are ready to write it.'],
  ['From idea to posted', 'Ideas, Writing, Making, Ready and Posted. Drag a card along as the work moves, on a board you can see at a glance.'],
  ['Script and caption together', 'Write the script with a timer for how long it runs out loud, and a caption that counts characters and hashtags for each platform.'],
  ['A day for every post', 'Plan posts on a month calendar, with a time if you like. They also show on your Daylo calendar beside lectures and plans.'],
  ['See what worked', 'Type in the views, likes and shares from each app. Daylo shows your best posts, your engagement and how often you post each week.'],
  ['One idea, many platforms', 'Repurpose a TikTok as a YouTube Short or a LinkedIn post in one tap, with the script and caption carried over.'],
];

function ContentSection() {
  return (
    <section id="content" aria-labelledby="contentTitle" className="scroll-mt-16 overflow-hidden bg-white py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#1466D8]">New · Content planner</p>
          <h2 id="contentTitle" className={cn(h2, 'mt-3')}>Post with a plan, <Underlined>not in a panic</Underlined>.</h2>
          <p className={cn(lead, 'mt-5')}>For creators, small businesses, churches and student groups. Keep every idea, script and caption in one place, give each post a day, and learn what your audience likes.</p>
        </Reveal>
        <div className="mt-14 grid items-start gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)]">
          <Reveal className="lg:order-last relative pb-10">
            <Screen src="/shots/content.webp" alt="Daylo's content planner as a board: post ideas, scripts being written, videos being made, posts ready with their day and time, and posted ones with their views." />
            <Screen src="/shots/content-results.webp" alt="Content results: posts, views and engagement for the last 90 days, posts each week as bars, and the five posts that did best." className="absolute -bottom-2 left-2 w-[52%] max-w-sm sm:left-6" />
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="space-y-5">
              {CONTENT_POINTS.map(([t, b]) => <li key={t} className="flex gap-3"><Tick /><p className="text-[16px] leading-relaxed text-muted"><strong className="font-semibold text-charcoal">{t}.</strong> {b}</p></li>)}
            </ul>
            <p className="mt-6 text-sm text-muted">Daylo never posts for you or connects to your social accounts. You stay in charge of what goes out.</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ---- Your own databases ----------------------------------------------------------------------------------------------

const DB_POINTS = [
  ['Columns you choose', 'Text, numbers, dates, tick boxes, links, star ratings, choices and tags. Add, rename or change a column at any time; nothing you typed is lost.'],
  ['A table or a board', 'Edit right in the table, or switch to a board and drag cards between stages. Each database remembers how you like it.'],
  ['Find it fast', 'Search every cell, filter to what matters (calls due this week, books finished), and sort by any column.'],
  ['Totals for free', 'Number columns add themselves up, ratings show their average, and tick boxes count how many are done.'],
  ['Start in seconds', 'Templates for a reading list, job applications, clients, recipes, courses and stock, or bring in a spreadsheet you already have.'],
  ['Yours to take away', 'Download any database as a CSV that opens in Excel or Google Sheets, whenever you like.'],
];

function DatabasesSection() {
  return (
    <section id="databases" aria-labelledby="dbTitle" className="canvas scroll-mt-16 overflow-hidden py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#1466D8]">New · Your own databases</p>
          <h2 id="dbTitle" className={cn(h2, 'mt-3')}>A place for <Underlined>everything else</Underlined>.</h2>
          <p className={cn(lead, 'mt-5')}>Some things don't fit a goal, a habit or a page: the books you want to read, your catering clients, the jobs you applied for. Make a database for each, with the columns you need.</p>
        </Reveal>
        <div className="mt-14 grid items-start gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <Reveal className="relative pb-10">
            <Screen src="/shots/databases.webp" alt="A reading list in Daylo shown as a board: books to read, reading now and finished, each with its author, star rating and the day it was finished." />
            <Screen src="/shots/databases-table.webp" alt="A client list as a table: phone, status, event, amount spent, call-back date and deposit paid, with the total spent added up at the bottom." className="absolute -bottom-2 right-2 w-[52%] max-w-sm sm:right-6" />
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="space-y-5">
              {DB_POINTS.map(([t, b]) => <li key={t} className="flex gap-3"><Tick /><p className="text-[16px] leading-relaxed text-muted"><strong className="font-semibold text-charcoal">{t}.</strong> {b}</p></li>)}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ---- 6. Progress you can see -----------------------------------------------------------------------------------

function Progress() {
  const items = [
    [<StreakFlame key="f" burning={false} className="h-5 w-5" />, 'Streaks', 'Days in a row you got something done. Rest days and a spare freeze keep one bad day from breaking it.'],
    [<Medal key="m" metal="gold" className="h-6 w-6" />, 'Medals', 'Five perfect days in a week earns Bronze, six Silver, seven Gold.'],
    [<span key="l" className="font-display text-[13px] font-[800] text-[#1466D8]">Lv</span>, 'Points and levels', 'Points for every plan, step and finished goal, from Starter upwards.'],
    [<span key="c" className="font-display text-[13px] font-[800] text-[#1466D8]">%</span>, 'Progress by area', 'School, work, church, health: see where your time really goes.'],
  ];
  return (
    <section id="progress" aria-labelledby="progressTitle" className="scroll-mt-16 py-24 md:py-32">
      <div className={cn(wrap, 'grid items-center gap-14 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]')}>
        <Reveal className="order-2 lg:order-1">
          <Screen src="/shots/history.webp" alt="History and analytics: level 4, points, perfect days, weekly medals, the badge gallery and progress by category." />
        </Reveal>
        <Reveal className="order-1 lg:order-2">
          <h2 id="progressTitle" className={h2}>Watch the effort add up.</h2>
          <p className={cn(lead, 'mt-5')}>Every plan you finish counts. Some days it's a lot, some days it's one thing. Both keep you moving.</p>
          <dl className="mt-8 grid gap-6 sm:grid-cols-2">
            {items.map(([icon, t, b]) => (
              <div key={t}>
                <dt className="flex items-center gap-2.5 font-display text-lg font-[800] text-charcoal"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EAF0FC]">{icon}</span>{t}</dt>
                <dd className="mt-2 text-pretty text-[15px] leading-relaxed text-muted">{b}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}

// ---- 7. Make it yours ------------------------------------------------------------------------------------------

const LOOKS = [
  { id: 'blue', name: 'Navy', swatch: '#1E4EA0', img: '/shots/dashboard.webp' },
  { id: 'pink', name: 'Pink', swatch: '#D5296E', img: '/shots/look-pink-light.webp' },
  { id: 'teal', name: 'Teal', swatch: '#0F7D8A', img: '/shots/look-teal-light.webp' },
  { id: 'purple', name: 'Purple', swatch: '#7045D3', img: '/shots/look-purple-light.webp' },
  { id: 'green', name: 'Green', swatch: '#268245', img: '/shots/look-green-light.webp' },
  { id: 'dark', name: 'Dark', swatch: '#1B2130', img: '/shots/look-blue-dark.webp' },
];

function Yours() {
  const [look, setLook] = useState(LOOKS[0]);
  return (
    <section id="yours" aria-labelledby="yoursTitle" className="canvas scroll-mt-16 py-24 md:py-32">
      <div className={wrap}>
        <div className="grid items-end gap-6 lg:grid-cols-2 lg:gap-12">
          <Reveal>
            <h2 id="yoursTitle" className={h2}>Your planner, <Underlined>your colours</Underlined>.</h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className={lead}>Pick the colour that feels like you, switch to dark for late nights, and choose a chat wallpaper with your partner. Try it here:</p>
          </Reveal>
        </div>
        <Reveal delay={0.1} className="mt-8">
          <div role="group" aria-label="Show the app in a colour" className="flex flex-wrap gap-2">
            {LOOKS.map((l) => (
              <button key={l.id} type="button" aria-pressed={look.id === l.id} onClick={() => setLook(l)}
                className={cn('inline-flex h-11 items-center gap-2.5 rounded-full pl-2 pr-4 text-sm font-semibold transition-all',
                  look.id === l.id ? 'bg-white text-charcoal shadow-md ring-2 ring-[#0E1E4E]' : 'bg-white/70 text-muted ring-1 ring-[#0E1E4E]/10 hover:bg-white hover:text-charcoal')}>
                <span className="grid h-7 w-7 place-items-center rounded-full text-white" style={{ background: l.swatch }}>
                  {l.id === 'dark' ? <Moon className="h-3.5 w-3.5" aria-hidden="true" /> : look.id === l.id && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />}
                </span>
                {l.name}
              </button>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.15} className="mt-8">
          <Screen>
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
        {/* Fetch the other looks ahead of the click, once this section is near */}
        <div hidden>{LOOKS.slice(1).map((l) => <img key={l.id} src={l.img} alt="" loading="lazy" />)}</div>
      </div>
    </section>
  );
}

// ---- 8. Questions, and the way in --------------------------------------------------------------------------------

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
    <section id="faq" aria-labelledby="faqTitle" className="scroll-mt-16 bg-white py-24 md:py-32">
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
    <section aria-labelledby="ctaTitle" className="px-4 pb-24 sm:px-6 md:pb-32">
      <Reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[#0E1E4E]">
        <img src="/images/graduate.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[center_30%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E1E4E] via-[#0E1E4E]/85 to-[#1466D8]/25" />
        <div className="relative max-w-xl px-7 py-16 text-white sm:px-12 md:py-24">
          <h2 id="ctaTitle" className="font-display text-4xl font-[800] leading-[1.05] tracking-[-0.035em] sm:text-[3.4rem]">Your goals deserve a plan. Start it today.</h2>
          <p className="mt-5 text-lg text-white/90">Create your account, write down one goal, and let {APP_NAME} find it a place in your week. Free.</p>
          <Link to="/start" className="group mt-9 inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-[#0E1E4E] transition-colors hover:bg-[#EAF0FC]">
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
        <Moments />
        <PagesSection />
        <HabitsSection />
        <CalendarSection />
        <ProjectsSection />
        <MoneySection />
        <ContentSection />
        <DatabasesSection />
        <Evening />
        <Partners />
        <Progress />
        <Yours />
        <Faq />
        <Closing />
      </PublicLayout>
    </MotionConfig>
  );
}
