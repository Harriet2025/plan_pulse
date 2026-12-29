import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { planArea } from '../../lib/areas';
import { addDays, localDate } from '../../lib/utils';

/** Plans and habits that are not in any area yet: repeating ones, and one-off plans from the last week on. */
export function useUnsorted() {
  const { dayPlans, goals, now } = useApp();
  return useMemo(() => {
    const from = localDate(addDays(now, -7));
    return dayPlans.filter((p) => !planArea(p, goals) && (p.repeat !== 'NONE' || p.date >= from))
      .sort((a, b) => (a.kind === b.kind ? a.title.localeCompare(b.title) : a.kind === 'habit' ? 1 : -1));
  }, [dayPlans, goals, now]);
}

/**
 * One list of everything without an area, each with the areas to choose from. Choosing one files it straight away
 * and it leaves the list, so the user can go down it once and be done.
 */
export default function SortAreas({ onClose }) {
  const { categories, editDayPlan } = useApp();
  const list = useUnsorted();
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const put = (p, id) => {
    const c = categories.find((x) => x.id === id);
    if (c) editDayPlan(p.id, { categoryId: c.id }, `“${p.title}” is now under ${c.name}.`);
  };
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center md:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} role="dialog" aria-modal="true" aria-labelledby="sortH"
        className="flex max-h-[88vh] w-full flex-col rounded-t-3xl border border-oat bg-soft shadow-2xl md:max-w-lg md:rounded-3xl">
        <div className="flex items-start justify-between gap-2 p-5 pb-3">
          <div>
            <h2 id="sortH" className="text-lg font-extrabold text-charcoal">Sort your plans into areas</h2>
            <p className="mt-0.5 text-sm text-muted">Say what each one is for, like School or Health. Then it counts on that area&apos;s dashboard and in your charts.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" autoFocus className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-oat/60 hover:text-charcoal"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
        <ul className="grid gap-2 overflow-y-auto px-5 pb-5">
          {list.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-oat bg-ivory p-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-charcoal">{p.icon ? `${p.icon} ` : ''}{p.title}</span>
                <span className="block text-xs text-muted">{p.kind === 'habit' ? 'Habit' : p.repeat !== 'NONE' ? 'Repeats' : 'Plan'}{p.start ? ` · ${p.start}` : ''}</span>
              </span>
              <select aria-label={`Area for ${p.title}`} defaultValue="" onChange={(e) => put(p, Number(e.target.value))} className="field w-36 shrink-0 !py-1.5 text-sm">
                <option value="" disabled>Choose…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </li>
          ))}
          {!list.length && <li className="rounded-xl border border-dashed border-oat py-8 text-center text-sm font-semibold text-charcoal">All sorted. Everything is in an area.</li>}
        </ul>
      </motion.div>
    </div>,
    document.body,
  );
}
