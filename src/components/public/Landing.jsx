import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';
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

function Hero() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const phoneY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -110]);
  const timerY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -50]);
  return (
    <section ref={ref} aria-labelledby="heroTitle" className="paper relative overflow-hidden">
      <div className={cn(wrap, 'relative pb-24 pt-12 sm:pt-16 lg:pb-32 lg:pt-20')}>
        <div className="grid items-end gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
          <motion.h1 id="heroTitle" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }}
            className="font-display text-[2.9rem] font-[800] leading-[0.98] tracking-[-0.038em] text-charcoal sm:text-7xl lg:text-[5.4rem]">
            Plan the year.<br />Win the week.<br />
            <span className="relative inline-block pr-1">Finish <Underlined delay={0.7}>today</Underlined>.<Sparks className="absolute -right-[0.6em] top-[0.06em] h-[0.42em] w-[0.5em]" /></span>
          </motion.h1>
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease }} className="lg:pb-3">
            <p className={lead}>
              {APP_NAME} is a planner for your goals. Write down what you want this year, break it into small steps, and {APP_NAME} fits
              them into your week and your day. Then it keeps you going: a focus timer, a gentle catch-up when plans slip, and a friend who checks in.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/start" className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#1466D8] px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(20,102,216,.8)] transition-colors hover:bg-[#0E1E4E]">
                Start planning, it's free<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <a href="#how" className="inline-flex h-12 items-center rounded-full px-5 text-[15px] font-semibold text-charcoal ring-1 ring-[#0E1E4E]/15 transition-colors hover:bg-white">See how it works</a>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              {['Free to use', 'Phone and laptop', 'Private unless you share'].map((t) => <li key={t} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-[#1466D8]" strokeWidth={3} aria-hidden="true" />{t}</li>)}
            </ul>
          </motion.div>
        </div>

        <div className="relative mt-14 sm:mt-16 [perspective:1600px]">
          <PhoneFrame src="/shots/phone.webp" eager alt={`${APP_NAME} on a phone: good morning, this week's progress at 57% and today's plans.`} className="mx-auto w-[76%] max-w-[300px] sm:hidden" />
          <motion.div initial={reduce ? false : { opacity: 0, rotateX: 14, y: 60 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ duration: 1.1, delay: 0.25, ease }} style={{ transformOrigin: '50% 0%' }} className="hidden sm:block">
            <Browser src="/shots/dashboard.webp" eager alt={`The ${APP_NAME} dashboard: good morning, this week's progress at 57%, today's plans by the hour, two plans to catch up on and the goals for the week.`} />
          </motion.div>
          <motion.div style={{ y: phoneY }} className="absolute -bottom-16 -right-1 hidden w-[23%] max-w-[230px] sm:block lg:-right-8">
            <motion.div initial={reduce ? false : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.75, ease }}>
              <PhoneFrame src="/shots/phone.webp" eager alt={`${APP_NAME} on a phone, showing the same day.`} />
            </motion.div>
          </motion.div>
          <motion.div style={{ y: timerY }} className="absolute -bottom-10 -left-6 hidden w-[27%] max-w-[300px] md:block">
            <motion.img initial={reduce ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 1, ease }}
              src="/shots/focus.webp" alt="The focus timer: focusing on Meet Dr. Owusu about the project chapter, 29 minutes 56 left." width="392" height="179"
              className="block h-auto w-full rounded-2xl" style={{ filter: 'drop-shadow(0 22px 30px rgba(14,30,78,.28))' }} />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ---- 2. Who it is for ------------------------------------------------------------------------------------------

const PEOPLE = [
  { img: '/images/student.webp', who: 'Students', goals: ['Pass my finals with a First Class', 'Finish the project chapter', 'Revise every evening'] },
  { img: '/images/work.webp', who: 'Working people', goals: ['Launch my catering business', 'Save GH₵ 2,000 for a laptop', 'Get the first five orders'] },
  { img: '/images/church.webp', who: 'Church and family', goals: ['Lead the youth choir', 'Finish the Bible reading plan', 'Sunday lunch with the family'] },
];

function People() {
  return (
    <section aria-labelledby="peopleTitle" className="relative bg-white py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-2xl">
          <h2 id="peopleTitle" className={h2}>Made for full lives, not perfect ones.</h2>
          <p className={cn(lead, 'mt-5')}>Classes, a job, a side business, church on Sunday. {APP_NAME} plans your goals around everything else you already do.</p>
        </Reveal>
        <div className="mt-14 grid gap-12 md:grid-cols-3 md:gap-6">
          {PEOPLE.map((p, i) => (
            <Reveal key={p.who} delay={i * 0.12} className={cn(i === 1 && 'md:mt-16')}>
              <figure>
                <div className="overflow-hidden rounded-[22px]">
                  <img src={p.img} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover transition-transform duration-[1200ms] ease-out hover:scale-[1.04]" />
                </div>
                <figcaption className="mt-5">
                  <p className="font-display text-xl font-[800] tracking-[-0.02em] text-charcoal">{p.who}</p>
                  <ul className="mt-3 space-y-2">
                    {p.goals.map((g) => <li key={g} className="flex gap-2.5 text-[15px] text-muted"><Tick />{g}</li>)}
                  </ul>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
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

// ---- 4. A day with Daylo ----------------------------------------------------------------------------------------

const DAY = [
  { time: '6:30', title: 'Your day is ready before you are.', kind: 'phone', img: '/shots/phone.webp',
    body: "Open it on your phone: today's plans, how far along the week is, and your streak. You can also get the day's plan by email every morning.",
    alt: `${APP_NAME} on a phone in the morning: good morning, the week at 57% and today's plans.` },
  { time: '9:42', title: '"What should I do now?"', kind: 'card', img: '/shots/next.webp', w: 544, h: 524,
    body: 'Tell it how much time you have and how much energy. It picks the one step that fits, from the goal that matters most.',
    alt: 'What should I do now: 48 minutes before the next lecture, okay energy, so do this next: meet Dr. Owusu about the project chapter.' },
  { time: '9:45', title: 'Start it, and stay with it.', kind: 'card', img: '/shots/focus.webp', w: 392, h: 179,
    body: 'A focus timer waits in the corner while you work. When you finish, tick it off and the goal moves forward.',
    alt: 'The focus timer with buttons for I finished, five more minutes and stop.' },
  { time: '13:10', title: 'Something slipped? No guilt.', kind: 'browser', img: '/shots/catchup.webp',
    body: "Catch up gathers what didn't happen. Move each one to tomorrow, the weekend or next week, or let it go. One tap, and every change can be undone.",
    alt: 'Catch up: two things slipped, with buttons to mark them done, move them or let them go.' },
  { time: '21:30', title: 'Close the day in two minutes.', kind: 'browser', img: '/shots/winddown.webp',
    body: 'A short wind-down: what got done, what moves to tomorrow, and a line for your journal. Then sleep.',
    alt: "Reviewing the day: what was finished and what was not, with the day's plans listed." },
];

function DayMedia({ d }) {
  if (d.kind === 'phone') return <PhoneFrame src={d.img} alt={d.alt} className="mx-auto w-[64%] max-w-[260px]" />;
  if (d.kind === 'browser') return <Browser src={d.img} alt={d.alt} />;
  return (
    <div className="grid place-items-center rounded-[22px] bg-[#EAF0FC] px-6 py-10 sm:px-10">
      <img src={d.img} alt={d.alt} width={d.w} height={d.h} loading="lazy" className="block h-auto w-full max-w-[440px] rounded-2xl" style={{ filter: 'drop-shadow(0 20px 28px rgba(14,30,78,.22))' }} />
    </div>
  );
}

function ADay() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 60%', 'end 60%'] });
  return (
    <section id="day" aria-labelledby="dayTitle" className="scroll-mt-16 bg-white py-24 md:py-32">
      <div className={wrap}>
        <Reveal className="max-w-2xl">
          <h2 id="dayTitle" className={h2}>A Wednesday with {APP_NAME}.</h2>
          <p className={cn(lead, 'mt-5')}>Plans are the easy part. Here is how it helps on an ordinary day, from the first coffee to the last light off.</p>
        </Reveal>
        <ol ref={ref} className="relative mt-16 md:mt-20">
          {/* The day's line: it fills in as you scroll down through the day */}
          <span className="absolute bottom-2 left-[19px] top-2 w-[2px] rounded bg-[#0E1E4E]/10 md:left-[calc(9rem+19px)]" aria-hidden="true" />
          <motion.span style={{ scaleY: scrollYProgress }} className="absolute bottom-2 left-[19px] top-2 w-[2px] origin-top rounded bg-[#1466D8] md:left-[calc(9rem+19px)]" aria-hidden="true" />
          {DAY.map((d, i) => (
            <li key={d.time} className={cn('relative grid gap-6 pl-14 md:grid-cols-[9rem_minmax(0,1fr)] md:gap-0 md:pl-0', i < DAY.length - 1 && 'pb-20 md:pb-28')}>
              <p className="font-display text-2xl font-[800] tabular-nums tracking-[-0.02em] text-charcoal md:pr-10 md:pt-1 md:text-right">
                <span className="sr-only">At </span>{d.time}
              </p>
              <span className="absolute left-[10px] top-1.5 grid h-5 w-5 place-items-center rounded-full border-[3px] border-[#1466D8] bg-white md:left-[calc(9rem+10px)]" aria-hidden="true" />
              <div className="grid items-start gap-8 md:pl-16 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-12">
                <Reveal>
                  <h3 className="font-display text-[1.75rem] font-[800] leading-tight tracking-[-0.03em] text-charcoal">{d.title}</h3>
                  <p className="mt-3 text-pretty text-[17px] leading-relaxed text-muted">{d.body}</p>
                </Reveal>
                <Reveal delay={0.12}><DayMedia d={d} /></Reveal>
              </div>
            </li>
          ))}
        </ol>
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
            Start planning, it's free<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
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
        <ADay />
        <Partners />
        <Progress />
        <Yours />
        <Faq />
        <Closing />
      </PublicLayout>
    </MotionConfig>
  );
}
