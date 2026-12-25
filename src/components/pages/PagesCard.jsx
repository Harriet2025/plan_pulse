import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, FileText, Plus, Sparkles, Star } from 'lucide-react';
import * as api from '../../api';
import { useApp } from '../../context/AppContext';
import { favourites, nextPosition, pageTitle, recentPages } from '../../lib/pages';
import { fmtWhen } from '../../lib/utils';
import { cardShadow } from '../ui';

// The Dashboard's way into Pages: starred pages first, then the ones edited most recently. WhatsNew is a one-time
// banner near the top of the Dashboard when Pages gains something new. Neither shows if Pages can't be loaded.

const NEWS_KEY = 'auragoal.seen.pagesEditor';
const seenNews = () => { try { return localStorage.getItem(NEWS_KEY) === '1'; } catch { return true; } };
const markNews = () => { try { localStorage.setItem(NEWS_KEY, '1'); } catch { /* ignore */ } };

export default function PagesCard() {
  const { openPage, setView, toast } = useApp();
  const [list, setList] = useState(null);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    api.listPages().then((l) => { if (live) setList(l); }).catch(() => { if (live) setHidden(true); });
    return () => { live = false; };
  }, []);
  if (hidden || !list) return null;

  const starred = favourites(list).slice(0, 3);
  const recent = recentPages(list, starred.length ? 3 : 4, new Set(starred.map((p) => p.id)));
  const empty = !starred.length && !recent.length;
  const create = async () => {
    if (busy) return;
    setBusy(true);
    try { const p = await api.createPage({ position: nextPosition(list, null) }); openPage(p.id); }
    catch (e) { toast(e.notReady ? 'Pages are not switched on yet.' : e.message); setBusy(false); }
  };

  const Row = ({ p, star }) => (
    <li>
      <button type="button" onClick={() => openPage(p.id)} className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-2 text-left hover:bg-panel">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-oat bg-ivory text-[15px] leading-none">
          {p.icon ? <span aria-hidden="true">{p.icon}</span> : <FileText className="h-4 w-4 text-faint" aria-hidden="true" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-charcoal">{pageTitle(p)}</span>
          {p.updated_at && <span className="block text-[11px] text-muted">Edited {fmtWhen(p.updated_at)}</span>}
        </span>
        {star && <Star className="h-3.5 w-3.5 shrink-0 text-warning" fill="currentColor" aria-label="Favourite" />}
      </button>
    </li>
  );

  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="pagesCardH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="pagesCardH" className="text-sm font-extrabold text-charcoal">Your pages</h2>
        <button type="button" onClick={create} disabled={busy} className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-rust-dark hover:bg-rust/10 disabled:opacity-60">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />New page
        </button>
      </div>


      {empty ? (
        <p className="mt-3 text-sm text-muted">Keep notes, plans and ideas in pages, with pages inside pages.</p>
      ) : (
        <ul className="-mx-2 mt-2 grid">
          {starred.map((p) => <Row key={p.id} p={p} star />)}
          {recent.map((p) => <Row key={p.id} p={p} />)}
        </ul>
      )}
      <button type="button" onClick={() => setView('pages')} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-charcoal">
        All pages<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </section>
  );
}

/** "New in Pages", once: shown until you try it or dismiss it. */
export function WhatsNew() {
  const { setView } = useApp();
  const [show, setShow] = useState(() => !seenNews());
  if (!show) return null;
  const done = () => { markNews(); setShow(false); };
  return (
    <motion.section initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-3 rounded-3xl border border-rust/25 bg-soft p-4" style={cardShadow} aria-label="New in Pages">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-rust text-white"><Sparkles className="h-5 w-5" aria-hidden="true" /></span>
      <p className="min-w-0 flex-1 basis-[calc(100%-3.25rem)] text-sm font-semibold text-charcoal sm:basis-0">New in Pages <span className="font-normal text-muted">· Headings, numbered lists, toggles, code, bold and links, a clean Document view, favourites, and your typing kept safe if the internet drops.</span></p>
      <button type="button" onClick={() => { done(); setView('pages'); }} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong sm:flex-none">Try it<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
      <button type="button" onClick={done} className="rounded-xl px-3 py-2 text-xs font-bold text-muted hover:bg-oat/60 hover:text-charcoal">Got it</button>
    </motion.section>
  );
}
