import { useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../lib/utils';

// Sober, desaturated colours that sit beside the slate / navy palette and stay readable with white icons on them
export const CATEGORY_COLORS = ['#3B6690', '#2F4A6D', '#5E5A85', '#2F7470', '#4A7A58', '#8A6440', '#6F6A3C', '#5B6573', '#7A4E4E', '#3E6B7E', '#56606E', '#4D5E3F'];

/** Name and colour for a personal category. `initial` fills it in for renaming. Calls onSave(name, color). */
export default function CategoryForm({ initial, onSave, onCancel, saveLabel = 'Add category', compact = false }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [color, setColor] = useState(initial?.color ?? CATEGORY_COLORS[0]);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!name.trim()) return;
    setBusy(true);
    await onSave(name.trim(), color);
    setBusy(false);
  };
  return (
    // A div, not a form, so it can sit inside the goal form without nesting forms
    <div className={cn('rounded-2xl border border-rust/40 bg-soft', compact ? 'p-3' : 'p-4')} onKeyDown={(e) => { if (e.key === 'Enter') submit(e); }}>
      <label className="block text-[11px] font-semibold text-muted">Name
        <input className="field mt-1 !py-2" maxLength={40} placeholder="e.g. Content creation" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <p className="mt-2.5 text-[11px] font-semibold text-muted">Colour</p>
      <div className="mt-1 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Colour">
        {CATEGORY_COLORS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)}
            className={cn('grid h-7 w-7 place-items-center rounded-full ring-offset-2 ring-offset-soft transition-transform hover:scale-110', color === c && 'ring-2 ring-charcoal')} style={{ background: c }}>
            {color === c && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3.5} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={submit} disabled={busy || !name.trim()} className="rounded-lg bg-rust px-3.5 py-2 text-xs font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">{busy ? 'Saving…' : saveLabel}</button>
        {onCancel && <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-xs font-bold text-muted hover:bg-oat/60 hover:text-charcoal">Cancel</button>}
      </div>
    </div>
  );
}
