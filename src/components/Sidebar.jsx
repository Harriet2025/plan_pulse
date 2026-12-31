import { BookMarked, CalendarDays, ChevronRight, ClipboardList, FileText, Flame, FolderKanban, LayoutDashboard, LifeBuoy, NotebookPen, Tags, BarChart3, Settings, LogOut, Telescope, Users, Wallet, Clapperboard } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Avatar, Logo, SectionIcon } from './ui';

export const TABS = [
  { id: 'active', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'planner', label: 'Planner', icon: ClipboardList },
  { id: 'goals', label: 'Goals', icon: BookMarked },
  { id: 'calendar', label: 'Calendar & events', icon: CalendarDays },
  { id: 'vision', label: 'Vision board', icon: Telescope },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'pages', label: 'Pages', icon: FileText },
  { id: 'journal', label: 'Journal', icon: NotebookPen },
  { id: 'partners', label: 'Partners', icon: Users },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'money', label: 'Money', icon: Wallet, menu: false },   // a dashboard you add (My dashboards), not a menu item
  { id: 'content', label: 'Content', icon: Clapperboard },
  { id: 'catchup', label: 'Catch up', icon: LifeBuoy },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'history', label: 'History & Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

// A full-height menu down the left edge, like a business app: the mark, the sections, then you and Sign out at the foot
export default function Sidebar() {
  const { user, view, setView, signOut, slipped, unreadTotal, pageId, closePage, projectId, closeProject } = useApp();

  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto border-r border-oat bg-soft md:flex lg:w-64" aria-label="Sidebar">
      <div className="flex h-16 shrink-0 items-center border-b border-oat px-5"><Logo /></div>

      <nav className="grid shrink-0 gap-0.5 px-3 py-4" role="tablist" aria-orientation="vertical" aria-label="Sections">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Workspace</p>
        {TABS.filter((x) => x.menu !== false).map(({ id, label }) => (
          <button key={id} type="button" role="tab" aria-selected={view === id || (view === 'area' && id === 'active')} onClick={() => (id === 'pages' && view === 'pages' && pageId ? closePage() : id === 'projects' && view === 'projects' && projectId ? closeProject() : setView(id))}
            className="tab flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium">
            <SectionIcon id={id} />
            {label}
            {id === 'partners' && unreadTotal > 0 && (
              <span className="ml-auto rounded-full bg-rust px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white" aria-label={`${unreadTotal} new`}>{unreadTotal}</span>
            )}
            {id === 'catchup' && slipped.length > 0 && (
              <span className="ml-auto rounded-full bg-raised px-2 py-0.5 text-[11px] font-semibold tabular-nums text-charcoal" aria-label={`${slipped.length} slipped`}>{slipped.length}</span>
            )}
          </button>
        ))}
      </nav>

      <div className="mt-auto grid gap-1 border-t border-oat p-3">
        <button type="button" onClick={() => setView('settings')} aria-label="Open your profile and settings"
          className="flex items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-panel">
          <Avatar user={user} className="h-9 w-9 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-charcoal">{user.display_name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-faint" aria-hidden="true" />
        </button>
        <button type="button" onClick={signOut} className="flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-muted hover:bg-danger/10 hover:text-danger">
          <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />Sign out
        </button>
      </div>
    </aside>
  );
}
