import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Megaphone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cardShadow } from './ui';

// A one-time banner near the top of the Dashboard when Daylo gains something new. Newest first; each one shows until
// you try it or dismiss it, then the next unseen one (if any) takes its place.
const NEWS = [
  { key: 'auragoal.seen.areaBoards', title: 'New: a dashboard for each area of life', target: '[data-mydash]',
    text: 'Add School, Health, Family or any area under My dashboards. Each gets its own cover photo, charts for the day, week, month or year, a timetable and notes.' },
  { key: 'auragoal.seen.doses', title: 'New in Habits: doses at set times', view: 'habits',
    text: 'For things you do several times a day, like 8 sachets of water. Set the times, get a reminder at each one and tick them off.' },
  { key: 'auragoal.seen.palettes', title: 'New: 10 colour palettes', view: 'settings',
    text: 'Make Daylo yours. Pick a palette in Settings → Appearance and the whole app changes: page, cards, buttons and banners.' },
  { key: 'auragoal.seen.tithe', title: 'New in Money: Tithe', view: 'money',
    text: 'See your tithe on every money in, what is still to pay, and mark it paid. Plus totals for this week, month and year.' },
  { key: 'auragoal.seen.content', title: 'New: Content planner', view: 'content',
    text: 'Jot down post ideas, write scripts and captions, plan each post on a day, and see what did best. Posts show on your calendar too.' },
  { key: 'auragoal.seen.money', title: 'New: Money', view: 'money',
    text: 'See where your money goes. Log money in and out, set monthly budgets, and save towards your goals. You type the amounts; nothing connects to your bank.' },
  { key: 'auragoal.seen.projects', title: 'New: Projects', view: 'projects',
    text: 'Break big work into tasks, subtasks and milestones. Move them across a board, see every deadline in My tasks and on your calendar.' },
  { key: 'auragoal.seen.calendar', title: 'New: one calendar', view: 'calendar',
    text: 'See your year, month, week or day with events, plans, habits and goal deadlines together. Add lectures, birthdays and trips, with reminders.' },
  { key: 'auragoal.seen.habits', title: 'New: Habits', view: 'habits',
    text: 'Track habits every day, on chosen days, or a few times a week. Tick them off, grow streaks, and see your last 12 weeks at a glance.' },
  { key: 'auragoal.seen.pagesEditor', title: 'New in Pages', view: 'pages',
    text: 'Headings, numbered lists, toggles, code, bold and links, a clean Document view, favourites, and your typing kept safe if the internet drops.' },
];
const seen = (k) => { try { return localStorage.getItem(k) === '1'; } catch { return true; } };
const mark = (k) => { try { localStorage.setItem(k, '1'); } catch { /* ignore */ } };

export default function WhatsNew() {
  const { setView } = useApp();
  const [, bump] = useState(0);
  const item = NEWS.find((n) => !seen(n.key));
  if (!item) return null;
  const done = () => { mark(item.key); bump((n) => n + 1); };
  return (
    <motion.section key={item.key} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-3 rounded-3xl border border-rust/25 bg-soft p-4" style={cardShadow} aria-label={item.title}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-rust text-white"><Megaphone className="h-5 w-5" aria-hidden="true" /></span>
      <p className="min-w-0 flex-1 basis-[calc(100%-3.25rem)] text-sm font-semibold text-charcoal sm:basis-0">{item.title} <span className="font-normal text-muted">· {item.text}</span></p>
      <button type="button" onClick={() => { done(); if (item.target) { const el = [...document.querySelectorAll(item.target)].find((e) => e.offsetParent); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.querySelector('button')?.focus({ preventScroll: true }); } else setView(item.view); }} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong sm:flex-none">Try it<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
      <button type="button" onClick={done} className="rounded-xl px-3 py-2 text-xs font-bold text-muted hover:bg-oat/60 hover:text-charcoal">Got it</button>
    </motion.section>
  );
}
