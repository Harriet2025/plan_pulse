import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from './context/AppContext';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import BottomNav from './components/BottomNav';
import Dashboard from './components/Dashboard';
import AppStatus from './components/AppStatus';
import AuthScreen from './components/AuthScreen';
import Landing from './components/public/Landing';
import LegalPage from './components/public/LegalPage';
import ErrorBoundary from './components/ErrorBoundary';
import CommandPalette from './components/CommandPalette';
import { navigate, usePath } from './lib/route';
import { readInvite, readResetToken } from './lib/utils';

// The dashboard comes with the first download; everything else is its own small file, fetched quietly right after
// sign-in (so opening a section stays instant) and kept by the browser between visits.
const LOADERS = {
  planner: () => import('./components/PlannerView'), partners: () => import('./components/PartnersView'),
  journal: () => import('./components/JournalView'), calendar: () => import('./components/CalendarView'),
  catchup: () => import('./components/CatchUpView'), categories: () => import('./components/CategoriesView'),
  history: () => import('./components/HistoryView'), settings: () => import('./components/SettingsView'),
  goalPage: () => import('./components/GoalPage'), windDown: () => import('./components/WindDown'),
  newGoal: () => import('./components/NewGoalModal'), next: () => import('./components/NextTaskModal'),
  week: () => import('./components/WeeklyPlan'), reflect: () => import('./components/ReflectionModal'),
  lighten: () => import('./components/LightenModal'), reward: () => import('./components/RewardModal'),
  focus: () => import('./components/FocusTimer'), pages: () => import('./components/pages/PagesView'), habits: () => import('./components/habits/HabitsView'),
  projects: () => import('./components/projects/ProjectsView'), money: () => import('./components/money/MoneyView'), content: () => import('./components/content/ContentView'),
  area: () => import('./components/dashboard/AreaView'), goals: () => import('./components/goals/GoalsView'), vision: () => import('./components/vision/VisionView'),
};
const L = Object.fromEntries(Object.entries(LOADERS).map(([k, f]) => [k, lazy(f)]));
const VIEWS = { active: Dashboard, planner: L.planner, partners: L.partners, journal: L.journal, calendar: L.calendar, catchup: L.catchup, categories: L.categories, history: L.history, settings: L.settings, pages: L.pages, habits: L.habits, projects: L.projects, money: L.money, content: L.content, area: L.area, goals: L.goals, vision: L.vision };
const GoalPage = L.goalPage, WindDown = L.windDown, NewGoalModal = L.newGoal, NextTaskModal = L.next, WeeklyPlanModal = L.week;
const ReflectionModal = L.reflect, LightenModal = L.lighten, RewardModal = L.reward, FocusTimer = L.focus;

/** What shows for the moment a section is still arriving: the page's outline, never a blank screen. */
function PageLoading() {
  return (
    <div className="grid gap-4" aria-busy="true" aria-label="Loading">
      <div className="h-36 animate-pulse rounded-3xl bg-oat/60 motion-reduce:animate-none" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-48 animate-pulse rounded-3xl bg-oat/50 motion-reduce:animate-none" />
        <div className="h-48 animate-pulse rounded-3xl bg-oat/50 motion-reduce:animate-none" />
      </div>
    </div>
  );
}

// The emailed reset link looks like  https://the-site/#reset=<token hash>, from the template in Supabase's Auth settings.
// Supabase's standard reset link instead signs the person in for a moment (`recovering`); both open the same form.

// The public pages (/, /start, /terms, /privacy, /contact) for visitors; the app itself once signed in.
//   /          the preview page for visitors, the dashboard for someone signed in
//   /start     create an account or sign in (signed in already: back to /)
//   /terms, /privacy, /contact   for everyone
// A password-reset link (#reset=…) and a partner invite (#invite=…) open the sign-in form wherever they land.
const LEGAL = ['/terms', '/privacy', '/contact'];

export default function App() {
  const { booted, user, recovering, endRecovery } = useApp();
  const path = usePath();
  const [resetToken, setResetToken] = useState(readResetToken);
  const finishReset = () => { window.history.replaceState(null, '', window.location.pathname + window.location.search); setResetToken(null); };
  useEffect(() => { if (booted && user && path === '/start' && !resetToken) navigate('/', { replace: true }); }, [booted, user, path, resetToken]);

  if (LEGAL.includes(path)) return <LegalPage path={path} />;
  if (!booted) {
    return (
      <div className="fixed inset-0 grid place-items-center bg-ivory">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-oat border-t-rust motion-reduce:animate-none" />
          <p className="mt-4 text-sm text-muted">Loading Daylo…</p>
        </div>
      </div>
    );
  }
  if (resetToken) return <AuthScreen resetToken={resetToken} onResetDone={finishReset} />;
  if (recovering) return <AuthScreen resetToken="session" onResetDone={endRecovery} />;
  if (!user) {
    if (path === '/start' || readInvite()) return <AuthScreen />;
    return <Landing />;
  }
  return <SignedIn />;
}

function SignedIn() {
  const { view, goalPage, windDown, goalModal, lighten, rewardQueue, toastMsg, dismissToast, reflectGoal, nextOpen, focus, weekPlanOpen } = useApp();
  // Fetch the other sections while the browser is idle, so they open instantly later
  useEffect(() => {
    const go = () => Object.values(LOADERS).forEach((f) => f().catch(() => {}));
    const id = 'requestIdleCallback' in window ? window.requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 1200);
    return () => ('cancelIdleCallback' in window ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, []);

  const View = VIEWS[view];
  return (
    <div className="aura-bg relative isolate min-h-screen">
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <TopBar />
          <main className="mx-auto w-full max-w-[1600px] px-3 pb-28 pt-4 md:px-6 md:pb-10 md:pt-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={goalPage ? `page-${goalPage.kind}-${goalPage.id}` : view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
                <ErrorBoundary resetKey={goalPage ? `p${goalPage.id}` : view}>
                  <Suspense fallback={<PageLoading />}>{goalPage ? <GoalPage /> : <View />}</Suspense>
                </ErrorBoundary>
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      <BottomNav />
      <AppStatus />
      <ErrorBoundary quiet><CommandPalette /></ErrorBoundary>

      <ErrorBoundary quiet><Suspense fallback={null}>
      <AnimatePresence>{goalModal && <NewGoalModal key="goal" />}</AnimatePresence>
      <AnimatePresence>{lighten && <LightenModal key="lighten" />}</AnimatePresence>
      <AnimatePresence>{reflectGoal && <ReflectionModal key={`reflect-${reflectGoal}`} />}</AnimatePresence>
      <AnimatePresence>{nextOpen && <NextTaskModal key="next" />}</AnimatePresence>
      <AnimatePresence>{weekPlanOpen && <WeeklyPlanModal key="week" />}</AnimatePresence>
      <AnimatePresence>{windDown && <WindDown key="wind" />}</AnimatePresence>
      <AnimatePresence>{focus && <FocusTimer key={`focus-${focus.id}`} />}</AnimatePresence>
      <AnimatePresence mode="wait">{rewardQueue[0] && <RewardModal key={rewardQueue[0].id} item={rewardQueue[0]} />}</AnimatePresence>
      </Suspense></ErrorBoundary>

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            key={toastMsg.id} role="status" initial={{ opacity: 0, y: -12, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: -12, x: '-50%' }}
            className="fixed left-1/2 top-4 z-[80] flex w-max max-w-[calc(100vw-2rem)] items-center gap-3 rounded-2xl border border-oat bg-soft py-2 pl-4 pr-2 text-sm font-semibold text-charcoal shadow-lg"
            style={{ boxShadow: '0 10px 30px -12px rgba(21,27,44,.35)' }}
          >
            <span className="min-w-0">{toastMsg.msg}</span>
            {toastMsg.action ? (
              <button type="button" onClick={() => { dismissToast(); toastMsg.action.onClick(); }} className="shrink-0 rounded-full bg-rust px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-rust-strong">
                {toastMsg.action.label}
              </button>
            ) : <span className="w-2 shrink-0" />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
