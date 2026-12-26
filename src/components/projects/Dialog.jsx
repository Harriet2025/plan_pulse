import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

/**
 * A centred dialog (a sheet from the bottom on phones), drawn on <body> like the calendar's event form.
 * As a form when onSubmit is given. Escape or a click outside closes it.
 */
export default function Dialog({ title, onClose, onSubmit, children, wide = false }) {
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [onClose]);
  const Box = onSubmit ? motion.form : motion.div;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 md:items-center md:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <Box onSubmit={onSubmit} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} role="dialog" aria-modal="true" aria-label={title}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-oat bg-soft p-5 shadow-2xl md:rounded-3xl ${wide ? 'md:max-w-xl' : 'md:max-w-lg'}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-charcoal">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-oat/60 hover:text-charcoal"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
        {children}
      </Box>
    </div>,
    document.body,
  );
}

export const labelCls = 'block text-[11px] font-semibold text-muted';
