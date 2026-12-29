import { useApp } from '../context/AppContext';
import { SectionIcon } from './ui';

// Seven fit on a phone: Categories is in the dashboard's filters, the Calendar opens from the Planner, History from the
// Journal page (and the dashboard's "View progress"), and Catch up from the dashboard's card, which shows whenever
// something has slipped. Home shows a dot while something has slipped, so that reminder is not lost.
const ITEMS = [
  { id: 'active', label: 'Home' },
  { id: 'planner', label: 'Planner' },
  { id: 'partners', label: 'Partners' },
  { id: 'pages', label: 'Pages' },
  { id: 'habits', label: 'Habits' },
  { id: 'journal', label: 'Journal' },
  { id: 'settings', label: 'Settings' },
];

// Phones only; the sidebar takes over from md up
export default function BottomNav() {
  const { view, setView, slipped, unreadTotal, pageId, closePage } = useApp();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 md:hidden" aria-label="Main">
      <div className="border-t border-oat bg-soft" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="grid grid-cols-7 gap-0.5 px-1 py-1" role="tablist">
          {ITEMS.map(({ id, label }) => (
            <button key={id} type="button" role="tab" aria-selected={view === id || (view === 'area' && id === 'active')} onClick={() => (id === 'pages' && view === 'pages' && pageId ? closePage() : setView(id))}
              className="tab relative flex min-h-[44px] min-w-0 flex-col items-center gap-1 rounded-md px-0 py-1.5 text-[10px] font-medium min-[380px]:text-[11px]">
              <SectionIcon id={id} className="h-6 w-6" iconClassName="h-5 w-5" />{label}
              {id === 'partners' && unreadTotal > 0 && (
                <span className="absolute right-1 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rust px-1 text-[10px] font-extrabold tabular-nums text-white" aria-label={`${unreadTotal} new`}>{unreadTotal}</span>
              )}
              {id === 'active' && slipped.length > 0 && (
                <span className="absolute right-[calc(50%-0.95rem)] top-1 h-2 w-2 rounded-full bg-rust" aria-label={`${slipped.length} slipped`} />
              )}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}
