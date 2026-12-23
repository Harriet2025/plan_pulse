import { useState } from 'react';
import { ArrowRight, BellRing, ListChecks, Trophy } from 'lucide-react';
import { Link } from '../../lib/route';
import { TIERS, tierOf } from '../../lib/constants';
import { Bar, Medal, StreakFlame, cardShadow } from '../ui';
import PublicLayout from './PublicLayout';

// "/" for visitors: what AuraGoal is, a working preview of the dashboard with sample data, and the way in (/start).

const SAMPLE_TASKS = [
  ['Review lecture notes, weeks 1 to 4', true],
  ['Summarise the probability rules', true],
  ['Practise 20 hypothesis-test questions', true],
  ['Watch the regression tutorial', true],
  ['Make a one-page formula sheet', true],
  ['Redo the mistakes from quiz 2', true],
  ['Sit the 2024 past paper, timed', false],
  ['Sit the 2025 past paper, timed', false],
  ['Revise with the study group', false],
  ['Read through the formula sheet the night before', false],
];

const FEATURES = [
  [ListChecks, 'Break goals into steps', 'Split any goal into small tasks and watch the progress bar fill as you tick them off.'],
  [BellRing, 'Reminders when a task is due', 'Give a task a time and AuraGoal reminds you when it starts, on your phone or computer.'],
  [Trophy, 'Streaks and badges', 'Keep a daily streak going and earn Bronze, Silver and Gold as your goals come together.'],
];

const metal = { 1: 'bronze', 2: 'silver', 3: 'gold' };

/** A copy of the dashboard's goal view with Mary's sample data. Ticking tasks updates this page only: nothing is saved. */
function DashboardPreview() {
  const [done, setDone] = useState(() => SAMPLE_TASKS.map(([, d]) => d));
  const count = done.filter(Boolean).length;
  const pct = Math.round((100 * count) / done.length);
  const tier = tierOf(pct);
  const toggle = (i) => setDone((d) => d.map((v, j) => (j === i ? !v : v)));

  return (
    <section id="preview" aria-labelledby="previewTitle" className="scroll-mt-6">
      <div className="overflow-hidden rounded-xl border border-oat bg-soft" style={cardShadow}>
        {/* The app's own top bar, in miniature */}
        <div className="flex items-center justify-between gap-3 border-b border-oat px-4 py-3">
          <div className="min-w-0">
            <h2 id="previewTitle" className="truncate text-sm font-semibold text-charcoal">Mary's dashboard</h2>
            <p className="text-xs text-muted">This week</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="flex h-8 items-center gap-1.5 rounded-md border border-oat px-2 text-sm" title="Days in a row with something done">
              <StreakFlame burning={false} className="h-4 w-4" /><b className="font-semibold tabular-nums text-charcoal">5 days</b>
            </span>
            <span className={`flex h-8 items-center gap-1.5 rounded-md border border-oat px-2 text-sm ${tier ? '' : 'opacity-60'}`} aria-live="polite">
              <Medal metal={metal[tier] ?? 'medal'} className="h-5 w-5" />
              <b className="font-semibold text-charcoal">{tier ? TIERS[tier].name : 'No badge yet'}</b>
            </span>
          </div>
        </div>

        {/* One goal, as on the dashboard */}
        <div className="p-4">
          <div className="rounded-lg border border-oat">
            <div className="border-b border-oat bg-panel px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-semibold text-charcoal">Pass Stats exam</h3>
                <span className="shrink-0 text-xs font-medium text-muted">School · this month</span>
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <Bar pct={pct} className="flex-1" height="h-2" fill="bg-primary" label="Pass Stats exam progress" />
                <span className="shrink-0 text-sm font-semibold tabular-nums text-charcoal" aria-live="polite">{count} of {done.length} tasks</span>
              </div>
            </div>
            <ul className="divide-y divide-oat">
              {SAMPLE_TASKS.map(([text], i) => (
                <li key={text}>
                  <label className="flex cursor-pointer items-start gap-3 px-4 py-2.5 hover:bg-panel">
                    <input type="checkbox" checked={done[i]} onChange={() => toggle(i)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[rgb(var(--primary))]" />
                    <span className="ttext text-sm" data-done={done[i]}>{text}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-muted">Sample data — nothing is saved.</p>
    </section>
  );
}

export default function Landing() {
  const seePreview = () => {
    const el = document.getElementById('preview');
    el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el?.querySelector('input')?.focus({ preventScroll: true });
  };

  return (
    <PublicLayout>
      <div className="mx-auto grid w-full max-w-6xl items-start gap-10 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <section aria-labelledby="heroTitle" className="lg:pt-8">
          <h1 id="heroTitle" className="text-balance text-3xl font-bold leading-tight tracking-tight text-charcoal sm:text-4xl lg:text-5xl">
            Turn your big goals into a plan you can finish.
          </h1>
          <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-muted sm:text-lg">
            For students and workers balancing classes, a job and church: break any goal into daily steps and keep your streak going.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/start" className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover">
              Get started<ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button type="button" onClick={seePreview} className="inline-flex h-11 items-center rounded-md border border-oat bg-soft px-5 text-sm font-semibold text-charcoal hover:bg-panel">
              See how it works
            </button>
          </div>
        </section>

        <DashboardPreview />
      </div>

      <section aria-label="What you can do" className="border-t border-oat bg-soft">
        <ul className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
          {FEATURES.map(([Icon, head, body]) => (
            <li key={head}>
              <span className="grid h-10 w-10 place-items-center rounded-lg border border-oat bg-panel text-rust-dark"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <h2 className="mt-3 font-semibold text-charcoal">{head}</h2>
              <p className="mt-1 text-pretty text-sm leading-relaxed text-muted">{body}</p>
            </li>
          ))}
        </ul>
      </section>
    </PublicLayout>
  );
}
