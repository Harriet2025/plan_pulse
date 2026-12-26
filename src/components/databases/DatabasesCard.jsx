import { ArrowRight, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { cardShadow } from '../ui';

// The Dashboard's way into your own databases: the four you changed last, each one click away.
export default function DatabasesCard() {
  const { dbs, setView, openDb } = useApp();
  if (dbs === null) return null;
  const recent = [...dbs].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 4);

  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="dbCardH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="dbCardH" className="text-sm font-extrabold text-charcoal">Databases</h2>
        {dbs.length > 0 && <span className="text-xs font-bold tabular-nums text-muted">{dbs.length}</span>}
      </div>
      {!dbs.length ? (
        <>
          <p className="mt-2 text-sm text-muted">Keep a reading list, clients, job applications or stock in a table you design. Start from a template or a spreadsheet.</p>
          <button type="button" onClick={() => setView('databases')} className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rust px-3.5 text-sm font-extrabold text-white hover:bg-rust-strong">
            <Plus className="h-4 w-4" aria-hidden="true" />Make a database
          </button>
        </>
      ) : (
        <>
          <ul className="-mx-2 mt-2 grid grid-cols-[minmax(0,1fr)]">
            {recent.map((d) => (
              <li key={d.id}>
                <button type="button" onClick={() => openDb(d.id)} className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left hover:bg-panel">
                  <span className="w-5 shrink-0 text-center" aria-hidden="true">{d.icon || '🗂️'}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-charcoal">{d.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">{d.rowCount} row{d.rowCount === 1 ? '' : 's'}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setView('databases')} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-charcoal">
            All databases<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </>
      )}
    </section>
  );
}
