import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, BookHeart, Check, ChevronLeft, ChevronRight, CircleDashed, ListOrdered, Plus, RotateCcw, Moon, PenLine } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { bookPages, bookSummary, entryExcerpt, goalOutcome } from '../../lib/goalbook';
import { cn, parseDay, periodKey, progressOf } from '../../lib/utils';
import { InfoTip, TwoTapButton } from '../ui';

// Goals, kept like books on a shelf: a Weekly, a Monthly and a Yearly book. Opening one shows a page for each week (or
// month, or year) with its goals, how each went, and what you wrote about it in your journal. Goals you did not reach
// stay in the book: you can try again, write what got in the way, or let them rest.

const BOOKS = [
  { id: 'WEEKLY', title: 'Weekly goals', unit: 'week', cover: 'linear-gradient(150deg, rgb(var(--hero-from)), rgb(var(--hero-to)))' },
  { id: 'MONTHLY', title: 'Monthly goals', unit: 'month', cover: 'linear-gradient(150deg, rgb(var(--rust)), rgb(var(--rust-strong)))' },
  { id: 'YEARLY', title: 'Yearly goals', unit: 'year', cover: 'linear-gradient(150deg, rgb(var(--deep)), rgb(var(--deep) / .82))' },
];
// Ruled paper, in the theme's own colours (it works in dark mode too)
const paper = { backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 31px, rgb(var(--oat) / .45) 31px 32px)' };

export default function GoalsView() {
  const { goals, journal, now, openGoalModal } = useApp();
  const [open, setOpen] = useState(null);
  const books = useMemo(() => Object.fromEntries(BOOKS.map((b) => [b.id, bookPages({ goals, journal }, b.id, now)])), [goals, journal, now]);
  const book = BOOKS.find((b) => b.id === open);

  return (
    <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-5">
      <AnimatePresence mode="wait" initial={false}>
        {!book ? (
          <motion.section key="shelf" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-labelledby="shelfH">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="shelfH" className="flex items-center gap-1.5 font-display text-2xl font-extrabold text-charcoal">Your goal books
                  <InfoTip text="Every goal you set is kept here, in a book for its week, month or year: how it went and what you wrote about it. Goals you did not reach stay too, so you can try again or learn from them." label="About goal books" />
                </h2>
                <p className="mt-1 text-sm text-muted">Tap a book to open it.</p>
              </div>
              <button type="button" onClick={() => openGoalModal()} className="inline-flex items-center gap-1.5 rounded-xl bg-rust px-4 py-2.5 text-sm font-extrabold text-white hover:bg-rust-strong"><Plus className="h-4 w-4" strokeWidth={3} aria-hidden="true" />New goal</button>
            </div>
            <ul className="mt-6 grid grid-cols-1 gap-6 min-[460px]:grid-cols-3 md:gap-10">
              {BOOKS.map((b) => <li key={b.id}><BookCover book={b} summary={bookSummary(books[b.id])} onOpen={() => setOpen(b.id)} /></li>)}
            </ul>
            <div className="mt-3 h-3 rounded-full bg-oat/70" aria-hidden="true" />
          </motion.section>
        ) : (
          <OpenBook key={book.id} book={book} pages={books[book.id]} onClose={() => setOpen(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function BookCover({ book, summary, onOpen }) {
  const reduce = useReducedMotion();
  return (
    <motion.button type="button" onClick={onOpen} whileHover={reduce ? undefined : { y: -6, rotate: -1 }} whileTap={reduce ? undefined : { scale: 0.98 }}
      aria-label={`Open ${book.title}: ${summary.total} goal${summary.total === 1 ? '' : 's'}, ${summary.reached} reached`}
      className="relative mx-auto flex aspect-[3/4] w-full max-w-[15rem] flex-col justify-between overflow-hidden rounded-r-2xl rounded-l-md p-5 pl-8 text-left text-white shadow-[0_18px_30px_-14px_rgba(0,0,0,.55)]"
      style={{ background: book.cover }}>
      {/* the spine and its fold */}
      <span className="absolute inset-y-0 left-0 w-4 bg-black/25" aria-hidden="true" />
      <span className="absolute inset-y-0 left-4 w-px bg-white/25" aria-hidden="true" />
      <span className="pointer-events-none absolute inset-3 left-7 rounded-xl border border-white/20" aria-hidden="true" />
      {/* a ribbon marker */}
      <span className="absolute right-6 top-0 h-14 w-3 bg-white/80 [clip-path:polygon(0_0,100%_0,100%_100%,50%_80%,0_100%)]" aria-hidden="true" />
      <span>
        <span className="block text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">My</span>
        <span className="mt-1 block font-display text-2xl font-extrabold leading-tight">{book.title}</span>
      </span>
      <span className="rounded-xl border border-white/30 bg-black/15 px-3 py-2 text-xs font-semibold">
        {summary.total ? <><span className="block text-base font-extrabold tabular-nums">{summary.reached} of {summary.total} reached</span>{summary.pages} {book.unit}{summary.pages === 1 ? '' : 's'} written</> : 'No goals yet'}
      </span>
    </motion.button>
  );
}

function OpenBook({ book, pages, onClose }) {
  const { now, openGoalModal } = useApp();
  const reduce = useReducedMotion();
  const current = periodKey(book.id, now);
  const [idx, setIdx] = useState(() => Math.max(0, pages.findIndex((p) => p.key <= current)));
  const [contents, setContents] = useState(false);   // phones: the list of pages
  const page = pages[idx];
  const go = (n) => { setIdx(n); setContents(false); };

  return (
    <motion.section initial={reduce ? { opacity: 0 } : { opacity: 0, rotateY: -35, scale: 0.96 }} animate={{ opacity: 1, rotateY: 0, scale: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0.15 : 0.45, ease: [0.2, 0.8, 0.2, 1] }} style={{ transformPerspective: 1600, transformOrigin: 'left center' }} aria-label={book.title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-muted hover:bg-oat/60 hover:text-charcoal"><ArrowLeft className="h-4 w-4" aria-hidden="true" />All books</button>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setContents((c) => !c)} aria-expanded={contents} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-charcoal hover:bg-oat/60 md:hidden"><ListOrdered className="h-4 w-4" aria-hidden="true" />Contents</button>
          <button type="button" onClick={() => go(idx + 1)} disabled={idx >= pages.length - 1} aria-label={`Earlier ${book.unit}`} className="grid h-9 w-9 place-items-center rounded-lg text-charcoal hover:bg-oat/60 disabled:opacity-30"><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
          <span className="min-w-[4.5rem] text-center text-xs font-semibold tabular-nums text-muted">{pages.length ? `Page ${pages.length - idx} of ${pages.length}` : ''}</span>
          <button type="button" onClick={() => go(idx - 1)} disabled={idx <= 0} aria-label={`Later ${book.unit}`} className="grid h-9 w-9 place-items-center rounded-lg text-charcoal hover:bg-oat/60 disabled:opacity-30"><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
        </div>
      </div>

      {/* The open book: contents on the left page, the chosen week (month, year) on the right; one page on a phone */}
      <div className="relative rounded-[1.75rem] p-2 shadow-[0_24px_40px_-20px_rgba(0,0,0,.5)] md:p-3" style={{ background: book.cover }}>
        <div className="grid min-h-[34rem] overflow-hidden rounded-2xl md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <nav className={cn('bg-ivory p-5 md:block md:p-7 md:shadow-[inset_-22px_0_26px_-22px_rgba(0,0,0,.35)]', contents ? 'block' : 'hidden')} style={paper} aria-label="Contents">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">Contents</p>
            <h3 className="mt-1 font-display text-2xl font-extrabold text-charcoal">{book.title}</h3>
            {pages.length ? (
              <ol className="mt-4 grid gap-1">
                {pages.map((p, i) => (
                  <li key={p.key}>
                    <button type="button" onClick={() => go(i)} aria-current={i === idx ? 'page' : undefined}
                      className={cn('flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm', i === idx ? 'bg-rust/10 font-bold text-rust-dark' : 'text-charcoal hover:bg-oat/50')}>
                      <span className="min-w-0 flex-1 truncate">{p.label}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted">{p.reached}/{p.total}</span>
                      {p.total > 0 && p.reached === p.total && <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-label="All reached" />}
                    </button>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-4 text-sm text-muted">Nothing written yet.</p>}
          </nav>

          <div className={cn('relative bg-ivory md:block md:shadow-[inset_22px_0_26px_-22px_rgba(0,0,0,.35)]', contents && 'hidden')} style={paper}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.article key={page?.key ?? 'empty'} initial={reduce ? { opacity: 0 } : { opacity: 0, rotateY: 18 }} animate={{ opacity: 1, rotateY: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, rotateY: -12 }}
                transition={{ duration: reduce ? 0.12 : 0.3 }} style={{ transformPerspective: 1400, transformOrigin: 'left center' }} className="p-5 md:p-8" aria-live="polite">
                {page ? <BookPage page={page} book={book} /> : (
                  <div className="grid min-h-[24rem] place-items-center text-center">
                    <div>
                      <p className="font-display text-xl font-extrabold text-charcoal">This book is empty</p>
                      <p className="mt-1 text-sm text-muted">Set a goal for this {book.unit} and it is written here.</p>
                      <button type="button" onClick={() => openGoalModal({ timeframe: book.id })} className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-rust px-4 py-2.5 text-sm font-extrabold text-white hover:bg-rust-strong"><Plus className="h-4 w-4" strokeWidth={3} aria-hidden="true" />New {book.unit}ly goal</button>
                    </div>
                  </div>
                )}
              </motion.article>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.section>
  );
}

function BookPage({ page, book }) {
  const { openWindDown } = useApp();
  return (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">{page.range}</p>
      <h3 className="mt-1 font-display text-3xl font-extrabold leading-tight text-charcoal">{page.label}</h3>
      <p className="mt-1 text-sm text-muted"><span className="font-bold tabular-nums text-charcoal">{page.reached} of {page.total}</span> reached</p>

      <ul className="mt-6 grid gap-7">
        {page.goals.map((g) => <BookGoal key={g.id} goal={g} />)}
      </ul>

      <div className="mt-8 border-t border-dashed border-oat pt-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">This {book.unit} in your journal</p>
        {page.review ? (
          <blockquote className="mt-2 font-display text-[15px] italic leading-7 text-charcoal">“{entryExcerpt(page.review, 400)}”</blockquote>
        ) : (
          <button type="button" onClick={() => openWindDown(book.id, page.key)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-rust-dark hover:underline"><PenLine className="h-4 w-4" aria-hidden="true" />Write about this {book.unit}</button>
        )}
      </div>
    </>
  );
}

const STAMPS = {
  reached: ['Reached', 'border-success/50 text-success', Check],
  going: ['In progress', 'border-rust/40 text-rust-dark', CircleDashed],
  missed: ['Not reached yet', 'border-warning/60 text-warning', CircleDashed],
  rested: ['Not reached', 'border-oat text-muted', Moon],
};
const day = (key) => parseDay(key.slice(0, 10)).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

function BookGoal({ goal: g }) {
  const { now, categories, journal, openGoalPage, openReflection, tryAgainGoal, archiveGoal } = useApp();
  const [allSteps, setAllSteps] = useState(false);
  const outcome = goalOutcome(g, now);
  const [stampText, stampCls, StampIcon] = STAMPS[outcome];
  const cat = categories.find((c) => c.id === g.category_id);
  const pct = progressOf(g);
  const done = g.sub_plans.filter((t) => t.done).length;
  const reflection = journal.find((e) => e.kind === 'GOAL' && e.goal_id === g.id);
  const steps = allSteps ? g.sub_plans : g.sub_plans.slice(0, 5);

  return (
    <li className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <button type="button" onClick={() => openGoalPage('own', g.id)} className="min-w-0 text-left font-display text-xl font-extrabold leading-snug text-charcoal hover:underline">{g.title}</button>
        <span className={cn('inline-flex shrink-0 -rotate-2 items-center gap-1 rounded-md border-2 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider', stampCls)}>
          <StampIcon className="h-3 w-3" strokeWidth={3} aria-hidden="true" />{stampText}
        </span>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
        {cat && <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: cat.color }} aria-hidden="true" />{cat.name}</span>}
        {g.created_at && <span>Set {day(g.created_at)}</span>}
        {g.due_date && <span>· Due {day(g.due_date)}</span>}
        {g.completed_at && <span className="font-semibold text-success">· Finished {day(g.completed_at)}</span>}
      </p>
      {g.sub_plans.length > 0 && (
        <>
          <div className="mt-2 flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-oat"><span className={cn('block h-full rounded-full', outcome === 'reached' ? 'bg-success' : 'bg-rust')} style={{ width: `${pct}%` }} /></span>
            <span className="text-xs font-semibold tabular-nums text-muted">{done}/{g.sub_plans.length} steps</span>
          </div>
          <ul className="mt-2 grid gap-0.5 text-sm">
            {steps.map((t) => (
              <li key={t.id} className="flex items-start gap-2">
                <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border', t.done ? 'border-success bg-success text-white' : 'border-faint')} aria-hidden="true">{t.done && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                <span className={cn('min-w-0 break-words', t.done ? 'text-muted line-through' : 'text-charcoal')}><span className="sr-only">{t.done ? 'Done: ' : 'Not done: '}</span>{t.text}</span>
              </li>
            ))}
          </ul>
          {g.sub_plans.length > 5 && <button type="button" onClick={() => setAllSteps((a) => !a)} className="mt-1 text-xs font-bold text-rust-dark hover:underline">{allSteps ? 'Show fewer' : `+${g.sub_plans.length - 5} more steps`}</button>}
        </>
      )}

      {(outcome === 'missed' || outcome === 'rested') && !reflection && (
        <p className="mt-3 text-sm text-charcoal">{outcome === 'missed' ? 'It did not happen this time, and that is okay. Try again, or write what got in the way.' : 'Kept here, so the lesson is not lost.'}</p>
      )}
      {reflection && (
        <blockquote className="mt-3 border-l-2 border-rust/40 pl-3 font-display text-[15px] italic leading-7 text-charcoal">“{entryExcerpt(reflection)}”</blockquote>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        {outcome !== 'going' && (
          <button type="button" onClick={() => openReflection(g.id)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-rust-dark hover:underline">
            <BookHeart className="h-4 w-4" aria-hidden="true" />{reflection ? 'Read or edit what you wrote' : outcome === 'reached' ? 'Write how it went' : 'Write what you learned'}
          </button>
        )}
        {(outcome === 'missed' || outcome === 'rested') && (
          <button type="button" onClick={() => tryAgainGoal(g)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-rust-dark hover:underline"><RotateCcw className="h-4 w-4" aria-hidden="true" />Try again this {({ WEEKLY: 'week', MONTHLY: 'month', YEARLY: 'year' })[g.timeframe]}</button>
        )}
        {outcome === 'missed' && (
          <TwoTapButton icon={Moon} label={`Let “${g.title}” rest`} confirmText="Tap again: let it rest (it stays in the book)" onConfirm={() => archiveGoal(g.id)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-charcoal" armedClassName="text-rust-dark">Let it rest</TwoTapButton>
        )}
      </div>
    </li>
  );
}
