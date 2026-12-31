import { useEffect, useState } from 'react';
import { Ellipsis, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SectionIcon } from './ui';

// The phone menu: six sections that are used most, and More for the rest (a sheet that slides up). Home shows a dot
// while something has slipped, and Catch up inside More shows the count, so no reminder is lost.
const ITEMS = [
  { id: 'active', label: 'Home' },
  { id: 'planner', label: 'Planner' },
  { id: 'goals', label: 'Goals' },
  { id: 'projects', label: 'Projects' },
  { id: 'journal', label: 'Journal' },
  { id: 'partners', label: 'Partners' },
];
const MORE = [
  { id: 'vision', label: 'Vision board' },
  { id: 'pages', label: 'Pages' },
  { id: 'habits', label: 'Habits' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'content', label: 'Content' },
  { id: 'catchup', label: 'Catch up' },
  { id: 'categories', label: 'Categories' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' },
];

// Phones only; the sidebar takes over from md up
export default function BottomNav() {
  const { view, setView, slipped, unreadTotal, pageId, closePage, projectId, closeProject } = useApp();
  const [more, setMore] = useState(false);
  const go = (id) => {
    setMore(false);
    if (id === 'pages' && view === 'pages' && pageId) closePage();
    else if (id === 'projects' && view === 'projects' && projectId) closeProject();
    else setView(id);
  };
  const inMore = MORE.some((m) => m.id === view);
  useEffect(() => {
    if (!more) return undefined;
    const k = (e) => { if (e.key === 'Escape') setMore(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [more]);

  return (
    <>
      {more && (
        <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={() => setMore(false)} aria-hidden="true" />
      )}
      {more && (
        <div className="fixed inset-x-2 z-30 rounded-2xl border border-oat bg-soft p-3 shadow-xl md:hidden" style={{ bottom: 'calc(4.25rem + env(safe-area-inset-bottom, 0px))' }} role="dialog" aria-label="More sections">
          <div className="flex items-center justify-between px-1 pb-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted">More</p>
            <button type="button" onClick={() => setMore(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-oat/60"><X className="h-4 w-4" aria-hidden="true" /></button>
          </div>
          <ul className="grid grid-cols-3 gap-1.5">
            {MORE.map(({ id, label }) => (
              <li key={id}>
                <button type="button" onClick={() => go(id)} aria-current={view === id ? 'page' : undefined}
                  className="relative flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-oat bg-ivory px-1 py-2 text-xs font-semibold text-charcoal hover:border-rust aria-[current=page]:border-rust aria-[current=page]:text-rust-dark">
                  <SectionIcon id={id} className="h-6 w-6" iconClassName="h-5 w-5" />{label}
                  {id === 'catchup' && slipped.length > 0 && <span className="absolute right-2 top-2 rounded-full bg-rust px-1.5 text-[10px] font-extrabold tabular-nums text-white">{slipped.length}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-30 md:hidden" aria-label="Main">
        <div className="border-t border-oat bg-soft" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          <div className="grid grid-cols-7 gap-0.5 px-1 py-1" role="tablist">
            {ITEMS.map(({ id, label }) => (
              <button key={id} type="button" role="tab" aria-selected={!more && (view === id || (view === 'area' && id === 'active') || (view === 'money' && id === 'active'))} onClick={() => go(id)}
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
            <button type="button" role="tab" aria-selected={more || inMore} aria-expanded={more} aria-haspopup="dialog" onClick={() => setMore((m) => !m)}
              className="tab relative flex min-h-[44px] min-w-0 flex-col items-center gap-1 rounded-md px-0 py-1.5 text-[10px] font-medium min-[380px]:text-[11px]">
              <span className="tabicon grid h-6 w-6 shrink-0 place-items-center" aria-hidden="true"><Ellipsis className="h-5 w-5" strokeWidth={1.9} /></span>More
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
