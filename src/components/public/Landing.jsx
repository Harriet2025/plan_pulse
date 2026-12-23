import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useInView, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, Lock, Moon, Plus } from 'lucide-react';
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
const SITE = 'daylo.mhdigilab.com';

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

/** A screenshot of the app in a plain browser window, with the real address in the bar. */
function Browser({ src, alt, className, eager = false, children }) {
  return (
    <div className={cn('relative overflow-hidden rounded-[14px] border border-[#0E1E4E]/12 bg-white shadow-[0_1px_2px_rgba(14,30,78,.06),0_30px_70px_-30px_rgba(14,30,78,.45)]', className)}>
      <div className="flex h-8 items-center gap-3 border-b border-[#0E1E4E]/[.08] bg-[#F6F4EE] px-3.5" aria-hidden="true">
        <span className="flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-[#0E1E4E]/15" />)}</span>
        <span className="mx-auto flex min-w-0 items-center gap-1.5 truncate rounded-md bg-white px-3 py-[3px] text-[11px] font-medium text-faint ring-1 ring-[#0E1E4E]/[.08]"><Lock className="h-2.5 w-2.5" />{SITE}</span>
        <span className="w-10" />
      </div>
      {children ?? <img src={src} alt={alt} width="1440" height="900" loading={eager ? 'eager' : 'lazy'} decoding="async" className="block h-auto w-full" />}
    </div>
  );
}

/** A screenshot taken on a phone, in a navy phone body. */
function PhoneFrame({ src, alt, className, eager = false }) {
  return (
    <div className={cn('rounded-[2.1rem] bg-[#0E1E4E] p-[6px] shadow-[0_30px_60px_-24px_rgba(14,30,78,.6)]', className)}>
      <div className="overflow-hidden rounded-[1.7rem] bg-white">
        <img src={src} alt={alt} width="390" height="844" loading={eager ? 'eager' : 'lazy'} decoding="async" className="block h-auto w-full" />
      </div>
    </div>
  );
}

const Tick = () => <span className="mt-[3px] grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#1466D8] text-white"><Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /></span>;

// ---- 1. The first screen ---------------------------------------------------------------------------------------

/** Runs `next` every `ms` while `on` is true: the slideshows below only move while they can be seen. */
function useTicker(on, ms, next) {
  const saved = useRef(next);
  saved.current = next;
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => saved.current(), ms);
    return () => clearTimeout(t);
  });
}

// The headline's three words take turns being marked, the way the planner zooms from the year to the day

function Marked({ word, active, children }) {
  return (
    <span className="relative inline-block">
      {active && <motion.span layoutId="heroMark" className="absolute -inset-x-[0.1em] bottom-[0.04em] top-[0.14em] -z-10 rounded-[0.16em] bg-[#DCE6FA]" transition={{ type: 'spring', stiffness: 260, damping: 30 }} aria-hidden="true" />}
      <span className={cn('transition-colors duration-500', active && 'text-[#1466D8]')}>{children ?? word}</span>
    </span>
  );
}

function Headline() {
  const reduce = useReducedMotion();
  const [mark, setMark] = useState(-1);
  useEffect(() => { if (!reduce) { const t = setTimeout(() => setMark(0), 1500); return () => clearTimeout(t); } return undefined; }, [reduce]);
  useTicker(mark >= 0, mark === 2 ? 3600 : 2200, () => setMark((m) => (m + 1) % 3));
  const line = (i, children) => (
    <motion.span className="block" initial={reduce ? false : { opacity: 0, y: '0.45em', filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.9, delay: 0.1 + i * 0.16, ease }}>{children}</motion.span>
  );
  return (
    <h1 id="heroTitle" className="isolate font-display text-[2.9rem] font-[800] leading-[1.02] tracking-[-0.038em] text-charcoal sm:text-7xl lg:text-[5.6rem]">
      {line(0, <>Plan the <Marked word="year" active={mark === 0} />.</>)}
      {line(1, <>Win the <Marked word="week" active={mark === 1} />.</>)}
      {line(2, (
        <span className="relative inline-block pr-1">Finish <Marked word="today" active={mark === 2}><Underlined delay={1}>today</Underlined></Marked>.
          <Sparks delay={1.5} className="absolute -right-[0.6em] top-[0.06em] h-[0.42em] w-[0.5em]" />
        </span>
      ))}
    </h1>
  );
}

// What the laptop in the first screen shows, one part of the app after another
const DESK = [
  { label: 'Today', src: '/shots/dashboard.webp', alt: `The ${APP_NAME} dashboard: good morning, this week's progress at 57%, today's plans by the hour and the goals for the week.` },
  { label: 'Planner', src: '/shots/planner-week.webp', alt: "The planner on Week: the seven days with today highlighted, and this week's goals with their steps." },
  { label: 'Partners', src: '/shots/partners.webp', alt: 'Partners: chatting with Kofi, a 6-day chat streak, and this week’s challenge, 11 plans done against 9.' },
  { label: 'Progress', src: '/shots/history.webp', alt: 'History: level 4, points, perfect days, weekly medals and progress by category.' },
];
const DESK_MS = 4200;

function LiveBrowser({ play }) {
  const [i, setI] = useState(0);
  useTicker(play, DESK_MS, () => setI((n) => (n + 1) % DESK.length));
  return (
    <div>
      <Browser>
        <div className="relative aspect-[16/10] overflow-hidden bg-white">
          <AnimatePresence initial={false}>
            <motion.img key={DESK[i].src} src={DESK[i].src} alt={DESK[i].alt} width="1440" height="900" loading={i === 0 ? 'eager' : 'lazy'} decoding="async"
              initial={{ opacity: 0, x: '6%' }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: '-6%' }} transition={{ duration: 0.7, ease }}
              className="absolute inset-0 h-full w-full object-cover object-top" />
          </AnimatePresence>
        </div>
      </Browser>
      {/* Which part is showing, with a line that fills until the next one */}
      <div role="group" aria-label="Show a part of the app" className="mx-auto mt-5 flex w-fit gap-1 rounded-full bg-white/80 p-1 ring-1 ring-[#0E1E4E]/[.08] backdrop-blur">
        {DESK.map((d, n) => (
          <button key={d.label} type="button" aria-pressed={i === n} onClick={() => setI(n)}
            className={cn('relative overflow-hidden rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors', i === n ? 'bg-[#EAF0FC] text-[#0E1E4E]' : 'text-muted hover:text-charcoal')}>
            {d.label}
            {i === n && play && <motion.span key={i} className="absolute inset-x-3 bottom-[3px] h-[2px] origin-left rounded bg-[#1466D8]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: DESK_MS / 1000, ease: 'linear' }} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div hidden>{DESK.slice(1).map((d) => <img key={d.src} src={d.src} alt="" loading="lazy" />)}</div>
    </div>
  );
}

// The phone moves through the app as someone would: scrolls down the home screen, then taps through the bottom bar
const PHONE_TALL = 2600;   // height of phone-tall.webp at 390 wide
const PHONE = [
  { tab: 0, ms: 7600, src: '/shots/phone-tall.webp', tall: true, alt: `${APP_NAME} on a phone: good morning, the week at 57%, today's plans and this week's goals.` },
  { tab: 1, ms: 3600, src: '/shots/phone-planner.webp', alt: 'The planner on a phone, showing today hour by hour.' },
  { tab: 2, ms: 3600, src: '/shots/phone-partners.webp', alt: 'Partners on a phone: chatting with Kofi.' },
  { tab: 3, ms: 3600, src: '/shots/phone-catchup.webp', alt: "Catch up on a phone: the plans that slipped and where to move them." },
];

function LivePhone({ play, className }) {
  const [i, setI] = useState(0);
  const [tap, setTap] = useState(null);
  const s = PHONE[i];
  useTicker(play, s.ms - 650, () => setTap(PHONE[(i + 1) % PHONE.length].tab));
  useTicker(play && tap !== null, 650, () => { setTap(null); setI((n) => (n + 1) % PHONE.length); });
  const shift = `-${((PHONE_TALL - 844) / PHONE_TALL) * 100}%`;
  return (
    <div className={cn('rounded-[2.2rem] bg-[#0E1E4E] p-[6px] shadow-[0_30px_60px_-24px_rgba(14,30,78,.6)]', className)}>
      <div className="relative aspect-[390/844] overflow-hidden rounded-[1.8rem] bg-white">
        <AnimatePresence initial={false}>
          <motion.div key={i} className="absolute inset-0 bg-white" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '-28%', opacity: 0.4 }} transition={{ duration: 0.55, ease }}>
            {s.tall ? (
              <>
                <motion.img src={s.src} alt={s.alt} width="390" height={PHONE_TALL} decoding="async" className="block h-auto w-full"
                  animate={play ? { y: ['0%', '0%', shift, shift, '0%'] } : { y: '0%' }} transition={{ duration: s.ms / 1000, times: [0, 0.12, 0.62, 0.8, 0.97], ease: 'easeInOut' }} />
                <img src="/shots/phone-nav.webp" alt="" className="absolute inset-x-0 bottom-0 block h-auto w-full" />
              </>
            ) : <img src={s.src} alt={s.alt} width="390" height="844" decoding="async" className="block h-auto w-full" />}
          </motion.div>
        </AnimatePresence>
        {/* A fingertip on the next tab in the bottom bar */}
        <AnimatePresence>
          {tap !== null && (
            <motion.span key={tap} className="absolute bottom-[2.6%] h-9 w-9 -translate-x-1/2 rounded-full bg-[#1466D8]/30 ring-2 ring-[#1466D8]/50" style={{ left: `${((tap + 0.5) / 6) * 100}%` }}
              initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.35 }} aria-hidden="true" />
          )}
        </AnimatePresence>
      </div>
      <div hidden>{PHONE.slice(1).map((p) => <img key={p.src} src={p.src} alt="" loading="lazy" />)}</div>
    </div>
  );
}

function Hero() {
  const reduce = useReducedMotion();
  const stage = useRef(null);
  const inView = useInView(stage, { amount: 0.25 });
  const play = inView && !reduce;
  // The laptop tips up and grows as it scrolls in; the phone and the timer drift in from the sides
  const { scrollYProgress: p } = useScroll({ target: stage, offset: ['start end', 'start 25%'] });
  const tilt = useTransform(p, [0, 1], [reduce ? 0 : 16, 0]);
  const grow = useTransform(p, [0, 1], [reduce ? 1 : 0.92, 1]);
  const phoneX = useTransform(p, [0, 1], [reduce ? 0 : 90, 0]);
  const phoneY = useTransform(p, [0, 1], [reduce ? 0 : 60, 0]);
  const timerX = useTransform(p, [0.2, 1], [reduce ? 0 : -120, 0]);
  const timerO = useTransform(p, [0.2, 0.7], [reduce ? 1 : 0, 1]);
  return (
    <section aria-labelledby="heroTitle" className="paper relative overflow-hidden">
      <div className={cn(wrap, 'relative pb-24 pt-12 sm:pt-16 lg:pb-32 lg:pt-20')}>
        <div className="grid items-end gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-12">
          <Headline />
          <motion.div initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.6, ease }} className="lg:pb-4">
            <p className="max-w-sm text-pretty text-xl leading-snug text-muted">Write a goal. {APP_NAME} breaks it into steps and puts them in your day.</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/start" className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#1466D8] px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(20,102,216,.8)] transition-colors hover:bg-[#0E1E4E]">
                Start planning<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <a href="#how" className="inline-flex h-12 items-center rounded-full px-5 text-[15px] font-semibold text-charcoal ring-1 ring-[#0E1E4E]/15 transition-colors hover:bg-white">See how it works</a>
            </div>
          </motion.div>
        </div>

        <div ref={stage} className="relative mt-14 sm:mt-16 [perspective:1600px]">
          <LivePhone play={play} className="mx-auto w-[74%] max-w-[300px] sm:hidden" />
          <motion.div style={{ rotateX: tilt, scale: grow, transformOrigin: '50% 100%' }} className="hidden sm:block">
            <LiveBrowser play={play} />
          </motion.div>
          <motion.div style={{ x: phoneX, y: phoneY }} className="absolute -bottom-12 -right-1 hidden w-[22%] max-w-[230px] sm:block lg:-right-8">
            <LivePhone play={play} />
          </motion.div>
          <motion.div style={{ x: timerX, opacity: timerO }} className="absolute -bottom-6 -left-6 hidden w-[26%] max-w-[300px] md:block">
            <img src="/shots/focus.webp" alt="The focus timer: focusing on Meet Dr. Owusu about the project chapter, 29 minutes 56 left." width="352" height="139"
              className="block h-auto w-full rounded-[12px]" style={{ filter: 'drop-shadow(0 22px 30px rgba(14,30,78,.28))' }} />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ---- 2. Who it is for ------------------------------------------------------------------------------------------

const PEOPLE = [
  { who: 'Students', img: '/images/student.webp', pos: 'object-[center_25%]', card: '/shots/goal-school.webp',
    line: 'Lectures, revision, past papers and the project chapter, in one plan that knows when your exams are.',
    alt: 'A goal in Daylo: Pass my final exams with a First Class, with its steps and progress.' },
  { who: 'Working people', img: '/images/work.webp', pos: 'object-center', card: '/shots/goal-work.webp',
    line: 'A full-time job and a side business, with the savings goal still moving every week.',
    alt: 'A goal in Daylo: Launch my catering side business, with its steps and progress.' },
  { who: 'Church and family', img: '/images/church.webp', pos: 'object-center', card: '/shots/goal-church.webp',
    line: 'Choir rehearsal, the Bible reading plan and Sunday lunch get their place in the week too.',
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
              <motion.img key={p.card} src={p.card} alt={p.alt} loading="lazy" className="block h-auto w-full"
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

// ---- 3. How it works: one goal, from the year down to today -----------------------------------------------------

const ZOOM = [
  { tab: 'Year', title: 'Say what this year is for.', img: '/shots/planner-year.webp',
    body: 'Write your big goals once: launch the business, pass the finals. Each one gets a reason, a deadline and the steps that will get you there.',
    alt: 'The planner on Year: the goals for this year and the smaller ones inside it, each with its progress.' },
  { tab: 'Month', title: 'Break it into this month.', img: '/shots/planner-month.webp',
    body: "Every month gets its own goals, pulled from the year. Tick steps off as you go and watch each goal's bar fill up.",
    alt: "The planner on Month: this month's goals with their step checklists and how much of each is done." },
  { tab: 'Week', title: 'Plan the week on Sunday.', img: '/shots/planner-week.webp',
    body: 'A short weekly planning ritual: choose the goals to focus on, then put their steps on the days you can do them.',
    alt: "The planner on Week: the seven days with today highlighted, and this week's goals with their steps." },
  { tab: 'Day', title: 'Know exactly what today holds.', img: '/shots/planner-day.webp',
    body: 'Your day, hour by hour: classes, work, the steps you planned, and how full the day is before you add more.',
    alt: 'The planner on Day: plans laid out by the hour with a red line at the current time, and how full the day is.' },
];

function Zoom() {
  const [active, setActive] = useState(0);
  const steps = useRef([]);
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.i)); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    steps.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section id="how" aria-labelledby="howTitle" className="paper-soft scroll-mt-16 py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-3xl">
          <h2 id="howTitle" className={h2}>One goal, from <Underlined>this year</Underlined> down to today.</h2>
          <p className={cn(lead, 'mt-5')}>Big goals stall because they never make it into a normal day. {APP_NAME} carries each one down, step by step, until it's something you can do this afternoon.</p>
        </Reveal>

        <div className="mt-14 lg:grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.45fr)] lg:gap-14">
          <ol className="space-y-16 lg:space-y-0">
            {ZOOM.map((z, i) => (
              <li key={z.tab} ref={(el) => { steps.current[i] = el; }} data-i={i} className="lg:flex lg:min-h-[78vh] lg:items-center">
                <div className={cn('transition-opacity duration-500', active === i ? 'lg:opacity-100' : 'lg:opacity-35')}>
                  <p className="flex items-center gap-3 text-sm font-semibold text-[#1466D8]">
                    <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#1466D8] font-display text-[13px] font-[800]">{i + 1}</span>{z.tab}
                  </p>
                  <h3 className="mt-4 font-display text-3xl font-[800] leading-tight tracking-[-0.03em] text-charcoal">{z.title}</h3>
                  <p className="mt-3 max-w-md text-pretty text-[17px] leading-relaxed text-muted">{z.body}</p>
                  <Browser src={z.img} alt={z.alt} className="mt-8 lg:hidden" />
                </div>
              </li>
            ))}
          </ol>
          <div className="hidden lg:block">
            <div className="sticky top-[calc(50vh-17rem)]">
              {/* The same tabs as the planner in the app, following the step being read */}
              <div className="mb-4 inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-[#0E1E4E]/[.08]" aria-hidden="true">
                {['Year', 'Month', 'Week', 'Day'].map((t, i) => (
                  <span key={t} className={cn('relative rounded-full px-4 py-1.5 text-sm font-semibold transition-colors', active === i ? 'text-white' : 'text-muted')}>
                    {active === i && <motion.span layoutId="zoomTab" className="absolute inset-0 rounded-full bg-[#1466D8]" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                    <span className="relative">{t}</span>
                  </span>
                ))}
              </div>
              <Browser>
                <div className="relative aspect-[16/10] bg-white">
                  <AnimatePresence initial={false}>
                    <motion.img key={ZOOM[active].img} src={ZOOM[active].img} alt={ZOOM[active].alt} width="1440" height="900"
                      initial={{ opacity: 0, scale: 1.035 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.55, ease }}
                      className="absolute inset-0 h-full w-full object-cover object-top" />
                  </AnimatePresence>
                </div>
              </Browser>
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
  if (m.kind === 'browser') return <Browser src={m.img} alt={m.alt} />;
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
    <section id="day" aria-labelledby="dayTitle" className="scroll-mt-16 bg-white py-24 md:py-32">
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

// ---- 5. Partners -----------------------------------------------------------------------------------------------

function Partners() {
  return (
    <section id="partners" aria-labelledby="partnersTitle" className="scroll-mt-16 overflow-hidden bg-[#EAF0FC] py-24 md:py-32">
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
        <Reveal delay={0.1} className="relative pb-24 sm:pb-32 lg:pb-16">
          <div className="ml-auto w-[62%] overflow-hidden rounded-[24px] sm:w-[52%]">
            <img src="/images/partners.webp" alt="Two friends studying together at a table." loading="lazy" className="aspect-[4/5] w-full object-cover" />
          </div>
          <Browser src="/shots/partners.webp" alt="Partners: chatting with Kofi, a 6-day chat streak, and this week's challenge, 11 plans done against 9."
            className="absolute bottom-0 left-0 w-[88%] lg:-left-8" />
        </Reveal>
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
    <section id="progress" aria-labelledby="progressTitle" className="scroll-mt-16 bg-white py-24 md:py-32">
      <div className={cn(wrap, 'grid items-center gap-14 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]')}>
        <Reveal className="order-2 lg:order-1">
          <Browser src="/shots/history.webp" alt="History and analytics: level 4, points, perfect days, weekly medals, the badge gallery and progress by category." />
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
    <section id="yours" aria-labelledby="yoursTitle" className="paper-soft scroll-mt-16 py-24 md:py-32">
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
          <Browser>
            <div className="relative aspect-[16/10] bg-white">
              <AnimatePresence initial={false}>
                <motion.img key={look.img} src={look.img} width="1280" height="800" loading="lazy"
                  alt={`The ${APP_NAME} dashboard in ${look.name === 'Dark' ? 'dark mode' : look.name.toLowerCase()}.`}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}
                  className="absolute inset-0 h-full w-full object-cover object-top" />
              </AnimatePresence>
            </div>
          </Browser>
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
    <section aria-labelledby="ctaTitle" className="bg-white px-4 pb-24 sm:px-6 md:pb-32">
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
        <Zoom />
        <Moments />
        <Partners />
        <Progress />
        <Yours />
        <Faq />
        <Closing />
      </PublicLayout>
    </MotionConfig>
  );
}
