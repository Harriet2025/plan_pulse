import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ImagePlus, Trash2, X } from 'lucide-react';
import { memoryUrl } from '../../api';
import { useApp } from '../../context/AppContext';
import { TwoTapButton } from '../ui';

/** Short-lived links to a list of photos: { [path]: url }. */
export function useLinks(photos) {
  const [links, setLinks] = useState({});
  const key = photos.map((p) => p.path).join('|');
  useEffect(() => {
    let alive = true;
    Promise.all(photos.map(async (p) => [p.path, await memoryUrl(p.path).catch(() => null)]))
      .then((pairs) => { if (alive) setLinks(Object.fromEntries(pairs)); });
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return links;
}

/**
 * The photos kept with an event, as memories: add several at once, tap one to see it big, give it a caption or
 * delete it. Only the owner can see them (a private bucket, short-lived links).
 */
export default function EventPhotos({ eventId }) {
  const { events, addEventPhotos } = useApp();
  const photos = events.find((e) => e.id === eventId)?.photos ?? [];
  const links = useLinks(photos);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);   // index of the photo shown big
  const fileRef = useRef(null);
  const onFiles = async (e) => {
    const files = [...(e.target.files ?? [])].slice(0, 20);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    await addEventPhotos(eventId, files);
    setBusy(false);
  };
  return (
    <section className="mt-4 rounded-2xl border border-oat bg-ivory p-3" aria-labelledby={`evPh${eventId}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={`evPh${eventId}`} className="text-sm font-extrabold text-charcoal">Photos{photos.length ? ` · ${photos.length}` : ''}</h3>
        <button type="button" disabled={busy || photos.length >= 50} onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-extrabold text-white hover:bg-primary-hover disabled:opacity-60">
          <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />{busy ? 'Adding…' : 'Add photos'}
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={onFiles} aria-label="Photos for this event" />
      </div>
      {photos.length ? (
        <ul className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}${p.caption ? `: ${p.caption}` : ''}`}
                className="block aspect-square w-full overflow-hidden rounded-lg bg-oat">
                {links[p.path] && <img src={links[p.path]} alt="" className="h-full w-full object-cover" loading="lazy" />}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-muted">Keep the memories: add the photos you took there. Only you can see them.</p>
      )}
      {open != null && photos[open] && <Viewer photos={photos} links={links} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Viewer({ photos, links, index, onIndex, onClose }) {
  const { deleteEventPhoto, captionEventPhoto } = useApp();
  const p = photos[index];
  const [caption, setCaption] = useState(p.caption ?? '');
  useEffect(() => setCaption(p.caption ?? ''), [p.id, p.caption]);
  const go = (d) => onIndex((index + d + photos.length) % photos.length);
  useEffect(() => {
    // Caught before the event form's own Escape, so Escape closes only the photo
    const key = (e) => {
      if (e.target instanceof HTMLInputElement && e.key !== 'Escape') return;
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });
  const saveCaption = () => { if ((caption.trim() || null) !== (p.caption ?? null)) captionEventPhoto(p.id, caption); };
  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col bg-black/90 p-3 md:p-6" role="dialog" aria-modal="true" aria-label={`Photo ${index + 1} of ${photos.length}`}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex items-center justify-between gap-2 text-white">
        <span className="text-sm font-bold tabular-nums">{index + 1} / {photos.length}</span>
        <button type="button" onClick={onClose} aria-label="Close photo" autoFocus className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/15"><X className="h-5 w-5" aria-hidden="true" /></button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        {links[p.path] && <img src={links[p.path]} alt={p.caption ?? `Photo ${index + 1}`} className="max-h-full max-w-full rounded-lg object-contain" />}
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-0 grid h-11 w-11 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70"><ChevronLeft className="h-6 w-6" aria-hidden="true" /></button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className="absolute right-0 grid h-11 w-11 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70"><ChevronRight className="h-6 w-6" aria-hidden="true" /></button>
          </>
        )}
      </div>
      <div className="mx-auto mt-3 flex w-full max-w-xl items-center gap-2">
        <input value={caption} onChange={(e) => setCaption(e.target.value)} onBlur={saveCaption} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
          maxLength={200} placeholder="Add a caption" aria-label="Caption" className="min-w-0 flex-1 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/60" />
        <TwoTapButton icon={Trash2} label="Delete photo" confirmText="Tap again to delete"
          onConfirm={async () => { const last = photos.length === 1; if (await deleteEventPhoto(p)) { if (last) onClose(); else onIndex(Math.min(index, photos.length - 2)); } }}
          className="shrink-0 rounded-lg px-3 py-2 text-xs font-bold text-white hover:bg-danger/30" armedClassName="bg-danger text-white">Delete</TwoTapButton>
      </div>
    </div>,
    document.body,
  );
}
