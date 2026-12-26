import { ArrowRight, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { platformOf, upcoming } from '../../lib/content';
import { cn, localDate } from '../../lib/utils';
import { cardShadow } from '../ui';

const shortDay = (k, today) => (k === today ? 'Today' : new Date(`${k}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }));

// The Dashboard's way into the content planner: what is due to go out this week (late first) and how many ideas wait.
export default function ContentCard() {
  const { content, now, setView, openContent } = useApp();
  if (content === null) return null;
  const today = localDate(now);
  const { late, soon } = upcoming(content, today);
  const next = [...late, ...soon].slice(0, 3);
  const ideas = content.filter((c) => c.stage === 'IDEA').length;

  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="contentCardH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="contentCardH" className="text-sm font-extrabold text-charcoal">Content</h2>
        {content.length > 0 && <span className="text-xs font-bold tabular-nums text-muted">{ideas} idea{ideas === 1 ? '' : 's'} waiting</span>}
      </div>
      {!content.length ? (
        <>
          <p className="mt-2 text-sm text-muted">Posting for your business, church or channel? Keep ideas, scripts and captions in one place and plan each post on a day.</p>
          <button type="button" onClick={() => setView('content')} className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rust px-3.5 text-sm font-extrabold text-white hover:bg-rust-strong">
            <Plus className="h-4 w-4" aria-hidden="true" />Plan your content
          </button>
        </>
      ) : (
        <>
          {!next.length ? <p className="mt-2 text-sm text-muted">Nothing to post this week.</p> : (
            <ul className="-mx-2 mt-2 grid grid-cols-[minmax(0,1fr)]">
              {next.map((it) => {
                const isLate = it.date < today;
                return (
                  <li key={it.id}>
                    <button type="button" onClick={() => openContent(it.id)} className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left hover:bg-panel">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: platformOf(it.platform).color }} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-charcoal">{it.title}</span>
                      <span className={cn('shrink-0 text-xs tabular-nums', isLate ? 'font-bold text-danger' : 'text-muted')}>{isLate ? 'Late' : shortDay(it.date, today)}{!isLate && it.time ? ` ${it.time}` : ''}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" onClick={() => setView('content')} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-charcoal">
            Open the planner<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </>
      )}
    </section>
  );
}
