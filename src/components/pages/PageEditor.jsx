import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, FileDown, FilePlus2, FileText, RotateCcw, Rows3, SmilePlus, Trash2, X } from 'lucide-react';
import * as api from '../../api';
import { useApp } from '../../context/AppContext';
import { blocksToMarkdown } from '../../lib/markdown';
import { ancestors, nextPosition, pageTitle } from '../../lib/pages';
import { cn } from '../../lib/utils';
import BlockEditor from '../BlockEditor';
import EmojiPicker from '../EmojiPicker';
import { TwoTapButton, cardShadow } from '../ui';

// One page: where it sits, its icon and title, and its content in the same block editor goal pages use.
// It saves 0.9 s after you stop typing. Each save says which version it started from; if the page was changed
// somewhere else first, nothing is overwritten and you choose what happens (docs/pages-phase-1.md, 6.1).
// The editor runs with its fuller set (formatting, more block types, nesting); "Blocks" and "Document" are two
// views of the same content, and the choice is saved with the page.

/** "Saving…", "Saved", or what went wrong (the same wording as goal pages). */
function SaveState({ state }) {
  const text = { saving: 'Saving…', saved: 'Saved', dirty: 'Editing…', error: 'Not saved. Retrying when you edit again.' }[state];
  if (!text) return null;
  return <span className={cn('text-xs', state === 'error' ? 'text-danger' : 'text-muted')} aria-live="polite">{text}</span>;
}

const ActionButton = ({ icon: Icon, children, ...rest }) => (
  <button type="button" {...rest} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-oat bg-soft px-3 py-1.5 text-sm font-semibold text-charcoal hover:border-rust disabled:opacity-50">
    <Icon className="h-4 w-4 text-muted" aria-hidden="true" />{children}
  </button>
);

/** Blocks or Document: two ways to look at the same page. */
function ModeSwitch({ mode, onChange, disabled }) {
  return (
    <div role="radiogroup" aria-label="View" className="inline-flex min-h-[36px] items-center rounded-lg border border-oat bg-panel p-0.5">
      {[['blocks', Rows3, 'Blocks'], ['document', FileText, 'Document']].map(([m, Icon, name]) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} disabled={disabled} onClick={() => onChange(m)}
          className={cn('inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-semibold transition-colors', mode === m ? 'bg-soft text-charcoal shadow-sm' : 'text-muted hover:text-charcoal')}>
          <Icon className={cn('h-4 w-4', mode === m ? 'text-rust' : '')} aria-hidden="true" />{name}
        </button>
      ))}
    </div>
  );
}

/** Saves the page as a Markdown file. */
function downloadMarkdown(page) {
  const name = (pageTitle(page).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Untitled');
  const url = URL.createObjectURL(new Blob([blocksToMarkdown(page.blocks, pageTitle(page))], { type: 'text/markdown;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.md` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Shown when the page was changed on another device or tab while you were editing it here. */
function Conflict({ onKeepMine, onUseNewer, onKeepBoth, busy }) {
  return (
    <div role="alert" className="border-b border-warning/40 bg-warning/10 px-5 py-4 md:px-8">
      <p className="text-sm font-semibold text-charcoal">This page was changed somewhere else while you were editing it here.</p>
      <p className="mt-0.5 text-[13px] text-muted">Your changes are safe on this screen. Choose what to keep:</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={onKeepMine} className="rounded-lg bg-rust px-3 py-1.5 text-sm font-bold text-white hover:bg-rust-strong disabled:opacity-60">Keep mine</button>
        <button type="button" disabled={busy} onClick={onUseNewer} className="rounded-lg border border-oat bg-soft px-3 py-1.5 text-sm font-semibold text-charcoal hover:border-rust disabled:opacity-60">Use the newer copy</button>
        <button type="button" disabled={busy} onClick={onKeepBoth} className="rounded-lg border border-oat bg-soft px-3 py-1.5 text-sm font-semibold text-charcoal hover:border-rust disabled:opacity-60">Keep both</button>
      </div>
      <p className="mt-2 text-[12px] text-muted">Keep mine saves the newer copy in the page's history first. Keep both saves yours as a new page.</p>
    </div>
  );
}

export default function PageEditor({ id, list, onMeta, onTrashed, onAddInside, onRestored, onCopyMade }) {
  const { openPage, closePage, toast } = useApp();
  const [page, setPage] = useState(null);       // { title, icon, blocks, deleted_at, parent_id }
  const [missing, setMissing] = useState(false);
  const [state, setState] = useState('idle');   // idle | dirty | saving | saved | error | conflict
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const pageRef = useRef(null);
  const version = useRef(null);
  const stateRef = useRef(state);
  const titleRef = useRef(null);
  const focused = useRef(false);
  pageRef.current = page;
  stateRef.current = state;

  // The title box grows with a long title instead of cutting it off
  useEffect(() => {
    const el = titleRef.current;
    if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; }
  }, [page?.title]);

  // A brand-new page starts with the cursor in its title
  useEffect(() => {
    if (!page || focused.current) return;
    focused.current = true;
    if (!page.title && !page.blocks.length && !page.deleted_at) titleRef.current?.focus();
  }, [page]);

  const load = useCallback(async () => {
    try {
      const p = await api.getPage(id);
      version.current = p.version;
      setPage({ title: p.title, icon: p.icon, blocks: p.blocks, mode: p.mode, deleted_at: p.deleted_at, parent_id: p.parent_id });
      setState('idle');
    } catch (e) { if (/no longer here/.test(e.message)) setMissing(true); else toast(e.message); }
  }, [id, toast]);
  useEffect(() => { load(); }, [load]);

  const edit = (patch) => {
    setPage((p) => ({ ...p, ...patch }));
    if ('title' in patch || 'icon' in patch) onMeta(id, patch);
    setState((s) => (s === 'conflict' ? s : 'dirty'));
  };

  const save = useCallback(async () => {
    const p = pageRef.current;
    if (!p || p.deleted_at || stateRef.current !== 'dirty') return;
    setState('saving');
    try {
      const r = await api.savePage(id, { title: p.title, icon: p.icon, blocks: p.blocks, mode: p.mode }, version.current);
      if (r.conflict) { setState('conflict'); return; }
      version.current = r.version;
      // Typing during the save leaves it dirty, and the next pause saves again
      setState((s) => (s === 'saving' ? 'saved' : s));
    } catch { setState('error'); }
  }, [id]);

  useEffect(() => {
    if (state !== 'dirty') return undefined;
    const t = setTimeout(save, 900);
    return () => clearTimeout(t);
  }, [state, page, save]);
  useEffect(() => () => { if (stateRef.current === 'dirty') save(); }, [save]);   // leaving the page saves it

  // The three answers to a conflict
  const keepMine = async () => {
    setBusy(true);
    try {
      version.current = await api.overwritePage(id, page.title, page.blocks);
      const r = await api.savePage(id, { icon: page.icon, mode: page.mode }, version.current);   // not part of overwrite_page
      if (!r.conflict) version.current = r.version;
      setState('saved');
    } catch (e) { toast(e.message); }
    setBusy(false);
  };
  const useNewer = async () => { setBusy(true); await load(); setBusy(false); toast('Showing the newer copy.'); };
  const keepBoth = async () => {
    setBusy(true);
    try {
      const copy = await api.createPage({
        parent_id: page.parent_id, position: nextPosition(list, page.parent_id),
        title: `${pageTitle(page)} (my copy)`, icon: page.icon, blocks: page.blocks, mode: page.mode,
      });
      onCopyMade(copy);
      await load();
      toast('Your version is saved as a new page, next to this one.', { action: { label: 'Open it', onClick: () => openPage(copy.id) } });
    } catch (e) { toast(e.message); }
    setBusy(false);
  };

  const trash = async () => {
    try {
      if (stateRef.current === 'dirty') await save();
      const n = await api.trashPage(id);
      onTrashed(id, n);
    } catch (e) { toast(e.message); }
  };
  const restore = async () => {
    try { await api.restorePage(id); await onRestored(); await load(); toast('Restored.'); }
    catch (e) { toast(e.message); }
  };

  const up = ancestors(list, id);
  const backButton = (
    <button type="button" onClick={closePage} className="-ml-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1.5 font-semibold text-charcoal hover:bg-panel lg:hidden">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />Pages
    </button>
  );

  if (missing) {
    return (
      <article className="rounded-3xl border border-oat bg-soft px-5 py-6 md:px-8" style={cardShadow}>
        <div className="text-xs">{backButton}</div>
        <h1 className="mt-3 text-xl font-extrabold text-charcoal">This page is no longer here</h1>
        <p className="mt-1 text-sm text-muted">It may have been deleted for good. Pick another page from your list.</p>
      </article>
    );
  }

  const inTrash = !!page?.deleted_at;
  return (
    <article className="rounded-3xl border border-oat bg-soft" style={cardShadow} aria-busy={!page}>
      <header className="border-b border-oat px-5 pb-5 pt-4 md:px-8 md:pt-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {backButton}
          <nav aria-label="Where this page is" className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            {up.map((p) => (
              <span key={p.id} className="flex min-w-0 items-center gap-1">
                <button type="button" onClick={() => openPage(p.id)} className="max-w-[12rem] truncate rounded px-1 py-0.5 hover:bg-panel hover:text-charcoal">{p.icon ? `${p.icon} ` : ''}{pageTitle(p)}</button>
                <ChevronRight className="h-3 w-3 shrink-0 text-faint" aria-hidden="true" />
              </span>
            ))}
            <span className="truncate px-1 font-semibold text-charcoal">{page ? pageTitle(page) : '…'}</span>
          </nav>
          <SaveState state={state === 'conflict' ? null : state} />
        </div>

        <div className="relative mt-4">
          {page?.icon ? (
            <div className="flex items-center gap-1">
              <button type="button" data-emoji-toggle onClick={() => setPicker((v) => !v)} disabled={inTrash} aria-label="Change the icon" title="Change the icon"
                className="grid h-14 w-14 place-items-center rounded-xl text-[2.6rem] leading-none hover:bg-panel">{page.icon}</button>
              {!inTrash && <button type="button" onClick={() => edit({ icon: null })} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-panel hover:text-charcoal"><X className="h-3 w-3" aria-hidden="true" />Remove icon</button>}
            </div>
          ) : page && !inTrash && (
            <button type="button" data-emoji-toggle onClick={() => setPicker((v) => !v)} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-muted hover:bg-panel hover:text-charcoal">
              <SmilePlus className="h-3.5 w-3.5" aria-hidden="true" />Add an icon
            </button>
          )}
          {picker && <EmojiPicker placement="below" onPick={(e) => { edit({ icon: e }); setPicker(false); }} onClose={() => setPicker(false)} />}
        </div>

        <div className="mt-2 flex flex-wrap items-start gap-x-4 gap-y-3">
          <h1 className="min-w-[12rem] flex-1">
            <label htmlFor="pageTitle" className="sr-only">Page title</label>
            <textarea id="pageTitle" value={page?.title ?? ''} disabled={!page || inTrash} maxLength={255} placeholder="Untitled" rows={1}
              ref={titleRef} onChange={(e) => edit({ title: e.target.value.replace(/\n/g, ' ') })}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); document.querySelector('#pageContent textarea, #pageContent [data-blocktext]')?.focus(); } }}
              className="block w-full resize-none overflow-hidden bg-transparent text-2xl font-extrabold leading-tight tracking-tight text-charcoal outline-none [field-sizing:content] placeholder:text-faint md:text-[2rem]" />
          </h1>
          {page && !inTrash && (
            <div className="flex max-w-full flex-wrap items-center gap-2">
              <ModeSwitch mode={page.mode} onChange={(mode) => edit({ mode })} />
              <ActionButton icon={FileDown} onClick={() => downloadMarkdown(page)} title="Save this page as a Markdown file">Export</ActionButton>
              <ActionButton icon={FilePlus2} onClick={() => onAddInside(id)}>Add a page inside</ActionButton>
              <TwoTapButton onConfirm={trash} icon={Trash2} confirmText="Tap again to move to the trash" label="Move this page to the trash"
                className="min-h-[36px] rounded-lg border border-oat bg-soft px-3 py-1.5 text-sm font-semibold text-charcoal hover:border-danger hover:text-danger">Delete</TwoTapButton>
            </div>
          )}
        </div>
      </header>

      {state === 'conflict' && <Conflict busy={busy} onKeepMine={keepMine} onUseNewer={useNewer} onKeepBoth={keepBoth} />}
      {inTrash && (
        <div className="flex flex-wrap items-center gap-3 border-b border-oat bg-panel px-5 py-3 md:px-8">
          <p className="text-sm text-charcoal">This page is in the trash. Restore it to edit it.</p>
          <button type="button" onClick={restore} className="inline-flex items-center gap-1.5 rounded-lg bg-rust px-3 py-1.5 text-sm font-bold text-white hover:bg-rust-strong"><RotateCcw className="h-4 w-4" aria-hidden="true" />Restore</button>
        </div>
      )}

      <div id="pageContent" className={cn('px-5 py-5 md:px-8', page?.mode === 'document' && 'md:py-8')}>
        {page ? (
          <div className={cn(page.mode === 'document' && 'mx-auto max-w-[46rem]')}>
            <BlockEditor rich mode={page.mode} blocks={page.blocks} readOnly={inTrash} onChange={(blocks) => edit({ blocks })} label={`Content of ${pageTitle(page)}`} />
          </div>
        )
          : <p className="text-sm text-muted">Loading…</p>}
      </div>
    </article>
  );
}
