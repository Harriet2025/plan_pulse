import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Moon, MoonStar, Snowflake, Sun, Bell, Plus, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../lib/theme';
import NotifList, { useNotifCount } from './NotifList';
import { SectionIcon, StreakFlame } from './ui';

const TITLES = { active: 'Dashboard', planner: 'Planner', partners: 'Partners', journal: 'Journal', calendar: 'Calendar', catchup: 'Catch up', categories: 'Categories', history: 'History & Analytics', settings: 'Settings', pages: 'Pages', habits: 'Habits', projects: 'Projects', money: 'Money', content: 'Content', area: 'Dashboard', goals: 'Goals', vision: 'Vision board' };
const iconBtn = 'relative grid h-9 w-9 place-items-center rounded-md border border-oat bg-soft text-muted hover:bg-panel hover:text-charcoal';

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const count = useNotifCount();
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'));

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const askPermission = async () => {
    try { setPerm(await Notification.requestPermission()); } catch { /* ignore */ }
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" className={iconBtn} aria-label="Notifications" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Bell className="h-4 w-4" aria-hidden="true" />
        {count > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-extrabold tabular-nums text-on-status">{count > 9 ? '9+' : count}</span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.97 }} transition={{ duration: 0.15 }}
            className="fixed inset-x-4 top-16 z-40 rounded-lg border border-oat bg-soft shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96"
          >
            <div className="flex items-center justify-between gap-3 border-b border-oat px-4 py-3">
              <h2 className="text-sm font-semibold text-charcoal">Notifications</h2>
              {perm === 'default' && (
                <button type="button" onClick={askPermission} className="rounded-md border border-oat bg-panel px-2.5 py-1 text-xs font-medium text-charcoal hover:border-faint">Turn on desktop alerts</button>
              )}
              {(perm === 'granted' || perm === 'denied') && <span className="text-xs text-muted">{perm === 'granted' ? 'Desktop alerts on' : 'Desktop alerts blocked'}</span>}
            </div>
            <NotifList
              className="grid max-h-[26rem] gap-1 overflow-y-auto overflow-x-hidden p-2" onPick={() => setOpen(false)}
              empty={<p className="px-4 py-8 text-center text-sm text-muted">You're all caught up. Give a day plan a time and you get a reminder when it starts.</p>}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({ iconNode, value, label, title, badge }) {
  return (
    <div className="flex h-9 items-center gap-2 rounded-md border border-oat bg-soft px-2.5" title={title ?? label}>
      {iconNode}
      <span className="text-sm font-semibold tabular-nums text-charcoal">{value}</span>
      <span className="hidden text-xs text-muted md:inline">{label}</span>
      {badge}
    </div>
  );
}

// One slim row that scrolls away with the page (so it never covers cards): the page name, streak, notifications,
// light / dark and New Goal. Search sits with the goals, sound in Settings, points on the dashboard's welcome card.
export default function TopBar() {
  const { view, user, openGoalModal, areaId, categories } = useApp();
  const theme = useTheme();
  const resting = user.rest_today && !user.streak_active_today;
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const todayShort = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <header className="relative z-20 flex h-14 items-center gap-x-2 border-b border-oat bg-soft px-3 md:h-16 md:gap-x-4 md:px-6">
      <SectionIcon id={view} tile className="hidden h-9 w-9 sm:grid" iconClassName="h-[18px] w-[18px]" />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold tracking-tight text-charcoal md:text-lg">{view === 'area' ? `${categories.find((c) => c.id === areaId)?.name ?? 'Area'} dashboard` : TITLES[view]}</h1>
        <p className="truncate text-xs text-muted"><span className="sm:hidden">{todayShort}</span><span className="hidden sm:inline">{today}</span></p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
        <Stat
          iconNode={resting ? <Moon className="h-4 w-4 text-rust-dark" aria-hidden="true" /> : <StreakFlame lit={user.streak_count > 0 || user.streak_active_today} burning={false} className="h-4 w-4" />}
          value={user.streak_count}
          label={resting ? 'Rest day' : 'day streak'}
          title={`${user.streak_count}-day streak. Best: ${user.best_streak}. Streak freezes: ${user.streak_freezes}.${user.rest_today ? ' Today is a rest day, so your streak is safe.' : ''}`}
          badge={user.streak_freezes > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded bg-panel px-1.5 py-0.5 text-[11px] font-semibold text-muted" aria-label={`${user.streak_freezes} streak freezes`}><Snowflake className="h-2.5 w-2.5" aria-hidden="true" />{user.streak_freezes}</span>
          )} />
        <button type="button" onClick={() => window.dispatchEvent(new Event('daylo:quickfind'))} aria-label="Find anything" title={`Find anything (${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'} K)`}
          className="relative inline-flex h-9 w-9 items-center justify-center gap-2 rounded-md border border-oat bg-soft text-muted hover:bg-panel hover:text-charcoal lg:w-auto lg:justify-start lg:px-3">
          <Search className="h-4 w-4" aria-hidden="true" />
          <span className="hidden text-sm lg:inline">Find anything</span>
          <kbd className="hidden rounded border border-oat px-1 text-[10px] font-semibold lg:inline">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
        </button>
        <NotificationBell />
        <button type="button" className={`${iconBtn} max-sm:hidden`} onClick={theme.toggle}
          aria-label={theme.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme.theme === 'dark' ? 'Light mode' : 'Dark mode'}>
          {theme.theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <MoonStar className="h-4 w-4" aria-hidden="true" />}
        </button>
        <button type="button" onClick={() => openGoalModal()} aria-label="New goal"
          className="fab inline-flex h-9 items-center gap-1.5 rounded-md bg-rust px-2.5 text-sm font-semibold text-white sm:px-3.5">
          <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /><span className="hidden sm:inline">New goal</span>
        </button>
      </div>
    </header>
  );
}
