import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Camera, ChevronLeft, ChevronRight, ImagePlus, Mail, Pencil, Plus, Trash2, Type, X } from 'lucide-react';
import * as api from '../../api';
import { useApp } from '../../context/AppContext';
import { catIcon } from '../../lib/constants';
import { letterIsOpen, letterOpens, yearClock } from '../../lib/vision';
import { cn } from '../../lib/utils';
import { useLinks } from '../calendar/EventPhotos';
import { TwoTapButton } from '../ui';
import Wheel from './Wheel';
import YearGoals from './YearGoals';

// The vision board: one per year (e.g. 2027), in the colours the user chose for the whole app.
//   - at the top, your own line ("Dream big.") and how far through the year you are;
//   - the board itself: a tile for each area of life (School, Work, Spiritual…) with a photo you choose for it;
//   - the year's goals, by quarter, each wearing its area's photo; the wheel of life, which moves by itself as goals
//     get done; a letter to yourself that stays sealed until the last day of the year;
//   - anything else you pin: photos and words.
// Stored in vision_items (supabase/vision_board.sql, vision_board_2.sql); every photo is private.

export const TONES = [
  { bg: 'rgb(var(--ivory))', fg: 'rgb(var(--charcoal))', border: 'rgb(var(--oat))', name: 'Paper' },
  { bg: 'rgb(var(--rust))', fg: '#fff', name: 'Main colour' },
  { bg: 'rgb(var(--deep))', fg: '#fff', name: 'Deep' },
  { bg: 'linear-gradient(150deg, rgb(var(--hero-from)), rgb(var(--hero-to)))', fg: '#fff', name: 'Banner' },
  { bg: 'rgb(var(--rust) / 0.12)', fg: 'rgb(var(--rust-dark))', name: 'Soft' },
  { bg: 'rgb(var(--charcoal))', fg: 'rgb(var(--soft))', name: 'Ink' },
];
const tilt = (id) => ((id * 37) % 7) - 3;
const firstYear = (d) => (d.getMonth() >= 10 ? d.getFullYear() + 1 : d.getFullYear());   // from November, plan next year
// Which tiles of the board stand tall: a steady rhythm, like a magazine page
// The mosaic: the areas are laid in columns of equal height, and the tiles in a column share it, so the board is
// always a clean rectangle whatever the number of areas (a column with one tile gets one tall photo).
const ORDER = [1, 3, 0, 2];
function mosaic(n, cols) {
  const per = Array.from({ length: cols }, (_, c) => Math.floor(n / cols) + (ORDER.filter((x) => x < cols).indexOf(c) < n % cols ? 1 : 0));
  const out = [];
  per.forEach((k, c) => {
    let row = 1;
    for (let j = 0; j < k; j++) { const span = Math.floor(12 / k) + (j < 12 % k ? 1 : 0); out.push({ col: c + 1, row, span }); row += span; }
  });
  return { cells: out, tall: Math.max(2, ...per) };
}
function useWide() {
  const q = '(min-width: 768px)';
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(q).matches);
  useEffect(() => { const m = window.matchMedia?.(q); if (!m) return undefined; const f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return wide;
}
const dots = { backgroundImage: 'radial-gradient(rgb(var(--rust) / 0.16) 1.2px, transparent 1.3px)', backgroundSize: '18px 18px' };

export default function VisionView() {
  const { now, goals, categories, toast } = useApp();
  const reduce = useReducedMotion();
  const [year, setYear] = useState(() => firstYear(now));
  const [data, setData] = useState(null);   // { ready, items }
  const [area, setArea] = useState('all');
  const [writing, setWriting] = useState(null);   // null | kind ('words' | 'theme' | 'quote' | 'letter') | the item being edited
  const [busy, setBusy] = useState(false);
  const wide = useWide();
  const lifeAreas = useMemo(() => categories.filter((c) => c.name !== 'Others'), [categories]);
  const cols = Math.max(1, Math.min(wide ? 4 : 2, lifeAreas.length));
  const layout = mosaic(lifeAreas.length, cols);
  const fileRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    api.getVision(year).then((d) => alive && setData(d)).catch((e) => { if (alive) { setData({ ready: true, items: [] }); toast(e.message); } });
    return () => { alive = false; };
  }, [year]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = data?.items ?? [];
  const one = (kind) => items.find((i) => i.kind === kind);
  const theme = one('theme'), quote = one('quote'), letter = one('letter');
  const areaPhotos = items.filter((i) => i.kind === 'area');
  const pins = items.filter((i) => i.kind === 'photo' || i.kind === 'words');
  const shown = area === 'all' ? pins : pins.filter((i) => String(i.categoryId) === area);
  const photos = useMemo(() => items.filter((i) => i.path), [items]);
  const links = useLinks(photos);
  const areaUrl = (id) => { const p = areaPhotos.find((x) => x.categoryId === id); return p ? links[p.path] : null; };
  const clock = yearClock(year, now);
  const yearGoals = goals.filter((g) => g.kind !== 'project' && (g.due_date ?? '').startsWith(String(year)));

  const put = (item) => setData((d) => ({ ...d, items: [...d.items.filter((x) => x.id !== item.id && !(item.kind === 'area' && x.kind === 'area' && x.categoryId === item.categoryId)), item] }));
  const remove = async (item) => {
    try { await api.deleteVision(item); setData((d) => ({ ...d, items: d.items.filter((x) => x.id !== item.id) })); }
    catch (e) { toast(e.message); }
  };
  const onFiles = async (e) => {
    const files = [...(e.target.files ?? [])].slice(0, 12);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    let added = 0;
    for (const f of files) {
      try { put(await api.addVisionPhoto(year, f, { categoryId: area === 'all' ? null : Number(area) })); added += 1; }
      catch (ex) { toast(ex.message); break; }
    }
    if (added) toast(added === 1 ? 'Photo pinned.' : `${added} photos pinned.`);
    setBusy(false);
  };
  const setAreaPhoto = async (categoryId, file) => {
    try { put(await api.addVisionPhoto(year, file, { kind: 'area', categoryId, replaces: areaPhotos.find((x) => x.categoryId === categoryId) ?? null })); }
    catch (ex) { toast(ex.message); }
  };

  const [first, ...rest] = (quote?.body ?? 'Dream big.').split(' ');
  const notReady = data?.ready === false;

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-6">
      {/* The top: your line, the year and how far through it you are */}
      <header className="relative isolate overflow-hidden rounded-3xl px-1 pb-1 pt-2 md:px-2">
        <div className="absolute inset-0 -z-10 opacity-70" style={dots} aria-hidden="true" />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.22em] text-rust-dark">
              <span>Life · Goals & vision</span>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={() => setYear((y) => y - 1)} aria-label={`${year - 1} vision board`} className="grid h-6 w-6 place-items-center rounded-full hover:bg-rust/10"><ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /></button>
              <span className="tabular-nums">{year}</span>
              <button type="button" onClick={() => setYear((y) => y + 1)} aria-label={`${year + 1} vision board`} className="grid h-6 w-6 place-items-center rounded-full hover:bg-rust/10"><ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
            </div>
            <h2 className="mt-1 break-words font-serif text-4xl font-semibold leading-[1.05] tracking-tight text-charcoal md:text-6xl">
              <button type="button" onClick={() => !notReady && setWriting(quote ?? 'quote')} className="group text-left" aria-label={`Your line for ${year}: ${quote?.body ?? 'Dream big.'} Change it`}>
                {first} {rest.length > 0 && <em className="font-medium italic text-rust">{rest.join(' ')}</em>}
                <Pencil className="ml-2 inline h-5 w-5 text-faint opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
              </button>
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy || !data || notReady} className="inline-flex items-center gap-1.5 rounded-full border border-oat bg-soft px-4 py-2 text-sm font-bold text-charcoal hover:border-rust disabled:opacity-50">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />{busy ? 'Pinning…' : 'Pin photos'}
            </button>
            <button type="button" onClick={() => setWriting('words')} disabled={!data || notReady} className="inline-flex items-center gap-1.5 rounded-full bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">
              <Type className="h-4 w-4" aria-hidden="true" />Pin words
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={onFiles} aria-label="Photos for the vision board" />
          </div>
        </div>
        {/* The year as a ribbon */}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
          <div className="flex min-w-[12rem] flex-1 items-center gap-3">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-oat"><motion.span className="block h-full rounded-full bg-rust" initial={reduce ? false : { width: 0 }} animate={{ width: `${clock.pct}%` }} transition={{ duration: 1.1, ease: 'easeOut' }} /></span>
            <span className="shrink-0 font-semibold text-charcoal">
              {clock.state === 'before' ? `${year} starts in ${clock.startsIn} day${clock.startsIn === 1 ? '' : 's'}` : clock.state === 'after' ? `${year} is complete` : `Day ${clock.day} of ${clock.days} · ${clock.left} to go`}
            </span>
          </div>
          <span><b className="tabular-nums text-charcoal">{pins.length + areaPhotos.length}</b> dreams pinned</span>
          <span><b className="tabular-nums text-charcoal">{yearGoals.filter((g) => g.status === 'COMPLETED').length}</b> of <b className="tabular-nums text-charcoal">{yearGoals.length}</b> goals reached</span>
        </div>
      </header>

      {notReady ? (
        <p className="rounded-2xl border border-dashed border-oat p-6 text-center text-sm text-muted">The vision board needs a one-time database update before it can save. It will be ready soon.</p>
      ) : (
        <>
          {/* The board: an area of life in every tile, each with its own photo */}
          <section className="rounded-3xl border border-oat bg-soft p-4 md:p-6" aria-labelledby="boardH">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h3 id="boardH" className="font-serif text-2xl font-semibold text-charcoal">Vision board</h3>
                <p className="text-xs text-muted">{lifeAreas.length} areas of your life in {year}. Tap a tile to give it a photo.</p>
              </div>
              {theme ? (
                <button type="button" onClick={() => setWriting(theme)} className="text-right" aria-label={`Word of the year: ${theme.body}. Change it`}>
                  <span className="block text-[10px] font-bold uppercase tracking-[0.25em] text-muted">Word of the year</span>
                  <span className="font-hand text-4xl font-semibold leading-none text-rust">{theme.body}</span>
                </button>
              ) : <button type="button" onClick={() => setWriting('theme')} disabled={!data} className="font-hand text-2xl font-semibold text-rust hover:underline disabled:opacity-50">Choose your word of the year</button>}
            </div>
            <ul className="mt-5 grid gap-2.5 md:gap-3" aria-label={`Areas of life, ${year}`}
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: 'repeat(12, minmax(0, 1fr))', height: `${layout.tall * (wide ? 9.5 : 8.5)}rem` }}>
              {lifeAreas.map((c, i) => <AreaTile key={c.id} cat={c} url={areaUrl(c.id)} has={areaPhotos.some((x) => x.categoryId === c.id)} cell={layout.cells[i]} index={i}
                onPick={(f) => setAreaPhoto(c.id, f)} onRemove={() => remove(areaPhotos.find((x) => x.categoryId === c.id))} />)}
            </ul>
          </section>

          {/* The year's goals beside the wheel of life and the letter */}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <YearGoals year={year} areaUrl={areaUrl} />
            <div className="grid content-start gap-6">
              <Wheel year={year} />
              <Letter year={year} letter={letter} onWrite={() => setWriting(letter ?? 'letter')} />
            </div>
          </div>

          {/* Everything else you pinned */}
          <section aria-labelledby="pinsH">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 id="pinsH" className="font-serif text-2xl font-semibold text-charcoal">Pinned dreams</h3>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
                <button type="button" aria-pressed={area === 'all'} onClick={() => setArea('all')} className={chip(area === 'all')}>Everything</button>
                {categories.filter((c) => pins.some((p) => p.categoryId === c.id)).map((c) => (
                  <button key={c.id} type="button" aria-pressed={area === String(c.id)} onClick={() => setArea(String(c.id))} className={chip(area === String(c.id))}>{c.name}</button>
                ))}
              </div>
            </div>
            {!data ? <p className="py-10 text-center text-sm text-muted">Loading your board…</p> : !shown.length ? (
              <p className="mt-3 rounded-3xl border-2 border-dashed border-oat px-6 py-8 text-center text-sm text-muted">Pin photos and words for anything else you dream of in {year}: a place, a feeling, a line to live by.</p>
            ) : (
              <ul className="mt-4 columns-2 gap-4 md:columns-3 xl:columns-4" aria-label={`Pinned dreams ${year}`}>
                {shown.map((it) => (
                  <li key={it.id} className="mb-5 inline-block w-full break-inside-avoid pt-2" style={{ transform: `rotate(${tilt(it.id) * 0.4}deg)` }}>
                    <Pin item={it} url={links[it.path]} onEdit={() => setWriting(it)} onDelete={() => remove(it)} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {writing && (
        <TextForm year={year} start={typeof writing === 'object' ? writing : null} kind={typeof writing === 'object' ? writing.kind : writing}
          defaultArea={area === 'all' ? null : Number(area)} onClose={() => setWriting(null)} onSaved={(item) => { put(item); setWriting(null); }} />
      )}
    </div>
  );
}

const chip = (on) => cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold', on ? 'border-rust bg-rust text-white' : 'border-oat bg-soft text-charcoal hover:border-rust');

/** One area's tile: its photo (or, until one is chosen, its colour and icon), and a frosted label. */
function AreaTile({ cat, url, has, cell, index, onPick, onRemove }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const Icon = catIcon(cat.name);
  const pick = (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); };
  return (
    <motion.li initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 12) * 0.04, duration: 0.4 }}
      className="group relative min-h-0 overflow-hidden rounded-2xl" style={{ gridColumn: cell.col, gridRow: `${cell.row} / span ${cell.span}` }}>
      <button type="button" onClick={() => ref.current?.click()} className="absolute inset-0 h-full w-full" aria-label={`${has ? 'Change' : 'Choose'} the photo for ${cat.name}`}>
        {url ? <img src={url} alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
          : (
            <span className="grid h-full w-full place-items-center" style={{ background: `linear-gradient(160deg, ${cat.color}, ${cat.color}CC 55%, rgb(var(--deep)))` }}>
              <Icon className="h-16 w-16 text-white/25" strokeWidth={1.4} aria-hidden="true" />
              {!has && <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-1 text-[10px] font-bold text-white"><Camera className="h-3 w-3" aria-hidden="true" />Add a photo</span>}
            </span>
          )}
      </button>
      <span className="pointer-events-none absolute inset-x-2 bottom-2 rounded-xl border border-white/50 bg-white/75 px-3 py-1 text-center font-hand text-xl font-semibold leading-tight text-[#2A2A2A] backdrop-blur-sm">{cat.name}</span>
      {has && (
        <span className="absolute right-2 top-2 flex gap-1 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100">
          <TwoTapButton icon={Trash2} label={`Remove the ${cat.name} photo`} confirmText="Tap again" onConfirm={onRemove}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-black/45 px-2.5 text-xs font-bold text-white hover:bg-black/65" armedClassName="!bg-danger" />
        </span>
      )}
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} aria-label={`Photo for ${cat.name}`} />
    </motion.li>
  );
}

/** A letter to yourself: sealed until the last day of its year. */
function Letter({ year, letter, onWrite }) {
  const { now } = useApp();
  const open = letterIsOpen(year, now);
  const [peek, setPeek] = useState(false);
  const day = letterOpens(year).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <section className="relative overflow-hidden rounded-3xl border border-oat bg-soft p-5" aria-labelledby="letterH">
      <h3 id="letterH" className="flex items-center gap-2 font-serif text-xl font-semibold text-charcoal"><Mail className="h-5 w-5 text-rust" aria-hidden="true" />A letter to future me</h3>
      {!letter ? (
        <>
          <p className="mt-1 text-sm text-muted">Write to the person you will be on {day}. It stays sealed until then.</p>
          <button type="button" onClick={onWrite} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong"><Pencil className="h-4 w-4" aria-hidden="true" />Write my letter</button>
        </>
      ) : open || peek ? (
        <>
          <p className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-ivory p-4 font-hand text-xl leading-snug text-charcoal">{letter.body}</p>
          <button type="button" onClick={onWrite} className="mt-2 text-sm font-semibold text-rust-dark hover:underline">Edit the letter</button>
        </>
      ) : (
        <>
          {/* The envelope, sealed with wax in the main colour */}
          <div className="relative mx-auto mt-4 aspect-[16/10] w-full max-w-[17rem] rounded-xl border border-oat bg-ivory shadow-inner" aria-hidden="true">
            <div className="absolute inset-x-0 top-0 h-1/2 rounded-t-xl border-b border-oat bg-panel [clip-path:polygon(0_0,100%_0,50%_100%)]" />
            <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-rust font-serif text-sm font-bold italic text-white shadow-md">{String(year).slice(2)}</span>
          </div>
          <p className="mt-3 text-center text-sm text-charcoal">Sealed until <b>{day}</b>.</p>
          <div className="mt-1 flex justify-center">
            <TwoTapButton label="Open the letter early" confirmText="Tap again to open it early" onConfirm={() => setPeek(true)}
              className="text-xs font-semibold text-muted hover:text-charcoal" armedClassName="text-rust-dark">Open it early</TwoTapButton>
          </div>
        </>
      )}
    </section>
  );
}

function Pin({ item, url, onEdit, onDelete }) {
  const { categories } = useApp();
  const cat = categories.find((c) => c.id === item.categoryId);
  const tone = TONES[item.tone] ?? TONES[0];
  const tools = (
    <span className="absolute right-2 top-2 flex gap-1 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100">
      <button type="button" onClick={onEdit} aria-label="Edit" className="grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white hover:bg-black/65"><Pencil className="h-3.5 w-3.5" aria-hidden="true" /></button>
      <TwoTapButton icon={Trash2} label="Remove from the board" confirmText="Tap again" onConfirm={onDelete}
        className="inline-flex h-8 items-center gap-1 rounded-full bg-black/45 px-2.5 text-xs font-bold text-white hover:bg-black/65" armedClassName="!bg-danger" />
    </span>
  );
  const tag = cat && <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold opacity-80"><span className="h-1.5 w-1.5 rounded-full" style={{ background: cat.color }} aria-hidden="true" />{cat.name}</span>;
  if (item.kind === 'photo') {
    return (
      <figure className="group relative rounded-2xl bg-soft p-2 pb-3 shadow-[0_10px_24px_-12px_rgba(0,0,0,.45)]">
        <span className="absolute left-1/2 top-0 h-4 w-16 -translate-x-1/2 -translate-y-1/2 rotate-[-2deg] bg-white/60 shadow-sm" aria-hidden="true" />
        {url ? <img src={url} alt={item.body || 'A photo on your vision board'} className="w-full rounded-xl object-cover" loading="lazy" />
          : <div className="aspect-[4/3] w-full animate-pulse rounded-xl bg-oat" />}
        {(item.body || cat) && <figcaption className="px-1 pt-2 text-charcoal">{item.body && <span className="block font-hand text-xl leading-snug">{item.body}</span>}{tag}</figcaption>}
        {tools}
      </figure>
    );
  }
  return (
    <div className="group relative rounded-2xl px-5 py-6 shadow-[0_10px_24px_-12px_rgba(0,0,0,.45)]" style={{ background: tone.bg, color: tone.fg, border: tone.border ? `1px solid ${tone.border}` : undefined }}>
      <p className="whitespace-pre-wrap break-words font-serif text-2xl font-semibold leading-snug">{item.body}</p>
      {tag}
      {tools}
    </div>
  );
}

const TITLES = { theme: (y) => `Your word of the year for ${y}`, quote: (y) => `Your line for ${y}`, letter: (y) => `A letter to you, on 31 December ${y}`, photo: () => 'Photo caption', words: () => 'Words for your board' };

function TextForm({ year, start, kind, defaultArea, onClose, onSaved }) {
  const { categories, toast } = useApp();
  const [body, setBody] = useState(start?.body ?? '');
  const [areaId, setAreaId] = useState(start ? start.categoryId : defaultArea);
  const [tone, setTone] = useState(start?.tone ?? 1);
  const [busy, setBusy] = useState(false);
  const short = kind === 'theme' || kind === 'quote', isPhoto = kind === 'photo', isLetter = kind === 'letter';
  const withArea = kind === 'words' || isPhoto;
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const item = start
        ? await api.updateVision(start.id, { body, ...(withArea ? { categoryId: areaId ?? null } : {}), ...(kind === 'words' ? { tone } : {}) })
        : await api.addVisionText(year, kind, body, { categoryId: withArea ? areaId : null, tone });
      onSaved(item);
    } catch (ex) { toast(ex.message); }
    setBusy(false);
  };
  const title = TITLES[kind]?.(year) ?? 'Edit';
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form onSubmit={save} role="dialog" aria-modal="true" aria-label={title} className={cn('w-full rounded-2xl border border-oat bg-soft p-5 shadow-xl', isLetter ? 'max-w-xl' : 'max-w-md')}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-serif text-xl font-semibold text-charcoal">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-oat/60"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
        {short ? (
          <input className="field mt-3 font-serif text-lg" value={body} onChange={(e) => setBody(e.target.value)} maxLength={kind === 'theme' ? 40 : 80} autoFocus required
            placeholder={kind === 'theme' ? 'e.g. Discipline, Growth, Courage' : 'e.g. Dream big. / This is my year.'} aria-label={kind === 'theme' ? 'Word of the year' : 'Your line'} />
        ) : (
          <textarea className={cn('field mt-3 resize-none', isLetter ? 'min-h-[16rem] font-hand text-xl leading-snug' : 'min-h-[6rem]')} value={body} onChange={(e) => setBody(e.target.value)}
            maxLength={isLetter ? 4000 : 300} required={!isPhoto} autoFocus aria-label={isLetter ? 'Your letter' : isPhoto ? 'Caption' : 'Words'}
            placeholder={isLetter ? `Dear me,\n\nBy the time you read this, ${year} is ending. I hope…` : isPhoto ? 'What this photo means to you (optional)' : 'e.g. Graduate with a first class'} />
        )}
        {isLetter && <p className="mt-1 text-xs text-muted">It stays sealed until 31 December {year}. Only you can read it.</p>}
        {withArea && (
          <label className="mt-3 block text-[11px] font-semibold text-muted">Area of life
            <select className="field mt-1 !py-2" value={areaId ?? ''} onChange={(e) => setAreaId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">None</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        )}
        {kind === 'words' && (
          <fieldset className="mt-3">
            <legend className="text-[11px] font-semibold text-muted">Card colour</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {TONES.map((t, i) => (
                <button key={t.name} type="button" aria-pressed={tone === i} aria-label={t.name} onClick={() => setTone(i)}
                  className={cn('h-8 w-8 rounded-full border-2', tone === i ? 'border-charcoal ring-2 ring-rust/40' : 'border-oat')} style={{ background: t.bg }} />
              ))}
            </div>
          </fieldset>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-bold text-muted hover:bg-oat/60">Cancel</button>
          <button type="submit" disabled={busy || (!isPhoto && !body.trim())} className="inline-flex items-center gap-1.5 rounded-lg bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">
            <Plus className="h-4 w-4" aria-hidden="true" />{start ? 'Save' : isLetter ? 'Seal it' : 'Pin it'}
          </button>
        </div>
      </form>
    </div>
  );
}
