import { useMemo, useState } from 'react';
import { ArrowRight, FileText, GripVertical, Keyboard, MousePointerClick, Plus, Search, Slash, Star } from 'lucide-react';
import { favourites, pageTitle, recentPages } from '../../lib/pages';
import { PAGE_TEMPLATES } from '../../lib/pageTemplates';
import { cn, fmtWhen } from '../../lib/utils';
import { cardShadow } from '../ui';

// What Pages shows when no page is open: what Pages is for, a quick way to find a page, ready-made starting
// points, your favourites and recent pages, and how to get the most out of the editor.

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

function PageCard({ p, starred, onOpen }) {
  return (
    <button type="button" onClick={() => onOpen(p.id)}
      className="group flex min-h-[64px] items-center gap-3 rounded-2xl border border-oat bg-soft p-3 text-left transition-colors hover:border-rust/50 hover:bg-panel">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ivory text-xl leading-none ring-1 ring-oat">
        {p.icon ? <span aria-hidden="true">{p.icon}</span> : <FileText className="h-5 w-5 text-faint" aria-hidden="true" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-charcoal">{pageTitle(p)}</span>
        <span className="block text-[11px] text-muted">{p.updated_at ? `Edited ${fmtWhen(p.updated_at)}` : 'Page'}</span>
      </span>
      {starred && <Star className="h-4 w-4 shrink-0 text-warning" fill="currentColor" aria-label="Favourite" />}
    </button>
  );
}

export default function PagesHome({ list, busy, onCreate, onOpen, onQuickFind }) {
  const [q, setQ] = useState('');
  const starred = useMemo(() => favourites(list).slice(0, 6), [list]);
  const recent = useMemo(() => recentPages(list, 6, new Set(starred.map((p) => p.id))), [list, starred]);
  const live = list.filter((p) => !p.deleted_at);
  const found = q.trim() ? live.filter((p) => pageTitle(p).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];
  const first = live.length === 0;

  return (
    <div className="grid gap-5">
      {/* What Pages is, and the two ways to start */}
      <section className="relative overflow-hidden rounded-3xl bg-deep px-5 py-6 text-white md:px-8 md:py-7" style={cardShadow}>
        <span className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-rust/35 blur-3xl" aria-hidden="true" />
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/60">Your workspace</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight md:text-[1.7rem]">{first ? 'Write your first page' : 'Pages'}</h2>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/75">
          A page is a document for anything: lecture notes, a project plan, a business idea, meeting notes. Put pages inside
          pages to keep a subject together, star the ones you use most, and find any of them in a second.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => onCreate(null)} disabled={busy}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-4 text-sm font-extrabold text-deep hover:bg-white/90 disabled:opacity-60">
            <Plus className="h-4 w-4" aria-hidden="true" />New blank page
          </button>
          <button type="button" onClick={onQuickFind}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/25 px-4 text-sm font-bold text-white hover:bg-white/10">
            <Search className="h-4 w-4" aria-hidden="true" />Find anything<kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans text-[11px] max-sm:hidden">{MOD} K</kbd>
          </button>
        </div>
      </section>

      {/* Find a page by name */}
      {!first && (
        <section aria-labelledby="pagesFindH">
          <h3 id="pagesFindH" className="sr-only">Find a page</h3>
          <label className="flex min-h-[46px] items-center gap-2.5 rounded-2xl border border-oat bg-soft px-4 focus-within:border-rust" style={cardShadow}>
            <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <span className="sr-only">Find a page by its name</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find a page by its name (${live.length} page${live.length === 1 ? '' : 's'})`}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-charcoal outline-none placeholder:text-faint" />
          </label>
          {q.trim() && (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {found.length ? found.map((p) => <PageCard key={p.id} p={p} starred={p.is_favourite} onOpen={onOpen} />)
                : <p className="px-1 text-sm text-muted">No page is called that. <button type="button" onClick={onQuickFind} className="font-semibold text-rust-dark hover:underline">Search inside pages</button></p>}
            </div>
          )}
        </section>
      )}

      {starred.length > 0 && (
        <section aria-labelledby="pagesFavH">
          <h3 id="pagesFavH" className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.14em] text-muted"><Star className="h-3.5 w-3.5" aria-hidden="true" />Favourites</h3>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{starred.map((p) => <PageCard key={p.id} p={p} starred onOpen={onOpen} />)}</div>
        </section>
      )}

      {recent.length > 0 && (
        <section aria-labelledby="pagesRecentH">
          <h3 id="pagesRecentH" className="mb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Recently edited</h3>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{recent.map((p) => <PageCard key={p.id} p={p} onOpen={onOpen} />)}</div>
        </section>
      )}

      <section aria-labelledby="pagesTplH">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3 id="pagesTplH" className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Start from a template</h3>
          <span className="text-[11px] text-faint">Change anything after</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {PAGE_TEMPLATES.map((t) => (
            <button key={t.key} type="button" onClick={() => onCreate(t)} disabled={busy}
              className="group flex min-h-[88px] flex-col items-start gap-1 rounded-2xl border border-oat bg-soft p-3.5 text-left transition-colors hover:border-rust/50 hover:bg-panel disabled:opacity-60">
              <span className="flex w-full items-center justify-between">
                <span className="text-2xl leading-none" aria-hidden="true">{t.icon}</span>
                <ArrowRight className="h-4 w-4 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-rust" aria-hidden="true" />
              </span>
              <span className="mt-1 text-sm font-bold text-charcoal">{t.name}</span>
              <span className="text-[12px] leading-snug text-muted">{t.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="pagesTipsH" className="rounded-3xl border border-dashed border-oat bg-ivory p-4 md:p-5">
        <h3 id="pagesTipsH" className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">Good to know</h3>
        <ul className="mt-3 grid gap-3 text-sm text-charcoal sm:grid-cols-2">
          {[
            [Slash, 'Type / in a page', 'for headings, lists, to-dos, toggles, code and more.'],
            [MousePointerClick, 'Select words', 'to make them bold, italic, a link or code.'],
            [GripVertical, 'Drag pages in the list', 'to put one inside another, or use Move to on a page.'],
            [Keyboard, `${MOD} K anywhere in Daylo`, 'to jump to any page, goal or section.'],
          ].map(([Icon, strong, rest]) => (
            <li key={strong} className="flex items-start gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-rust/10 text-rust-dark"><Icon className="h-4 w-4" aria-hidden="true" /></span>
              <span className={cn('pt-1 leading-snug')}><strong className="font-bold">{strong}</strong> {rest}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
