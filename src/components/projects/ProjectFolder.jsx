import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CalendarDays, Palette, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { projectStats } from '../../lib/projects';
import { cn } from '../../lib/utils';

// A project shown as a real folder: a coloured folder with a tab, the project's papers peeking out (its first tasks,
// written on ruled paper), and a label on the front. Pointing at it lifts the papers; opening it swings the front
// open before the project fills the screen. Each folder can be given its own colour and sticker (goals.folder_color,
// goals.folder_icon, supabase/vision_board_2.sql); by default it takes its area's colour.

// The colours a folder can have. 0-3 follow the palette the user chose for the app.
export const FOLDER_COLORS = [
  { name: 'Main colour', bg: 'rgb(var(--rust))' },
  { name: 'Deep', bg: 'rgb(var(--deep))' },
  { name: 'Banner', bg: 'linear-gradient(150deg, rgb(var(--hero-from)), rgb(var(--hero-to)))' },
  { name: 'Strong', bg: 'rgb(var(--rust-strong))' },
  { name: 'Forest', bg: '#1F6F50' },
  { name: 'Terracotta', bg: '#B4532A' },
  { name: 'Plum', bg: '#5B3F8C' },
  { name: 'Graphite', bg: '#3D4450' },
];
const STICKERS = ['🤖', '🎓', '💼', '🚀', '💡', '🎨', '📚', '🛍️', '🏠', '🎉', '💻', '🙏', '🏃', '💰', '✈️', '🌱'];

/** What a project's folder is painted with. */
export const folderPaint = (project, category) => {
  const bg = (project.folder_color != null ? FOLDER_COLORS[project.folder_color]?.bg : null)
    ?? (category ? `linear-gradient(155deg, ${category.color}, ${category.color}D9 60%, rgb(var(--deep)))` : FOLDER_COLORS[0].bg);
  // a gradient gets a solid colour beneath it, so nothing behind the folder shows through
  return bg.startsWith('linear-gradient') ? `${bg}, rgb(var(--deep))` : bg;
};

export function FolderCard({ project, today, category, onOpen }) {
  const reduce = useReducedMotion();
  const [opening, setOpening] = useState(false);
  const [styling, setStyling] = useState(false);
  const s = projectStats(project, today);
  const done = project.status === 'COMPLETED';
  const paint = folderPaint(project, category);
  const papers = project.sub_plans.filter((t) => !t.parentId).slice(0, 4);
  const open = () => {
    if (reduce) { onOpen(); return; }
    setOpening(true);
    setTimeout(onOpen, 380);
  };

  return (
    <div className="group relative pt-5 [perspective:1200px]">
      {/* the back of the folder, with its tab */}
      <div className="absolute inset-x-0 bottom-0 top-5 rounded-2xl rounded-tl-none" style={{ background: paint }} aria-hidden="true">
        <div className="absolute inset-0 rounded-2xl rounded-tl-none bg-black/25" />
      </div>
      <div className="absolute left-0 top-0 h-7 w-2/5 rounded-t-xl" style={{ background: paint }} aria-hidden="true">
        <div className="absolute inset-0 rounded-t-xl bg-black/25" />
        <span className="absolute inset-x-3 top-1.5 truncate text-[10px] font-bold uppercase tracking-[0.16em] text-white/85">{category?.name ?? 'Project'}</span>
      </div>
      {/* the papers inside: its first tasks */}
      <div className="absolute inset-x-4 top-8 h-[62%] transition-transform duration-500 ease-out group-hover:-translate-y-3 group-focus-within:-translate-y-3" aria-hidden="true">
        <div className="absolute inset-0 rotate-[-3deg] rounded-lg bg-[rgb(var(--ivory))] shadow-sm" />
        <div className="absolute inset-0 rotate-[1.5deg] rounded-lg bg-[rgb(var(--soft))] px-4 pt-3 shadow-md"
          style={{ backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 17px, rgb(var(--oat) / .7) 17px 18px)' }}>
          {papers.map((t) => <p key={t.id} className={cn('truncate text-[11px] leading-[18px]', t.done ? 'text-faint line-through' : 'text-charcoal')}>{t.done ? '✓ ' : '○ '}{t.text}</p>)}
        </div>
      </div>
      {/* the front, which swings open */}
      <motion.button type="button" onClick={open} aria-label={`Open the ${project.title} folder: ${s.done} of ${s.total} tasks done`}
        animate={opening ? { rotateX: -62, y: 6 } : { rotateX: 0, y: 0 }} whileHover={reduce || opening ? undefined : { rotateX: -9 }} whileFocus={reduce || opening ? undefined : { rotateX: -9 }} transition={{ duration: 0.38, ease: [0.3, 0.7, 0.2, 1] }}
        style={{ background: paint, transformOrigin: 'bottom center', transformPerspective: 900 }}
        className="relative mt-16 flex min-h-[11.5rem] w-full flex-col rounded-2xl p-4 text-left text-white shadow-[0_-8px_18px_-10px_rgba(0,0,0,.45),0_18px_30px_-18px_rgba(0,0,0,.6)]">
        <span className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-b from-white/15 to-transparent" aria-hidden="true" />
        <span className="flex items-start justify-between gap-2">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/90 text-2xl shadow-md" aria-hidden="true">{project.folder_icon || '📁'}</span>
          {s.late > 0 && !done && <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-danger">{s.late} late</span>}
          {done && <span className="rotate-3 rounded-md border-2 border-white px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider">Finished</span>}
        </span>
        <span className="mt-3 line-clamp-2 break-words font-serif text-xl font-semibold leading-snug [text-shadow:0_1px_2px_rgba(0,0,0,.25)]">{project.title}</span>
        <span className="mt-auto pt-3">
          <span className="flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25"><span className="block h-full rounded-full bg-white" style={{ width: `${s.pct}%` }} /></span>
            <span className="text-xs font-bold tabular-nums">{s.pct}%</span>
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/85">
            <span className="tabular-nums">{s.done} of {s.total} tasks</span>
            {!done && s.daysLeft !== null && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />{s.daysLeft < 0 ? `${-s.daysLeft}d past due` : s.daysLeft === 0 ? 'Due today' : `${s.daysLeft}d left`}</span>}
          </span>
        </span>
      </motion.button>
      <button type="button" onClick={() => setStyling((v) => !v)} aria-expanded={styling} aria-label={`Design the ${project.title} folder`}
        className="absolute right-2 top-7 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/30 text-white transition-opacity hover:bg-black/50 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100">
        <Palette className="h-4 w-4" aria-hidden="true" />
      </button>
      {styling && <FolderStyler project={project} onClose={() => setStyling(false)} />}
    </div>
  );
}

/** Choose a folder's colour and sticker. */
function FolderStyler({ project, onClose }) {
  const { updateProject } = useApp();
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    window.addEventListener('keydown', k);
    document.addEventListener('mousedown', away);
    return () => { window.removeEventListener('keydown', k); document.removeEventListener('mousedown', away); };
  }, [onClose]);
  const set = (fields) => updateProject(project.id, fields, null);
  return (
    <div ref={ref} role="dialog" aria-label={`Design the ${project.title} folder`} className="absolute right-2 top-16 z-20 w-64 rounded-2xl border border-oat bg-soft p-3 text-charcoal shadow-xl">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold">Folder colour</p>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-6 w-6 place-items-center rounded text-muted hover:bg-oat/60"><X className="h-3.5 w-3.5" aria-hidden="true" /></button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => set({ folder_color: null })} aria-pressed={project.folder_color == null} className={cn('h-7 rounded-full border-2 px-2 text-[10px] font-bold', project.folder_color == null ? 'border-charcoal' : 'border-oat')}>Area</button>
        {FOLDER_COLORS.map((c, i) => (
          <button key={c.name} type="button" onClick={() => set({ folder_color: i })} aria-pressed={project.folder_color === i} aria-label={c.name}
            className={cn('h-7 w-7 rounded-full border-2', project.folder_color === i ? 'border-charcoal ring-2 ring-rust/40' : 'border-white')} style={{ background: c.bg }} />
        ))}
      </div>
      <p className="mt-3 text-xs font-bold">Sticker</p>
      <div className="mt-2 grid grid-cols-8 gap-1">
        {STICKERS.map((e) => (
          <button key={e} type="button" onClick={() => set({ folder_icon: e })} aria-pressed={project.folder_icon === e} aria-label={`Sticker ${e}`}
            className={cn('grid h-7 w-7 place-items-center rounded-lg text-lg hover:bg-oat/60', project.folder_icon === e && 'bg-rust/15 ring-1 ring-rust')}>{e}</button>
        ))}
      </div>
    </div>
  );
}
