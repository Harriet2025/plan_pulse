import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { projectFields } from '../../lib/projects';
import { addDays, cn, localDate } from '../../lib/utils';
import Dialog, { labelCls } from './Dialog';

/**
 * New project (optionally from an idea: { title, why, tasks }), or edit one (`project`).
 * A new project can also be an existing goal turned into a project, keeping its steps as tasks.
 */
export default function ProjectForm({ project, idea, onClose }) {
  const { createProject, updateProject, categories, goals, now, openProject } = useApp();
  const today = localDate(now);
  const editing = !!project;
  const [f, setF] = useState(() => (project
    ? { title: project.title, due: project.due_date ?? '', categoryId: project.category_id, why: project.quote ?? '', tasks: '' }
    : { title: idea?.title ?? '', due: localDate(addDays(now, 28)), categoryId: null, why: idea?.why ?? '', tasks: (idea?.tasks ?? []).join('\n') }));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [fromGoal, setFromGoal] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const { problem, fields } = projectFields(f, today);
  const tasks = f.tasks.split('\n').map((t) => t.trim()).filter(Boolean);
  const candidates = goals.filter((g) => g.kind !== 'project' && g.status === 'ACTIVE');

  const save = async (e) => {
    e.preventDefault();
    setTried(true);
    if (busy) return;
    if (fromGoal) {
      setBusy(true);
      const id = Number(fromGoal);
      const ok = await updateProject(id, { kind: 'project' }, 'Now a project. Its steps are its tasks.');
      setBusy(false);
      if (ok) { onClose(); openProject(id); }
      return;
    }
    if (problem) return;
    if (tasks.length > 50) return;
    setBusy(true);
    const ok = editing ? await updateProject(project.id, fields) : await createProject(fields, tasks);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Dialog title={editing ? 'Edit project' : 'New project'} onClose={onClose} onSubmit={save}>
      {!editing && candidates.length > 0 && (
        <label className={cn(labelCls, 'mt-3')}>Start from a goal you already have (optional)
          <select className="field mt-1 !py-1.5" value={fromGoal} onChange={(e) => setFromGoal(e.target.value)}>
            <option value="">No, a new project</option>
            {candidates.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </label>
      )}
      {fromGoal ? (
        <p className="mt-3 rounded-xl bg-panel p-3 text-sm text-muted">The goal becomes a project. Its steps become tasks, and its progress, points and badges stay as they are.</p>
      ) : (
        <>
          <label className={cn(labelCls, 'mt-3')}>Name
            <input className="field mt-1" value={f.title} onChange={set('title')} maxLength={255} placeholder="e.g. Final year project, Open the food stall" autoFocus />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className={labelCls}>Finish by
              <input type="date" className="field mt-1 !py-1.5" value={f.due} min={editing ? undefined : today} onChange={set('due')} required />
            </label>
            <label className={labelCls}>Category
              <select className="field mt-1 !py-1.5" value={f.categoryId ?? ''} onChange={(e) => setF((x) => ({ ...x, categoryId: e.target.value ? Number(e.target.value) : null }))}>
                <option value="">None</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          </div>
          <label className={cn(labelCls, 'mt-3')}>Why it matters (optional)
            <textarea className="field mt-1 min-h-[3.5rem]" value={f.why} onChange={set('why')} maxLength={500} placeholder="Keeps you going when it gets hard" />
          </label>
          {!editing && (
            <label className={cn(labelCls, 'mt-3')}>First tasks, one per line (optional)
              <textarea className="field mt-1 min-h-[6rem]" value={f.tasks} onChange={set('tasks')} placeholder={'Agree the topic with my supervisor\nWrite the proposal\nCollect the data'} />
              {tasks.length > 50 && <span className="mt-1 block text-danger">At most 50 here. Add the rest in the project.</span>}
            </label>
          )}
          {problem && (tried || f.title) && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{problem}</p>}
        </>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="rounded-lg bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">
          {editing ? 'Save' : fromGoal ? 'Make it a project' : 'Create project'}
        </button>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">Cancel</button>
      </div>
    </Dialog>
  );
}
