import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { eventFields } from '../../lib/calendar';
import { cn } from '../../lib/utils';
import { TwoTapButton } from '../ui';
import EventPhotos from './EventPhotos';

const REPEATS = [['NONE', 'Does not repeat'], ['WEEKLY', 'Every week'], ['MONTHLY', 'Every month'], ['YEARLY', 'Every year']];
const REMINDERS = [['', 'No reminder'], ['0', 'When it starts'], ['5', '5 minutes before'], ['10', '10 minutes before'], ['15', '15 minutes before'],
  ['30', '30 minutes before'], ['60', '1 hour before'], ['120', '2 hours before'], ['1440', '1 day before']];
const plusHour = (t) => { const [h, m] = t.split(':').map(Number); return `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };

/**
 * Add or edit a calendar event, in a dialog. `event` edits it; otherwise `at` = { date, time? } prefills a new one.
 * onClose() closes it.
 */
export default function EventForm({ event, at, onClose }) {
  const { addEvent, editEvent, deleteEvent, categories } = useApp();
  const editing = !!event;
  const [f, setF] = useState(() => (event
    ? { title: event.title, start: event.start, end: event.end, allDay: !event.startTime, startTime: event.startTime ?? '09:00', endTime: event.endTime ?? '',
      repeat: event.repeat, until: event.until ?? '', categoryId: event.categoryId, location: event.location ?? '', notes: event.notes ?? '', remind: event.remind == null ? '' : String(event.remind) }
    : { title: '', start: at.date, end: at.date, allDay: !at.time, startTime: at.time ?? '09:00', endTime: at.time ? plusHour(at.time) : '10:00',
      repeat: 'NONE', until: '', categoryId: at.categoryId ?? null, location: '', notes: '', remind: '' }));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const { problem, fields } = eventFields(f);
  const box = useRef(null);

  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [onClose]);

  const save = async (e) => {
    e.preventDefault();
    setTried(true);
    if (problem || busy) return;
    setBusy(true);
    const ok = editing ? await editEvent(event.id, fields) : await addEvent(fields);
    setBusy(false);
    if (ok) onClose();
  };
  const label = 'block text-[11px] font-semibold text-muted';

  // Rendered on <body>, so a moving parent (page transitions) can't shift it off-centre
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 md:items-center md:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.form ref={box} onSubmit={save} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} role="dialog" aria-modal="true" aria-label={editing ? 'Edit event' : 'New event'}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-oat bg-soft p-5 shadow-2xl md:max-w-lg md:rounded-3xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-charcoal">{editing ? 'Edit event' : 'New event'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-oat/60 hover:text-charcoal"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>

        <label className={cn(label, 'mt-3')}>Name
          <input className="field mt-1" value={f.title} onChange={set('title')} placeholder="e.g. Statistics lecture, Kofi's birthday" maxLength={255} autoFocus />
        </label>

        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-charcoal">
          <input type="checkbox" className="h-4 w-4 accent-rust" checked={f.allDay} onChange={set('allDay')} />All day
        </label>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className={label}>Starts
            <input type="date" className="field mt-1 !py-1.5" value={f.start} required onChange={(e) => { const v = e.target.value; if (!v) return; setF((x) => ({ ...x, start: v, end: !x.end || x.end < v || x.end === x.start ? v : x.end })); }} />
          </label>
          <label className={label}>Ends
            <input type="date" className="field mt-1 !py-1.5" value={f.end} min={f.start} onChange={set('end')} />
          </label>
          {!f.allDay && (
            <>
              <label className={label}>From
                <input type="time" className="field mt-1 !py-1.5" value={f.startTime} required onChange={(e) => { const v = e.target.value; setF((x) => ({ ...x, startTime: v, endTime: x.endTime && x.end === x.start && x.endTime <= v && v ? plusHour(v) : x.endTime })); }} />
              </label>
              <label className={label}>To (optional)
                <input type="time" className="field mt-1 !py-1.5" value={f.endTime} onChange={set('endTime')} />
              </label>
            </>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className={label}>Repeat
            <select className="field mt-1 !py-1.5" value={f.repeat} onChange={set('repeat')}>
              {REPEATS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          {f.repeat !== 'NONE' && (
            <label className={label}>Until (optional)
              <input type="date" className="field mt-1 !py-1.5" value={f.until} min={f.start} onChange={set('until')} />
            </label>
          )}
          <label className={label}>Category
            <select className="field mt-1 !py-1.5" value={f.categoryId ?? ''} onChange={(e) => setF((x) => ({ ...x, categoryId: e.target.value ? Number(e.target.value) : null }))}>
              <option value="">None</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          {!f.allDay && (
            <label className={label}>Remind me
              <select className="field mt-1 !py-1.5" value={f.remind} onChange={set('remind')}>
                {REMINDERS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          )}
        </div>

        <label className={cn(label, 'mt-3')}>Where (optional)
          <input className="field mt-1" value={f.location} onChange={set('location')} maxLength={200} placeholder="e.g. Great Hall, Zoom" />
        </label>
        <label className={cn(label, 'mt-3')}>Notes (optional)
          <textarea className="field mt-1 min-h-[4.5rem]" value={f.notes} onChange={set('notes')} maxLength={2000} />
        </label>

        {editing ? <EventPhotos eventId={event.id} /> : <p className="mt-3 text-[11px] text-muted">After you add the event, you can keep photos with it.</p>}

        {!f.allDay && f.remind !== '' && <p className="mt-2 text-[11px] text-muted">Reminders show while Daylo is open in a tab or installed app.</p>}
        {problem && (tried || f.title) && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{problem}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="submit" disabled={busy} className="rounded-lg bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">{editing ? 'Save' : 'Add event'}</button>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">Cancel</button>
          {editing && (
            <TwoTapButton icon={Trash2} label="Delete event" confirmText={event.repeat !== 'NONE' ? 'Tap again: delete every time' : 'Tap again to delete'}
              onConfirm={async () => { if (await deleteEvent(event.id)) onClose(); }}
              className="ml-auto rounded-lg px-2.5 py-2 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger">Delete</TwoTapButton>
          )}
        </div>
      </motion.form>
    </div>,
    document.body,
  );
}
