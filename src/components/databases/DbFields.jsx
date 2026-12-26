import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Plus, Star, Trash2, X } from 'lucide-react';
import { COLORS, LIMITS, PROP_TYPES, coerce, colorHex, makeOption, retype, toValue } from '../../lib/databases';
import { cn } from '../../lib/utils';
import { TwoTapButton } from '../ui';
import Dialog, { labelCls } from '../projects/Dialog';

// The pieces a database is edited with: one cell's editor (in the table and in a row), the row dialog and the
// property dialog. See src/lib/databases.js for how values are stored.

export function Chip({ option }) {
  if (!option) return null;
  return (
    <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-oat bg-panel px-2 py-0.5 text-[11px] font-semibold text-charcoal">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorHex(option.color) }} aria-hidden="true" />
      <span className="truncate">{option.name}</span>
    </span>
  );
}

const inputCls = (compact) => (compact
  ? 'w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm text-charcoal hover:border-oat focus:border-rust focus:bg-soft focus:outline-none'
  : 'field mt-1');

/** Text, number and link: typed into a draft, saved when you leave the box or press Enter. */
function TypedCell({ prop, value, onCommit, compact, label, toast }) {
  const shown = (v) => (v === null || v === undefined ? '' : String(v));
  const [draft, setDraft] = useState(shown(coerce(prop, value)));
  const [editing, setEditing] = useState(false);
  useEffect(() => { setDraft(shown(coerce(prop, value))); }, [prop, value]);
  // A number reads with its thousands separators until you click into it
  const pretty = prop.type === 'number' && !editing && draft !== '' && Number.isFinite(Number(draft)) ? Number(draft).toLocaleString('en', { maximumFractionDigits: 2 }) : draft;
  const commit = () => {
    const before = shown(coerce(prop, value));
    if (draft === before) return;
    const v = toValue(prop, draft);
    if (v === undefined) {
      toast?.(prop.type === 'number' ? `${prop.name}: type a number.` : `${prop.name}: that isn't a web address.`);
      setDraft(before);
      return;
    }
    onCommit(v);
  };
  const link = prop.type === 'url' && coerce(prop, value);
  return (
    <span className="flex min-w-0 items-center gap-1">
      <input value={pretty} onChange={(e) => setDraft(e.target.value)} onFocus={() => setEditing(true)} onBlur={() => { setEditing(false); commit(); }} aria-label={label}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); if (compact) e.currentTarget.blur(); } if (e.key === 'Escape' && compact) { setDraft(shown(coerce(prop, value))); e.currentTarget.blur(); } }}
        inputMode={prop.type === 'number' ? 'decimal' : prop.type === 'url' ? 'url' : undefined} maxLength={prop.type === 'text' ? 2000 : 500}
        className={cn(inputCls(compact), prop.type === 'number' && 'text-right tabular-nums')} placeholder={compact ? '' : prop.type === 'url' ? 'https://' : ''} />
      {link && <a href={link} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded p-1 text-muted hover:text-rust" aria-label={`Open ${prop.name}`}><ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>}
    </span>
  );
}

function TagsCell({ prop, value, onCommit, compact, label }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const ids = coerce(prop, value);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', key, true); };
  }, [open]);
  const toggle = (id) => onCommit(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  return (
    <div ref={box} className={cn('relative min-w-0', !compact && 'mt-1')}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={label}
        className={cn('flex min-h-[32px] w-full flex-wrap items-center gap-1 text-left', compact ? 'rounded-md px-1.5 py-1 hover:bg-panel' : 'rounded-xl border border-oat bg-ivory px-3 py-2')}>
        {ids.length ? ids.map((id) => <Chip key={id} option={prop.options.find((o) => o.id === id)} />) : <span className="text-xs text-faint">{compact ? '' : 'Pick…'}</span>}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 max-h-64 w-56 overflow-y-auto rounded-xl border border-oat bg-soft p-1 shadow-xl" role="group" aria-label={`${prop.name} choices`}>
          {!prop.options?.length && <p className="px-2 py-1.5 text-xs text-muted">No choices yet. Add some from the column's menu.</p>}
          {prop.options?.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-panel">
              <input type="checkbox" checked={ids.includes(o.id)} onChange={() => toggle(o.id)} className="accent-rust" />
              <Chip option={o} />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function Stars({ prop, value, onCommit, label }) {
  const n = coerce(prop, value) ?? 0;
  return (
    <span className="flex items-center" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" onClick={() => onCommit(n === i ? null : i)} aria-label={`${i} star${i === 1 ? '' : 's'}`} aria-pressed={n >= i}
          className="rounded p-0.5 text-warning hover:scale-110">
          <Star className={cn('h-4 w-4', n >= i ? 'fill-current' : 'text-faint')} aria-hidden="true" />
        </button>
      ))}
    </span>
  );
}

/** One cell's editor. compact: in the table (no border until focused). onCommit(value) saves it. */
export function CellEditor({ prop, value, onCommit, compact = false, toast }) {
  const label = prop.name;
  switch (prop.type) {
    case 'select':
      return (
        <select value={coerce(prop, value) ?? ''} onChange={(e) => onCommit(e.target.value || null)} aria-label={label}
          className={cn(compact ? 'w-full min-w-0 cursor-pointer rounded-md border border-transparent bg-transparent px-1 py-1 text-sm text-charcoal hover:border-oat focus:border-rust focus:outline-none' : 'field mt-1 !py-1.5')}>
          <option value="">{compact ? '' : '—'}</option>
          {prop.options?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      );
    case 'multi': return <TagsCell prop={prop} value={value} onCommit={onCommit} compact={compact} label={label} />;
    case 'checkbox':
      return (
        <span className={cn('flex', compact ? 'justify-center' : 'mt-1')}>
          <input type="checkbox" checked={coerce(prop, value)} onChange={(e) => onCommit(e.target.checked)} aria-label={label} className="h-4 w-4 cursor-pointer accent-rust" />
        </span>
      );
    case 'date':
      return <input type="date" value={coerce(prop, value) ?? ''} onChange={(e) => onCommit(e.target.value || null)} aria-label={label} className={cn(inputCls(compact), compact && 'text-[13px]')} />;
    case 'rating': return <span className={cn('flex', !compact && 'mt-1')}><Stars prop={prop} value={value} onCommit={onCommit} label={label} /></span>;
    default: return <TypedCell prop={prop} value={value} onCommit={onCommit} compact={compact} label={label} toast={toast} />;
  }
}

/** A row with every property, and its notes. Saved with Save. */
export function RowDialog({ db, row, onSave, onDelete, onDuplicate, onClose, toast }) {
  const [title, setTitle] = useState(row.title);
  const [cells, setCells] = useState(row.cells);
  const [notes, setNotes] = useState(row.notes);
  const save = async (e) => {
    e.preventDefault();
    if (await onSave({ title, cells, notes })) onClose();
  };
  return (
    <Dialog title={`${db.icon ?? ''} ${db.name}`.trim()} onClose={onClose} onSubmit={save} wide>
      <label className={cn(labelCls, 'mt-3')}>Name
        <input className="field mt-1 !text-base !font-bold" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIMITS.title} placeholder="Untitled" autoFocus={!row.title} />
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {db.properties.map((p) => (
          <div key={p.id} className={cn('min-w-0', (p.type === 'text' || p.type === 'multi') && 'sm:col-span-2')}>
            <span className={labelCls}>{p.name}</span>
            <CellEditor prop={p} value={cells[p.id]} onCommit={(v) => setCells((c) => ({ ...c, [p.id]: v }))} toast={toast} />
          </div>
        ))}
      </div>
      <label className={cn(labelCls, 'mt-3')}>Notes
        <textarea className="field mt-1 min-h-[110px]" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={20000} placeholder="Anything else worth keeping" />
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="submit" className="rounded-xl bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong">Save</button>
        <button type="button" onClick={onClose} className="rounded-xl px-3 py-2 text-sm font-bold text-muted hover:text-charcoal">Cancel</button>
        <span className="flex-1" />
        <button type="button" onClick={async () => { if (await onDuplicate({ title, cells, notes })) onClose(); }} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-muted hover:bg-panel hover:text-charcoal">
          <Copy className="h-4 w-4" aria-hidden="true" />Duplicate
        </button>
        <TwoTapButton onConfirm={async () => { if (await onDelete()) onClose(); }} icon={Trash2} label="Delete row" confirmText="Tap again to delete"
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-muted hover:text-danger">Delete</TwoTapButton>
      </div>
    </Dialog>
  );
}

/** A property (column): its name, type and, for choices and tags, the choices. */
export function PropertyDialog({ db, prop, rows, isNew, onSave, onDelete, onClose }) {
  const [p, setP] = useState(prop);
  const [newOpt, setNewOpt] = useState('');
  const hidden = (db.views?.hidden ?? []).includes(prop.id);
  const [hide, setHide] = useState(hidden);
  const choices = p.type === 'select' || p.type === 'multi';
  const setOpt = (id, patch) => setP((x) => ({ ...x, options: x.options.map((o) => (o.id === id ? { ...o, ...patch } : o)) }));
  const addOpt = () => {
    const n = newOpt.trim().slice(0, 60);
    if (!n || (p.options ?? []).some((o) => o.name.toLowerCase() === n.toLowerCase()) || (p.options?.length ?? 0) >= LIMITS.options) return;
    setP((x) => ({ ...x, options: [...(x.options ?? []), makeOption(x, n)] }));
    setNewOpt('');
  };
  const save = async (e) => {
    e.preventDefault();
    const name = p.name.trim().slice(0, 60);
    if (!name) return;
    const options = choices ? (p.options ?? []).map((o) => ({ ...o, name: o.name.trim() || 'Untitled' })) : p.options;
    if (await onSave({ ...p, name, ...(options ? { options } : {}) }, hide)) onClose();
  };
  return (
    <Dialog title={isNew ? 'New property' : 'Property'} onClose={onClose} onSubmit={save}>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <label className={labelCls}>Name
          <input className="field mt-1" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} maxLength={60} required autoFocus />
        </label>
        <label className={labelCls}>Type
          <select className="field mt-1 !py-1.5" value={p.type} onChange={(e) => setP(retype(p, e.target.value, rows))}>
            {PROP_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
      </div>
      {!isNew && p.type !== prop.type && <p className="mt-2 text-xs text-muted">What is already in this column is kept and read as {PROP_TYPES.find((t) => t.id === p.type).label.toLowerCase()} where it can be.</p>}
      {choices && (
        <fieldset className="mt-4">
          <legend className={labelCls}>Choices</legend>
          <ul className="mt-1 grid gap-1.5">
            {(p.options ?? []).map((o) => (
              <li key={o.id} className="flex items-center gap-2">
                <select value={o.color} onChange={(e) => setOpt(o.id, { color: e.target.value })} aria-label={`Colour for ${o.name}`}
                  className="h-8 w-8 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-soft text-transparent ring-1 ring-oat" style={{ background: colorHex(o.color) }}>
                  {COLORS.map((c) => <option key={c.id} value={c.id} className="text-charcoal">{c.id}</option>)}
                </select>
                <input value={o.name} onChange={(e) => setOpt(o.id, { name: e.target.value })} maxLength={60} aria-label="Choice name" className="field !py-1.5" />
                <button type="button" onClick={() => setP((x) => ({ ...x, options: x.options.filter((y) => y.id !== o.id) }))} aria-label={`Remove ${o.name}`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"><X className="h-4 w-4" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <input value={newOpt} onChange={(e) => setNewOpt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOpt(); } }}
              maxLength={60} placeholder="New choice" aria-label="New choice" className="field !py-1.5" />
            <button type="button" onClick={addOpt} disabled={!newOpt.trim()} className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-oat px-3 text-sm font-bold text-charcoal hover:border-rust disabled:opacity-50">
              <Plus className="h-4 w-4" aria-hidden="true" />Add
            </button>
          </div>
        </fieldset>
      )}
      <label className="mt-4 flex items-center gap-2 text-sm text-charcoal">
        <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} className="h-4 w-4 accent-rust" />
        Hide this column in the table
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong"><Check className="h-4 w-4" aria-hidden="true" />{isNew ? 'Add property' : 'Save'}</button>
        <button type="button" onClick={onClose} className="rounded-xl px-3 py-2 text-sm font-bold text-muted hover:text-charcoal">Cancel</button>
        <span className="flex-1" />
        {!isNew && (
          <TwoTapButton onConfirm={async () => { if (await onDelete()) onClose(); }} icon={Trash2} label="Delete property" confirmText="Tap again to delete the column"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-muted hover:text-danger">Delete</TwoTapButton>
        )}
      </div>
    </Dialog>
  );
}
