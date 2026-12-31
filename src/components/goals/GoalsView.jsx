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
  { id: 'WEEKLY', title: 'Weekly', unit: 'week', mark: 'W', cover: 'linear-gradient(150deg, rgb(var(--hero-from)), rgb(var(--hero-to)))' },
  { id: 'MONTHLY', title: 'Monthly', unit: 'month', mark: 'M', cover: 'linear-gradient(150deg, rgb(var(--rust)), rgb(var(--rust-strong)))' },
  { id: 'YEARLY', title: 'Yearly', unit: 'year', mark: 'Y', cover: 'linear-gradient(150deg, rgb(var(--deep)), rgb(var(--deep) / .82))' },
];
// The grain of a leather cover: light from the top left, a darker lower edge, and fine noise
const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";
const leather = (cover) => ({ backgroundImage: `radial-gradient(120% 80% at 18% 8%, rgba(255,255,255,.22), transparent 55%), radial-gradient(90% 60% at 85% 100%, rgba(0,0,0,.38), transparent 65%), ${GRAIN}, ${cover}` });
// Gold foil, the same on every palette, like real foil stamping
const FOIL = 'bg-gradient-to-b from-[#FFF3CF] via-[#D9B45E] to-[#F5DE9E] bg-clip-text text-transparent';
const foilLine = 'border-[#E9CF8A]/70';
// Ruled paper, in the theme's own colours (it works in dark mode too)
const paper = { backgroundImage: `radial-gradient(130% 90% at 50% 0%, transparent 60%, rgb(var(--oat) / .35)), repeating-linear-gradient(to bottom, transparent 0 31px, rgb(var(--oat) / .45) 31px 32px)` };
// The shelf the books stand on
const PLANK = 'linear-gradient(to bottom, rgb(var(--deep) / .55), rgb(var(--deep) / .85) 45%, rgb(var(--deep)))';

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
            <div className="relative mt-6 rounded-3xl bg-gradient-to-b from-oat/30 to-oat/70 px-4 pt-8 md:px-10 md:pt-10">
              <ul className="grid grid-cols-1 gap-10 min-[460px]:grid-cols-3 min-[460px]:gap-6 md:gap-12">
                {BOOKS.map((b) => (
                  <li key={b.id}>
                    <BookCover book={b} summary={bookSummary(books[b.id])} onOpen={() => setOpen(b.id)} />
                    <Plank className="min-[460px]:hidden" />
                  </li>
                ))}
              </ul>
              <Plank className="hidden min-[460px]:block" />
              <div className="h-6" aria-hidden="true" />
            </div>
          </motion.section>
        ) : (
          <OpenBook key={book.id} book={book} pages={books[book.id]} onClose={() => setOpen(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function Plank({ className }) {
  return (
    <div className={cn('relative -mx-4 md:-mx-10', className)} aria-hidden="true">
      <div className="h-4 rounded-sm shadow-[0_14px_18px_-10px_rgba(0,0,0,.55)]" style={{ background: PLANK }} />
      <div className="mx-3 h-2 rounded-b-md bg-black/25" />
    </div>
  );
}

function BookCover({ book, summary, onOpen }) {
  const reduce = useReducedMotion();
  return (
    <motion.button type="button" onClick={onOpen} initial={false} whileHover={reduce ? undefined : { y: -10, rotateY: -16 }} whileFocus={reduce ? undefined : { y: -10, rotateY: -16 }} whileTap={reduce ? undefined : { scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }} style={{ transformPerspective: 900, transformOrigin: 'left center' }}
      aria-label={`Open the ${book.title} goals book: ${summary.total} goal${summary.total === 1 ? '' : 's'}, ${summary.reached} reached`}
      className="relative mx-auto block aspect-[3/4] w-full max-w-[14rem] text-left">
      {/* the block of pages, seen past the cover's edge */}
      <span className="absolute bottom-1.5 right-[-9px] top-1.5 w-3 rounded-r-[3px] shadow-[inset_2px_0_3px_rgba(0,0,0,.2)]" aria-hidden="true"
        style={{ background: 'repeating-linear-gradient(to right, #F7F2E6 0 1.5px, #D8CFBC 1.5px 2.5px)' }} />
      <span className="absolute inset-0 overflow-hidden rounded-l-[5px] rounded-r-xl text-white shadow-[0_22px_30px_-14px_rgba(0,0,0,.6)]" style={leather(book.cover)}>
        {/* the spine, with raised bands */}
        <span className="absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-black/45 via-black/15 to-black/30" aria-hidden="true" />
        {['top-[12%]', 'top-[20%]', 'bottom-[20%]', 'bottom-[12%]'].map((p) => <span key={p} className={cn('absolute left-0 h-[3px] w-6 bg-[#D9B45E]/70 shadow-[0_1px_0_rgba(0,0,0,.4)]', p)} aria-hidden="true" />)}
        <span className="absolute inset-y-0 left-6 w-px bg-white/20" aria-hidden="true" />
        {/* a double foil frame with corner diamonds */}
        <span className={cn('absolute inset-3 left-9 rounded-md border', foilLine)} aria-hidden="true" />
        <span className={cn('absolute inset-[18px] left-[42px] rounded-sm border', foilLine, 'opacity-60')} aria-hidden="true" />
        {['left-[33px] top-[9px]', 'right-[9px] top-[9px]', 'bottom-[9px] left-[33px]', 'bottom-[9px] right-[9px]'].map((p) => (
          <span key={p} className={cn('absolute h-2 w-2 rotate-45 bg-[#E9CF8A]', p)} aria-hidden="true" />
        ))}
        <span className="absolute inset-0 left-6 flex flex-col items-center justify-center px-5 text-center">
          <span className={cn('grid h-14 w-14 place-items-center rounded-full border-2 font-serif text-3xl font-bold italic shadow-[inset_0_2px_6px_rgba(0,0,0,.35)]', foilLine)}>
            <span className={FOIL}>{book.mark}</span>
          </span>
          <span className={cn('mt-3 font-serif text-[1.6rem] font-bold leading-none tracking-wide', FOIL)}>{book.title}</span>
          <span className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.35em] text-[#E9CF8A]/90">Goals</span>
          <span className="mt-4 h-px w-12 bg-[#E9CF8A]/60" aria-hidden="true" />
          <span className="mt-3 text-[11px] font-semibold leading-snug text-white/85">
            {summary.total ? <><span className="block font-serif text-lg font-bold tabular-nums text-white">{summary.reached} of {summary.total}</span>reached · {summary.pages} {book.unit}{summary.pages === 1 ? '' : 's'}</> : 'No goals yet'}
          </span>
        </span>
      </span>
      {/* the ribbon marker hanging out of the pages */}
      <span className="absolute -bottom-4 right-8 h-9 w-3 bg-[#B8322F] shadow-sm [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]" aria-hidden="true" />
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
      transition={{ duration: reduce ? 0.15 : 0.45, ease: [0.2, 0.8, 0.2, 1] }} style={{ transformPerspective: 1600, transformOrigin: 'left center' }} aria-label={`${book.title} goals`}>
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
      <div className="relative rounded-[1.75rem] p-2 shadow-[0_30px_50px_-24px_rgba(0,0,0,.6)] md:p-3" style={leather(book.cover)}>
        {/* the ribbon bookmark lying across the right page */}
        <span className="pointer-events-none absolute right-10 top-0 z-10 h-28 w-4 bg-[#B8322F] shadow-md [clip-path:polygon(0_0,100%_0,100%_100%,50%_86%,0_100%)] md:right-16" aria-hidden="true" />
        <div className="relative grid min-h-[34rem] overflow-hidden rounded-2xl shadow-[0_3px_0_#EDE6D6,0_6px_0_#DCD3C0,0_9px_0_#EDE6D6] md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <span className="pointer-events-none absolute inset-y-0 left-[40%] z-[1] hidden w-10 -translate-x-1/2 bg-gradient-to-r from-transparent via-black/15 to-transparent md:block" aria-hidden="true" />
          <nav className={cn('bg-ivory p-5 md:block md:p-7 md:shadow-[inset_-22px_0_26px_-22px_rgba(0,0,0,.35)]', contents ? 'block' : 'hidden')} style={paper} aria-label="Contents">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">Contents</p>
            <h3 className="mt-1 font-serif text-3xl font-bold text-charcoal">{book.title} <span className="italic text-rust-dark">goals</span></h3>
            <div className="mt-2 flex items-center gap-2 text-rust/60" aria-hidden="true"><span className="h-px w-10 bg-current" /><span className="h-1.5 w-1.5 rotate-45 bg-current" /><span className="h-px w-10 bg-current" /></div>
            {pages.length ? (
              <ol className="mt-4 grid gap-1">
                {pages.map((p, i) => (
                  <li key={p.key}>
                    <button type="button" onClick={() => go(i)} aria-current={i === idx ? 'page' : undefined}
                      className={cn('flex w-full items-baseline gap-1 rounded-lg px-2 py-1.5 text-left font-serif text-[15px]', i === idx ? 'bg-rust/10 font-bold text-rust-dark' : 'text-charcoal hover:bg-oat/50')}>
                      <span className="min-w-0 truncate">{p.label}</span>
                      <span className="mx-1 min-w-[1rem] flex-1 -translate-y-1 border-b-2 border-dotted border-faint/60" aria-hidden="true" />
                      <span className="shrink-0 text-xs italic tabular-nums text-muted">{p.reached}/{p.total}</span>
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
                {page ? <BookPage page={page} book={book} number={pages.length - idx} /> : (
                  <div className="grid min-h-[24rem] place-items-center text-center">
                    <div>
                      <p className="font-serif text-2xl font-bold text-charcoal">This book is empty</p>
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

function BookPage({ page, book, number }) {
  const { openWindDown } = useApp();
  const all = page.total > 0 && page.reached === page.total;
  return (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">{page.range}</p>
      <h3 className="mt-1 font-serif text-4xl font-bold leading-tight text-charcoal">{page.label}</h3>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted">
        <span><span className="font-bold tabular-nums text-charcoal">{page.reached} of {page.total}</span> reached</span>
        {all && <span className="font-hand text-2xl leading-none text-success">every one of them!</span>}
      </p>

      <ul className="mt-6 grid gap-7">
        {page.goals.map((g) => <BookGoal key={g.id} goal={g} />)}
      </ul>

      <div className="mt-8 border-t border-dashed border-oat pt-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">This {book.unit} in your journal</p>
        {page.review ? (
          <blockquote className="mt-2 font-hand text-[1.4rem] leading-8 text-charcoal">“{entryExcerpt(page.review, 400)}”</blockquote>
        ) : (
          <button type="button" onClick={() => openWindDown(book.id, page.key)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-rust-dark hover:underline"><PenLine className="h-4 w-4" aria-hidden="true" />Write about this {book.unit}</button>
        )}
      </div>
      <p className="mt-8 text-center font-serif text-sm italic text-muted" aria-label={`Page ${number}`}>— {number} —</p>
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
        <button type="button" onClick={() => openGoalPage('own', g.id)} className="min-w-0 text-left font-serif text-[1.35rem] font-bold leading-snug text-charcoal hover:underline">{g.title}</button>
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
        <blockquote className="mt-3 border-l-2 border-rust/40 pl-3 font-hand text-xl leading-7 text-charcoal">“{entryExcerpt(reflection)}”</blockquote>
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
