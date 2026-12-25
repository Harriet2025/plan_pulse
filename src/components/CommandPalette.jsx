import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CornerDownLeft, FilePlus2, FileText, Plus, Search, Target } from 'lucide-react';
import * as api from '../api';
import { useApp } from '../context/AppContext';
import { nextPosition, pageTitle, recentPages } from '../lib/pages';
import { cn } from '../lib/utils';
import { TABS } from './Sidebar';

// "Find anything": Ctrl/⌘ + K anywhere (or the search button in the top bar). Jumps to a page (by its name or
// words inside it), a goal or a section, or starts a new page or goal. Arrow keys and Enter, or tap.

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

/** Formatting marks (**, __, ~~, `, links) left out of a search snippet. */
const unmark = (s) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[\[[a-z]+:[^\]]*\]\]/g, '').replace(/\*\*|__|~~|`|\*/g, '');

/** Search snippets come back with << >> around matches: show them as highlighted plain text, never as HTML. */
function Snippet({ text }) {
  const parts = unmark(String(text ?? '')).split(/(<<.*?>>)/g).filter(Boolean);
  return (
    <span className="block truncate text-[12px] text-muted">
      {parts.map((s, i) => (s.startsWith('<<') && s.endsWith('>>') ? <mark key={i} className="rounded-sm bg-rust/15 text-charcoal">{s.slice(2, -2)}</mark> : <span key={i}>{s}</span>))}
    </span>
  );
}

export default function CommandPalette() {
  const { goals, setView, openGoal, openPage, closePage, pageId, view, openGoalModal, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [index, setIndex] = useState(0);
  const [pages, setPages] = useState(null);
  const [hits, setHits] = useState([]);
  const inputRef = useRef(null);
  const backTo = useRef(null);

  const show = useCallback(() => {
    backTo.current = document.activeElement;
    setOpen(true); setQ(''); setIndex(0); setHits([]);
    api.listPages().then(setPages).catch(() => setPages([]));
  }, []);
  const hide = useCallback(() => {
    setOpen(false);
    const el = backTo.current;
    if (el && document.contains(el)) setTimeout(() => el.focus?.(), 0);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k' && !e.defaultPrevented) {
        e.preventDefault();
        if (open) hide(); else show();
      }
    };
    const onOpen = () => show();
    window.addEventListener('keydown', onKey);
    window.addEventListener('daylo:quickfind', onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('daylo:quickfind', onOpen); };
  }, [open, show, hide]);
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 0); }, [open]);

  // Words inside pages, from the server, a moment after typing stops
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) { setHits([]); return undefined; }
    let live = true;
    const t = setTimeout(() => { api.searchPages(term).then((r) => { if (live) setHits(r); }).catch(() => {}); }, 220);
    return () => { live = false; clearTimeout(t); };
  }, [q, open]);

  const go = (fn) => { hide(); fn(); };
  const newPage = async () => {
    try {
      const list = pages ?? await api.listPages();
      const p = await api.createPage({ position: nextPosition(list, null) });
      openPage(p.id);
    } catch (e) { toast(e.notReady ? 'Pages are not switched on yet.' : e.message); }
  };
  const toSection = (id) => { if (id === 'pages' && view === 'pages' && pageId) closePage(); else setView(id); };

  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    const has = (s) => String(s ?? '').toLowerCase().includes(term);
    const out = [];
    const actions = [
      { key: 'a-page', group: 'Create', label: 'New page', icon: FilePlus2, run: newPage },
      { key: 'a-goal', group: 'Create', label: 'New goal', icon: Plus, run: () => openGoalModal() },
    ];
    const live = (pages ?? []).filter((p) => !p.deleted_at);
    if (!term) {
      for (const p of recentPages(live, 5)) out.push({ key: `p${p.id}`, group: 'Recent pages', label: pageTitle(p), emoji: p.icon, icon: FileText, run: () => openPage(p.id) });
      out.push(...actions);
      for (const t of TABS) out.push({ key: `s-${t.id}`, group: 'Go to', label: t.label, icon: t.icon, run: () => toSection(t.id) });
      return out;
    }
    const seen = new Set();
    for (const p of live.filter((x) => has(pageTitle(x))).slice(0, 6)) { seen.add(p.id); out.push({ key: `p${p.id}`, group: 'Pages', label: pageTitle(p), emoji: p.icon, icon: FileText, run: () => openPage(p.id) }); }
    for (const h of hits) if (!seen.has(h.id) && out.length < 12) { seen.add(h.id); out.push({ key: `p${h.id}`, group: 'Pages', label: pageTitle(h), emoji: h.icon, icon: FileText, snippet: h.snippet, run: () => openPage(h.id) }); }
    for (const g of (goals ?? []).filter((x) => has(x.title)).slice(0, 6)) out.push({ key: `g${g.id}`, group: 'Goals', label: g.title, icon: Target, run: () => openGoal(g.id) });
    for (const t of TABS.filter((x) => has(x.label))) out.push({ key: `s-${t.id}`, group: 'Go to', label: t.label, icon: t.icon, run: () => toSection(t.id) });
    for (const a of actions.filter((x) => has(x.label))) out.push(a);
    out.push({ key: 'a-page-named', group: 'Create', label: `New page "${q.trim().slice(0, 60)}"`, icon: FilePlus2, run: async () => {
      try {
        const list = pages ?? await api.listPages();
        const p = await api.createPage({ position: nextPosition(list, null), title: q.trim().slice(0, 255) });
        openPage(p.id);
      } catch (e) { toast(e.message); }
    } });
    return out;
  }, [q, pages, hits, goals]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setIndex((i) => Math.min(i, Math.max(0, items.length - 1))); }, [items.length]);
  useEffect(() => { document.getElementById(`cmd-${index}`)?.scrollIntoView({ block: 'nearest' }); }, [index]);

  if (!open) return null;
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); hide(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setIndex((i) => (i + 1) % Math.max(1, items.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIndex((i) => (i - 1 + items.length) % Math.max(1, items.length)); }
    else if (e.key === 'Enter' && items[index]) { e.preventDefault(); go(items[index].run); }
    else if (e.key === 'Tab') e.preventDefault();   // the focus stays in the box while it is open
  };

  let lastGroup = null;
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-deep/50 px-3 pt-[10vh] backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) hide(); }}>
      <div role="dialog" aria-modal="true" aria-label="Find anything" className="w-full max-w-xl overflow-hidden rounded-2xl border border-oat bg-soft shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-oat px-4">
          <Search className="h-5 w-5 shrink-0 text-rust" aria-hidden="true" />
          <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setIndex(0); }} onKeyDown={onKey}
            role="combobox" aria-expanded="true" aria-controls="cmdList" aria-activedescendant={items[index] ? `cmd-${index}` : undefined} aria-autocomplete="list"
            aria-label="Find a page, goal or section" placeholder="Find a page, goal or section…"
            className="min-h-[56px] min-w-0 flex-1 bg-transparent text-base text-charcoal outline-none placeholder:text-faint" />
          <kbd className="hidden shrink-0 rounded-md border border-oat px-1.5 py-0.5 text-[11px] font-semibold text-muted sm:inline">Esc</kbd>
        </div>
        <ul id="cmdList" role="listbox" aria-label="Results" className="max-h-[min(60vh,28rem)] overflow-y-auto p-1.5">
          {items.map((it, i) => {
            const header = it.group !== lastGroup ? it.group : null;
            lastGroup = it.group;
            const Icon = it.icon;
            return (
              <li key={it.key} role="presentation">
                {header && <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted" aria-hidden="true">{header}</p>}
                <div id={`cmd-${i}`} role="option" aria-selected={i === index} onMouseMove={() => setIndex(i)} onClick={() => go(it.run)}
                  className={cn('flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5', i === index ? 'bg-rust/10' : '')}>
                  <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[15px] leading-none', i === index ? 'bg-soft text-rust-dark ring-1 ring-rust/30' : 'bg-panel text-muted')}>
                    {it.emoji ? <span aria-hidden="true">{it.emoji}</span> : <Icon className="h-4 w-4" aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-charcoal">{it.label}</span>
                    {it.snippet && <Snippet text={it.snippet} />}
                  </span>
                  {i === index && (it.group === 'Go to' ? <ArrowRight className="h-4 w-4 shrink-0 text-rust" aria-hidden="true" /> : <CornerDownLeft className="h-4 w-4 shrink-0 text-rust" aria-hidden="true" />)}
                </div>
              </li>
            );
          })}
          {pages === null && <li className="px-3 py-2 text-sm text-muted" role="presentation">Loading your pages…</li>}
        </ul>
        <p className="hidden border-t border-oat px-4 py-2 text-[11px] text-muted sm:block">↑ ↓ to choose · Enter to open · {MOD} K or Esc to close</p>
      </div>
    </div>
  );
}
