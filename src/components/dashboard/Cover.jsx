import { useEffect, useRef, useState } from 'react';
import { ImagePlus, MoveVertical, Trash2, X } from 'lucide-react';
import { coverUrl } from '../../api';
import { useApp } from '../../context/AppContext';
import { COVER_PRESETS, coverStyle } from '../../lib/covers';
import { cn } from '../../lib/utils';

// A dashboard's cover: a photo the user uploads (to tell School from Money at a glance, or to match their mood) or one
// of the drawn presets. "Change cover" opens a small panel: presets, upload a photo, move it up or down, remove it.
// The title and anything else passed as children sit on a dark veil at the bottom, in white.

export function useCover(board, categoryId) {
  const { boardFor } = useApp();
  const b = boardFor(board, categoryId);
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (b?.cover?.startsWith('photo:')) coverUrl(b.cover).then((u) => { if (alive) setUrl(u); }).catch(() => {});
    return () => { alive = false; };
  }, [b?.cover]);
  return { b, url };
}

export default function Cover({ board, categoryId = null, color, fallback = 'area', label, className, children, corner = 'top' }) {
  const { setCover, uploadCover, toast } = useApp();
  const { b, url } = useCover(board, categoryId);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [y, setY] = useState(b?.coverY ?? 50);
  const panel = useRef(null), fileRef = useRef(null), toggle = useRef(null);
  useEffect(() => setY(b?.coverY ?? 50), [b?.coverY]);
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (!panel.current?.contains(e.target) && !toggle.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') { setOpen(false); toggle.current?.focus(); } };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  const isPhoto = b?.cover?.startsWith('photo:');
  const current = b?.cover?.startsWith('preset:') ? b.cover.slice(7) : isPhoto ? null : fallback;
  const pick = (id) => setCover(board, categoryId, { cover: `preset:${id}` });
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const path = await uploadCover(file);
      await setCover(board, categoryId, { cover: path, coverY: 50 });
    } catch (ex) { toast(ex.message); }
    setBusy(false);
  };

  return (
    // The picture sits in its own clipped layer, so the Change cover panel can open past the cover's edge
    // A photo can be bright anywhere (sky, a white wall), so it gets an even shade plus a darker side behind the words,
    // and the words a soft shadow: the greeting stays bold and readable on any picture.
    <section className={cn('group/cover relative isolate rounded-3xl text-white', isPhoto && '[text-shadow:0_1px_3px_rgba(0,0,0,.6)]', open && 'z-30', className)} aria-label={label}>
      <div className="absolute inset-0 -z-10 overflow-hidden rounded-3xl" aria-hidden="true">
        <div className="absolute inset-0 bg-deep" style={coverStyle(b?.cover, { url, color, y, fallback })} />
        {isPhoto ? (
          <>
            <div className="absolute inset-0 bg-black/45" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/15 to-black/0" />
          </>
        ) : <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/25 to-black/0" />}
      </div>
      <div className={cn('absolute right-3 top-3 z-10', corner === 'bottom' && 'md:bottom-3 md:top-auto')}>
        <button ref={toggle} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog"
          aria-label={busy ? 'Uploading cover' : 'Change cover'}
          className={cn('inline-flex items-center gap-1.5 rounded-lg bg-black/35 p-2 text-xs font-bold text-white backdrop-blur transition-opacity hover:bg-black/50 [@media(hover:hover)]:px-2.5 [@media(hover:hover)]:py-1.5',
            !open && !busy && '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/cover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100')}>
          <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" /><span className="hidden [@media(hover:hover)]:inline">{busy ? 'Uploading…' : 'Change cover'}</span>
        </button>
        {open && (
          <div ref={panel} role="dialog" aria-label="Change cover" className={cn('absolute right-0 top-10 w-[min(20rem,calc(100vw-2.5rem))] rounded-2xl [text-shadow:none] border border-oat bg-soft p-3 text-charcoal shadow-xl', corner === 'bottom' && 'md:bottom-10 md:top-auto')}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold">Cover</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-oat/60"><X className="h-4 w-4" aria-hidden="true" /></button>
            </div>
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2 text-sm font-extrabold text-white hover:bg-primary-hover disabled:opacity-60">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />{busy ? 'Uploading…' : 'Upload a photo'}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} aria-label="Cover photo" />
            <p className="mt-1 text-center text-[11px] text-muted">JPG, PNG or WebP. Only you can see it.</p>
            {isPhoto && (
              <div className="mt-3 grid gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-muted">
                  <MoveVertical className="h-4 w-4 shrink-0" aria-hidden="true" />Move photo
                  <input type="range" min="0" max="100" value={y} onChange={(e) => setY(Number(e.target.value))}
                    onPointerUp={() => setCover(board, categoryId, { coverY: y })} onKeyUp={() => setCover(board, categoryId, { coverY: y })}
                    className="w-full accent-rust" aria-label="Photo position, top to bottom" />
                </label>
                <button type="button" onClick={() => pick(fallback)} className="inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold text-danger hover:bg-danger/10">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Remove photo
                </button>
              </div>
            )}
            <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-muted">Or pick one</p>
            <ul className="mt-1.5 grid grid-cols-5 gap-1.5">
              {COVER_PRESETS.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => pick(p.id)} aria-pressed={current === p.id} aria-label={p.name} title={p.name}
                    className={cn('h-10 w-full rounded-lg ring-offset-2 ring-offset-soft', current === p.id ? 'ring-2 ring-rust' : 'hover:opacity-85')} style={p.style(color)} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {children}
    </section>
  );
}

/** A small cover for cards (My dashboards): the same photo or preset, no controls. */
export function CoverThumb({ board, categoryId = null, color, fallback = 'area', className }) {
  const { b, url } = useCover(board, categoryId);
  return <div className={cn('bg-deep', className)} style={coverStyle(b?.cover, { url, color, y: b?.coverY ?? 50, fallback })} aria-hidden="true" />;
}
