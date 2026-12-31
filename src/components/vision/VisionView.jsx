import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, Pencil, Plus, Target, Trash2, Type, X } from 'lucide-react';
import * as api from '../../api';
import { useApp } from '../../context/AppContext';
import { catIcon } from '../../lib/constants';
import { cn, progressOf } from '../../lib/utils';
import { useLinks } from '../calendar/EventPhotos';
import { InfoTip, TwoTapButton } from '../ui';

// The vision board: one board per year (e.g. 2027) with the pictures and words of what you want that year to hold,
// your word of the year, and your yearly goals, which pin themselves. Items can belong to an area of life, and the
// board can be filtered by area. Stored in vision_items (supabase/vision_board.sql); photos are private.

// Word cards: a few calm tones from the theme, so the board matches the palette the user chose
const TONES = [
  { bg: 'rgb(var(--ivory))', fg: 'rgb(var(--charcoal))', border: 'rgb(var(--oat))', name: 'Paper' },
  { bg: 'rgb(var(--rust))', fg: '#fff', name: 'Main colour' },
  { bg: 'rgb(var(--deep))', fg: '#fff', name: 'Deep' },
  { bg: 'linear-gradient(150deg, rgb(var(--hero-from)), rgb(var(--hero-to)))', fg: '#fff', name: 'Banner' },
  { bg: '#1F6F50', fg: '#fff', name: 'Green' },
  { bg: '#E9DFC9', fg: '#2B2418', name: 'Sand' },
];
const tilt = (id) => ((id * 37) % 7) - 3;   // a slight, steady tilt per item (-3 to 3), like pinned paper
const firstYear = (d) => (d.getMonth() >= 10 ? d.getFullYear() + 1 : d.getFullYear());   // from November, plan next year

export default function VisionView() {
  const { now, goals, categories, toast, openGoalPage } = useApp();
  const [year, setYear] = useState(() => firstYear(now));
  const [data, setData] = useState(null);   // { ready, items }
  const [area, setArea] = useState('all');
  const [writing, setWriting] = useState(null);   // null | 'words' | 'theme' | item being edited
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    api.getVision(year).then((d) => alive && setData(d)).catch((e) => { if (alive) { setData({ ready: true, items: [] }); toast(e.message); } });
    return () => { alive = false; };
  }, [year]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = data?.items ?? [];
  const theme = items.find((i) => i.kind === 'theme');
  const yearGoals = goals.filter((g) => g.kind !== 'project' && g.timeframe === 'YEARLY' && (g.due_date ?? '').startsWith(String(year)));
  const pinned = useMemo(() => {
    const list = [
      ...items.filter((i) => i.kind !== 'theme').map((i) => ({ ...i, key: `v${i.id}` })),
      ...yearGoals.map((g) => ({ key: `g${g.id}`, kind: 'goal', goal: g, categoryId: g.category_id, id: g.id })),
    ];
    return area === 'all' ? list : list.filter((i) => String(i.categoryId) === area);
  }, [items, yearGoals, area]);
  const areasUsed = categories.filter((c) => items.some((i) => i.categoryId === c.id) || yearGoals.some((g) => g.category_id === c.id));
  const photos = useMemo(() => items.filter((i) => i.kind === 'photo'), [items]);
  const links = useLinks(photos);

  const put = (item) => setData((d) => ({ ...d, items: d.items.some((x) => x.id === item.id) ? d.items.map((x) => (x.id === item.id ? item : x)) : [...d.items, item] }));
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

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-5">
      {/* The year, big, with its word */}
      <section className="rounded-3xl border border-oat bg-soft px-5 py-6 text-center md:px-10 md:py-9" aria-labelledby="visH">
        <div className="flex items-center justify-center gap-2">
          <button type="button" onClick={() => setYear((y) => y - 1)} aria-label={`${year - 1} board`} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-oat/60 hover:text-charcoal"><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
          <h2 id="visH" className="font-display text-3xl font-extrabold tracking-tight text-charcoal md:text-5xl">My {year} vision</h2>
          <button type="button" onClick={() => setYear((y) => y + 1)} aria-label={`${year + 1} board`} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-oat/60 hover:text-charcoal"><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
          <InfoTip text="Pin what you want this year to hold: photos, words, your word of the year. Your yearly goals pin themselves. Only you can see it." label="About the vision board" align="right" />
        </div>
        {data?.ready !== false && (
          theme ? (
            <button type="button" onClick={() => setWriting(theme)} className="group mt-4 inline-flex items-center gap-2 rounded-xl px-3 py-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-muted">Word of the year</span>
              <span className="font-display text-2xl font-extrabold text-rust-dark md:text-3xl">{theme.body}</span>
              <Pencil className="h-4 w-4 text-faint opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-label="Change" />
            </button>
          ) : (
            <button type="button" onClick={() => setWriting('theme')} className="mt-4 text-sm font-semibold text-rust-dark hover:underline">Choose your word of the year</button>
          )
        )}
      </section>

      {data?.ready === false ? (
        <p className="rounded-2xl border border-dashed border-oat p-6 text-center text-sm text-muted">The vision board needs a one-time database update before it can save. It will be ready soon.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
              <button type="button" aria-pressed={area === 'all'} onClick={() => setArea('all')} className={chip(area === 'all')}>Everything</button>
              {areasUsed.map((c) => {
                const Icon = catIcon(c.name);
                return <button key={c.id} type="button" aria-pressed={area === String(c.id)} onClick={() => setArea(String(c.id))} className={chip(area === String(c.id))}><Icon className="h-3.5 w-3.5" style={{ color: area === String(c.id) ? undefined : c.color }} aria-hidden="true" />{c.name}</button>;
              })}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy || !data} className="inline-flex items-center gap-1.5 rounded-xl border border-oat bg-soft px-3.5 py-2 text-sm font-bold text-charcoal hover:border-rust disabled:opacity-50">
                <ImagePlus className="h-4 w-4" aria-hidden="true" />{busy ? 'Pinning…' : 'Add photos'}
              </button>
              <button type="button" onClick={() => setWriting('words')} disabled={!data} className="inline-flex items-center gap-1.5 rounded-xl bg-rust px-3.5 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">
                <Type className="h-4 w-4" aria-hidden="true" />Add words
              </button>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={onFiles} aria-label="Photos for the vision board" />
            </div>
          </div>

          {!data ? <p className="py-10 text-center text-sm text-muted">Loading your board…</p> : !pinned.length ? (
            <div className="rounded-3xl border-2 border-dashed border-oat px-6 py-12 text-center">
              <p className="font-display text-xl font-extrabold text-charcoal">{area === 'all' ? `Start your ${year} board` : 'Nothing pinned for this area yet'}</p>
              <ul className="mx-auto mt-3 grid max-w-md gap-1 text-sm text-muted">
                <li>A photo of a place you want to go, or the life you are building</li>
                <li>Words: “Graduate with a first class”, “Run a half marathon”</li>
                <li>Your yearly goals for {year} appear here by themselves</li>
              </ul>
            </div>
          ) : (
            <ul className="columns-2 gap-4 md:columns-3 xl:columns-4" aria-label={`Vision board ${year}`}>
              {pinned.map((it) => (
                <li key={it.key} className="mb-5 inline-block w-full break-inside-avoid pt-2" style={{ transform: `rotate(${tilt(it.id) * 0.4}deg)` }}>
                  {it.kind === 'goal' ? <GoalPin goal={it.goal} onOpen={() => openGoalPage('own', it.goal.id)} />
                    : <Pin item={it} url={links[it.path]} onEdit={() => setWriting(it)} onDelete={() => remove(it)} />}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {writing && (
        <WordsForm year={year} start={typeof writing === 'object' ? writing : null} kind={typeof writing === 'object' ? writing.kind : writing}
          defaultArea={area === 'all' ? null : Number(area)} onClose={() => setWriting(null)} onSaved={(item) => { put(item); setWriting(null); }} />
      )}
    </div>
  );
}

const chip = (on) => cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold', on ? 'border-rust bg-rust text-white' : 'border-oat bg-soft text-charcoal hover:border-rust');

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
        {(item.body || cat) && <figcaption className="px-1 pt-2 text-charcoal">{item.body && <span className="block font-display text-[15px] italic leading-snug">{item.body}</span>}{tag}</figcaption>}
        {tools}
      </figure>
    );
  }
  return (
    <div className="group relative rounded-2xl px-5 py-6 shadow-[0_10px_24px_-12px_rgba(0,0,0,.45)]" style={{ background: tone.bg, color: tone.fg, border: tone.border ? `1px solid ${tone.border}` : undefined }}>
      <p className="whitespace-pre-wrap break-words font-display text-xl font-extrabold leading-snug">{item.body}</p>
      {tag}
      {tools}
    </div>
  );
}

function GoalPin({ goal, onOpen }) {
  const { categories } = useApp();
  const cat = categories.find((c) => c.id === goal.category_id);
  const pct = progressOf(goal);
  const done = goal.status === 'COMPLETED';
  return (
    <button type="button" onClick={onOpen} className="block w-full rounded-2xl border border-oat bg-soft p-4 text-left shadow-[0_10px_24px_-12px_rgba(0,0,0,.35)] hover:border-rust">
      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-muted"><Target className="h-3.5 w-3.5" aria-hidden="true" />Yearly goal</span>
      <span className="mt-1 block font-display text-lg font-extrabold leading-snug text-charcoal">{goal.title}</span>
      <span className="mt-3 flex items-center gap-2">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-oat"><span className={cn('block h-full rounded-full', done ? 'bg-success' : 'bg-rust')} style={{ width: `${pct}%` }} /></span>
        <span className="text-xs font-bold tabular-nums text-muted">{done ? 'Reached' : `${pct}%`}</span>
      </span>
      {cat && <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-muted"><span className="h-1.5 w-1.5 rounded-full" style={{ background: cat.color }} aria-hidden="true" />{cat.name}</span>}
    </button>
  );
}

function WordsForm({ year, start, kind, defaultArea, onClose, onSaved }) {
  const { categories, toast } = useApp();
  const [body, setBody] = useState(start?.body ?? '');
  const [areaId, setAreaId] = useState(start ? start.categoryId : defaultArea);
  const [tone, setTone] = useState(start?.tone ?? (kind === 'words' ? 1 : 0));
  const [busy, setBusy] = useState(false);
  const isTheme = kind === 'theme', isPhoto = kind === 'photo';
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
        ? await api.updateVision(start.id, isTheme ? { body } : { body, categoryId: areaId ?? null, ...(isPhoto ? {} : { tone }) })
        : await api.addVisionText(year, kind, body, { categoryId: isTheme ? null : areaId, tone });
      onSaved(item);
    } catch (ex) { toast(ex.message); }
    setBusy(false);
  };
  const title = isTheme ? `Your word of the year for ${year}` : isPhoto ? 'Photo caption' : start ? 'Edit words' : 'Add words to your board';
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form onSubmit={save} role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-md rounded-2xl border border-oat bg-soft p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold text-charcoal">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-oat/60"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
        {isTheme ? (
          <input className="field mt-3 text-lg font-bold" value={body} onChange={(e) => setBody(e.target.value)} maxLength={40} placeholder="e.g. Discipline, Growth, Courage" aria-label="Word of the year" autoFocus required />
        ) : (
          <textarea className="field mt-3 min-h-[6rem] resize-none" value={body} onChange={(e) => setBody(e.target.value)} maxLength={300} required={!isPhoto} autoFocus
            placeholder={isPhoto ? 'What this photo means to you (optional)' : 'e.g. Graduate with a first class'} aria-label={isPhoto ? 'Caption' : 'Words'} />
        )}
        {!isTheme && (
          <label className="mt-3 block text-[11px] font-semibold text-muted">Area of life
            <select className="field mt-1 !py-2" value={areaId ?? ''} onChange={(e) => setAreaId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">None</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        )}
        {!isTheme && !isPhoto && (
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
          <button type="submit" disabled={busy || (!isPhoto && !body.trim())} className="inline-flex items-center gap-1.5 rounded-lg bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50"><Plus className="h-4 w-4" aria-hidden="true" />{start ? 'Save' : 'Pin it'}</button>
        </div>
      </form>
    </div>
  );
}
