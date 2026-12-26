import { ArrowRight, Diamond, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { myTasks, projectStats, projectsOf } from '../../lib/projects';
import { localDate } from '../../lib/utils';
import { Bar, cardShadow } from '../ui';

// The Dashboard's way into Projects: active projects with their progress and next milestone, and what is due this week.
export default function ProjectsCard() {
  const { goals, now, setView, openProject } = useApp();
  const today = localDate(now);
  const active = projectsOf(goals).filter((p) => p.status === 'ACTIVE');
  const mine = myTasks(goals, today);
  const due = mine.late.length + mine.today.length + mine.week.length;

  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="projectsCardH">
      <div className="flex items-center justify-between gap-2">
        <h2 id="projectsCardH" className="text-sm font-extrabold text-charcoal">Projects</h2>
        {due > 0 && <span className="text-xs font-bold tabular-nums text-muted">{due} due by Sunday{mine.late.length ? ` · ${mine.late.length} late` : ''}</span>}
      </div>
      {!active.length ? (
        <>
          <p className="mt-2 text-sm text-muted">A final year project, a business launch, an event… break it into tasks and milestones and move them across a board.</p>
          <button type="button" onClick={() => setView('projects')} className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rust px-3.5 text-sm font-extrabold text-white hover:bg-rust-strong">
            <Plus className="h-4 w-4" aria-hidden="true" />Start a project
          </button>
        </>
      ) : (
        <ul className="-mx-2 mt-2 grid grid-cols-[minmax(0,1fr)]">
          {active.slice(0, 3).map((p) => {
            const s = projectStats(p, today);
            return (
              <li key={p.id}>
                <button type="button" onClick={() => openProject(p.id)} className="block w-full rounded-xl px-2 py-2 text-left hover:bg-panel">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-semibold text-charcoal">{p.title}</span>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-muted">{s.pct}%</span>
                  </span>
                  <Bar pct={s.pct} className="mt-1.5" height="h-1.5" label={`${p.title}: ${s.pct}% done`} />
                  {s.nextMilestone && (
                    <span className="mt-1 flex min-w-0 items-center gap-1 text-xs text-muted"><Diamond className="h-3 w-3 shrink-0 text-[#7C3AED]" aria-hidden="true" /><span className="truncate">Next: {s.nextMilestone.text}</span></span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {active.length > 0 && (
        <button type="button" onClick={() => setView('projects')} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-charcoal">
          All projects{active.length > 3 ? ` (${active.length})` : ''}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
