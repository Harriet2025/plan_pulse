import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, FilePlus2, FileText, Plus, RotateCcw, Trash2 } from 'lucide-react';
import * as api from '../../api';
import { useApp } from '../../context/AppContext';
import { ancestors, childrenMap, nextPosition, pageTitle, trashEntries } from '../../lib/pages';
import { cn, fmtWhen } from '../../lib/utils';
import { TwoTapButton, cardShadow } from '../ui';
import PageEditor from './PageEditor';

// Pages: your own nested pages (docs/pages-phase-1.md). Wide screens show the page list beside the open page;
// phones show the list, then the page (its Back returns to the list).

/** One page in the tree, with its sub-pages under it when opened. */
function TreeItem({ page, kids, depth, openId, expanded, onToggle, onOpen, onAdd }) {
  const children = kids.get(page.id) ?? [];
  const isOpen = expanded.has(page.id);
  const current = page.id === openId;
  return (
    <li>
      <div className={cn('group flex min-h-[40px] items-center rounded-md pr-1 text-sm', current ? 'bg-rust/10 text-rust-dark' : 'text-charcoal hover:bg-panel')}
        style={{ paddingLeft: `${depth * 14 + 2}px` }}>
        {children.length ? (
          <button type="button" onClick={() => onToggle(page.id)} aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'Show'} pages inside ${pageTitle(page)}`}
            className="grid h-8 w-7 shrink-0 place-items-center rounded text-faint hover:text-charcoal">
            <ChevronRight className={cn('h-3.5 w-3.5 transition-transform', isOpen && 'rotate-90')} aria-hidden="true" />
          </button>
        ) : <span className="w-7 shrink-0" aria-hidden="true" />}
        <button type="button" onClick={() => onOpen(page.id)} aria-current={current ? 'page' : undefined}
          className={cn('flex min-w-0 flex-1 items-center gap-2 py-2 text-left', current && 'font-semibold')}>
          {page.icon ? <span className="w-4 shrink-0 text-center text-[15px] leading-none" aria-hidden="true">{page.icon}</span>
            : <FileText className="h-4 w-4 shrink-0 text-faint" aria-hidden="true" />}
          <span className={cn('truncate', !page.title?.trim() && 'text-muted')}>{pageTitle(page)}</span>
        </button>
        <button type="button" onClick={() => onAdd(page.id)} aria-label={`Add a page inside ${pageTitle(page)}`} title="Add a page inside"
          className="grid h-8 w-8 shrink-0 place-items-center rounded text-faint opacity-0 hover:bg-oat/60 hover:text-charcoal focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      {isOpen && children.length > 0 && (
        <ul>
          {children.map((c) => <TreeItem key={c.id} page={c} kids={kids} depth={depth + 1} openId={openId} expanded={expanded} onToggle={onToggle} onOpen={onOpen} onAdd={onAdd} />)}
        </ul>
      )}
    </li>
  );
}

/** Pages in the trash: one entry per delete, to restore or delete for good. */
function Trash({ list, onRestore, onPurge }) {
  const entries = trashEntries(list);
  const [open, setOpen] = useState(false);
  if (!entries.length) return null;
  return (
    <div className="mt-3 border-t border-oat pt-3">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-medium text-muted hover:bg-panel hover:text-charcoal">
        <Trash2 className="h-4 w-4" aria-hidden="true" />Trash<span className="ml-auto tabular-nums">{entries.length}</span>
      </button>
      {open && (
        <ul className="mt-1 grid gap-1">
          <li className="px-2 pb-1 text-[11px] text-muted">Pages here are deleted for good after 30 days.</li>
          {entries.map((e) => (
            <li key={e.id} className="rounded-lg border border-oat bg-ivory px-2.5 py-2">
              <p className="truncate text-[13px] font-semibold text-charcoal">{e.icon ? `${e.icon} ` : ''}{pageTitle(e)}</p>
              <p className="text-[11px] text-muted">{e.inside ? `With ${e.inside} page${e.inside === 1 ? '' : 's'} inside · ` : ''}Deleted {fmtWhen(e.deleted_at)}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button type="button" onClick={() => onRestore(e.id)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-rust-dark hover:bg-oat/60">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />Restore
                </button>
                <TwoTapButton onConfirm={() => onPurge(e.id)} confirmText="Tap again to delete for good" label={`Delete ${pageTitle(e)} for good`}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger">Delete for good</TwoTapButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const PLACED = {
  'top-level': 'Restored at the top level, because the page it was in is still in the trash.',
  'parent-gone': 'Restored at the top level, because the page it was in was deleted.',
};

export default function PagesView() {
  const { pageId, openPage, closePage, toast } = useApp();
  const [list, setList] = useState(null);       // every page, without content (null while loading)
  const [notReady, setNotReady] = useState(false);
  const [expanded, setExpanded] = useState(() => new Set());
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setList(await api.listPages()); }
    catch (e) { if (e.notReady) setNotReady(true); else toast(e.message); setList((l) => l ?? []); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const kids = useMemo(() => childrenMap(list ?? []), [list]);
  const top = kids.get(null) ?? [];

  // Opening a page unfolds it and its parents, so it and its sub-pages can be seen in the tree
  useEffect(() => {
    if (!list || !pageId) return;
    const up = [...ancestors(list, pageId).map((p) => p.id), pageId];
    if (up.some((id) => !expanded.has(id))) setExpanded((s) => new Set([...s, ...up]));
  }, [list, pageId]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id) => setExpanded((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const create = async (parentId = null) => {
    if (busy || !list) return;
    setBusy(true);
    try {
      const p = await api.createPage({ parent_id: parentId, position: nextPosition(list, parentId) });
      setList((l) => [...l, p]);
      if (parentId) setExpanded((s) => new Set([...s, parentId]));
      openPage(p.id);
    } catch (e) { toast(e.notReady ? 'Pages are not switched on yet.' : e.message); }
    setBusy(false);
  };

  /** The open page changed its title or icon: keep the tree in step without reloading. */
  const onMeta = useCallback((id, patch) => setList((l) => l?.map((p) => (p.id === id ? { ...p, ...patch } : p))), []);

  const restore = async (id) => {
    try {
      const r = await api.restorePage(id);
      await load();
      toast(PLACED[r?.placement] ?? `Restored ${r?.restored > 1 ? `${r.restored} pages` : 'the page'}.`);
    } catch (e) { toast(e.message); }
  };
  const purge = async (id) => {
    try { const n = await api.purgePage(id); await load(); toast(n > 1 ? `${n} pages deleted for good.` : 'Deleted for good.'); }
    catch (e) { toast(e.message); }
  };
  const onTrashed = async (id, count) => {
    closePage();
    await load();
    toast(count > 1 ? `Moved to the trash, with ${count - 1} page${count === 2 ? '' : 's'} inside.` : 'Moved to the trash.', { action: { label: 'Undo', onClick: () => restore(id) } });
  };

  if (notReady) {
    return (
      <section className="mx-auto max-w-2xl rounded-3xl border border-oat bg-soft p-6 text-sm text-charcoal" style={cardShadow}>
        Pages need a one-time database update before they can be used (<code>supabase/pages.sql</code>).
      </section>
    );
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,1fr)]">
      <nav aria-label="Your pages" className={cn('rounded-3xl border border-oat bg-soft p-3 lg:sticky lg:top-6 lg:block', pageId && 'hidden')} style={cardShadow}>
        <div className="mb-2 flex items-center justify-between gap-2 px-2 pt-1">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Your pages</h2>
          <button type="button" onClick={() => create(null)} disabled={busy || !list}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-rust px-3 py-1.5 text-sm font-bold text-white hover:bg-rust-strong disabled:opacity-60">
            <Plus className="h-4 w-4" aria-hidden="true" />New page
          </button>
        </div>
        {!list ? <p className="px-2 py-4 text-sm text-muted">Loading…</p>
          : top.length ? (
            <ul className="grid">
              {top.map((p) => <TreeItem key={p.id} page={p} kids={kids} depth={0} openId={pageId} expanded={expanded} onToggle={toggle} onOpen={openPage} onAdd={create} />)}
            </ul>
          ) : <p className="px-2 py-3 text-sm text-muted">No pages yet.</p>}
        {list && <Trash list={list} onRestore={restore} onPurge={purge} />}
      </nav>

      <div className={cn('min-w-0', !pageId && 'hidden lg:block')}>
        {pageId ? (
          <PageEditor key={pageId} id={pageId} list={list ?? []} onMeta={onMeta} onTrashed={onTrashed} onAddInside={create}
            onRestored={load} onCopyMade={(p) => setList((l) => [...(l ?? []), p])} />
        ) : (
          <section className="grid place-items-center rounded-3xl border-2 border-dashed border-blush/50 bg-ivory px-6 py-16 text-center">
            <FilePlus2 className="h-8 w-8 text-faint" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-extrabold text-charcoal">{top.length ? 'Open a page, or start a new one' : 'Your first page'}</h2>
            <p className="mt-1 max-w-sm text-sm text-muted">Notes, plans, recipes, lecture notes, a business idea. Put pages inside pages to keep things together.</p>
            <button type="button" onClick={() => create(null)} disabled={busy || !list}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-rust px-4 py-2 text-sm font-bold text-white hover:bg-rust-strong disabled:opacity-60">
              <Plus className="h-4 w-4" aria-hidden="true" />New page
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
