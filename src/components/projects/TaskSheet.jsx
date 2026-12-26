import { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { COLUMNS, TASK_PRIORITIES, columnOf, taskFields } from '../../lib/projects';
import { cn } from '../../lib/utils';
import { TwoTapButton } from '../ui';
import Dialog, { labelCls } from './Dialog';

const ESTIMATES = [['', 'Not sure'], ['15', '15 minutes'], ['30', '30 minutes'], ['45', '45 minutes'], ['60', '1 hour'], ['90', '1½ hours'],
  ['120', '2 hours'], ['180', '3 hours'], ['240', '4 hours'], ['360', '6 hours'], ['480', '8 hours']];

/** One task: its stage (applied at once), details (saved with Save), subtasks, and delete. Reads the live task by id. */
export default function TaskSheet({ goalId, taskId, onClose }) {
  const { goals, updateTask, moveTask, toggleTask, addTask, deleteTask } = useApp();
  const goal = goals.find((g) => g.id === goalId);
  const task = goal?.sub_plans.find((t) => t.id === taskId);
  const [f, setF] = useState(() => (task ? {
    text: task.text, priority: task.priority ?? '', due: task.due ?? '', milestone: task.milestone, parentId: task.parentId ?? '',
    estimate: task.estimate == null ? '' : String(task.estimate),
  } : null));
  const [sub, setSub] = useState('');
  const [busy, setBusy] = useState(false);
  if (!goal || !task || !f) return null;

  const subtasks = goal.sub_plans.filter((t) => t.parentId === task.id);
  const isSub = !!task.parentId;
  // Main tasks it could sit under: other main tasks of this project, when it has no subtasks of its own
  const parents = subtasks.length ? [] : goal.sub_plans.filter((t) => !t.parentId && t.id !== task.id);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const { problem, fields } = taskFields({ ...f, stage: task.stage, parentId: f.parentId ? Number(f.parentId) : null });
  const col = columnOf(task);

  const save = async (e) => {
    e.preventDefault();
    if (problem || busy) return;
    setBusy(true);
    const { stage, ...rest } = fields;
    const ok = await updateTask(task.id, rest, 'Task saved.');
    setBusy(false);
    if (ok) onClose();
  };
  const addSub = async () => {
    const text = sub.trim();
    if (!text) return;
    if (await addTask(goal.id, text, { parentId: task.id })) setSub('');
  };

  return (
    <Dialog title={isSub ? 'Subtask' : f.milestone ? 'Milestone' : 'Task'} onClose={onClose} onSubmit={save} wide>
      <p className="mt-0.5 truncate text-xs text-muted">{goal.title}</p>
      <label className={cn(labelCls, 'mt-3')}>Name
        <input className="field mt-1" value={f.text} onChange={set('text')} maxLength={500} />
      </label>

      <fieldset className="mt-3">
        <legend className={labelCls}>Where it is</legend>
        <div className="mt-1 grid grid-cols-4 gap-1 rounded-xl border border-oat bg-ivory p-1">
          {COLUMNS.map((c) => (
            <button key={c.id} type="button" aria-pressed={col === c.id} onClick={() => moveTask(goal.id, task, c.id)}
              className={cn('min-h-[36px] rounded-lg px-1 text-xs font-bold transition-colors', col === c.id ? (c.id === 'DONE' ? 'bg-success text-white' : 'bg-rust text-white') : 'text-charcoal hover:bg-panel')}>
              {c.label}
            </button>
          ))}
        </div>
        {col === 'BLOCKED' && <p className="mt-1 text-[11px] text-muted">Stuck: waiting on someone or something. Note what in the name, so you remember.</p>}
      </fieldset>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className={labelCls}>Priority
          <select className="field mt-1 !py-1.5" value={f.priority} onChange={set('priority')}>
            <option value="">None</option>
            {TASK_PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <label className={labelCls}>Due (optional)
          <input type="date" className="field mt-1 !py-1.5" value={f.due} onChange={set('due')} />
        </label>
        <label className={labelCls}>Takes about
          <select className="field mt-1 !py-1.5" value={f.estimate} onChange={set('estimate')}>
            {ESTIMATES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            {f.estimate && !ESTIMATES.some(([k]) => k === f.estimate) && <option value={f.estimate}>{f.estimate} minutes</option>}
          </select>
        </label>
      </div>

      {!f.parentId && (
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-charcoal">
          <input type="checkbox" className="h-4 w-4 accent-rust" checked={f.milestone} onChange={set('milestone')} />
          Milestone: a checkpoint on the way, shown on the project's road and the calendar
        </label>
      )}
      {parents.length > 0 && !f.milestone && (
        <label className={cn(labelCls, 'mt-3')}>Part of (makes it a subtask)
          <select className="field mt-1 !py-1.5" value={f.parentId} onChange={set('parentId')}>
            <option value="">Nothing: a main task</option>
            {parents.map((p) => <option key={p.id} value={p.id}>{p.text}</option>)}
          </select>
        </label>
      )}

      {!isSub && (
        <section className="mt-4" aria-label="Subtasks">
          <p className={labelCls}>Subtasks {subtasks.length > 0 && `· ${subtasks.filter((s) => s.done).length} of ${subtasks.length} done`}</p>
          <ul className="mt-1 grid gap-1">
            {subtasks.map((s) => (
              <li key={s.id} className="flex items-center gap-2 rounded-lg bg-ivory px-2 py-1.5">
                <button type="button" onClick={() => toggleTask(goal.id, s.id, !s.done)} aria-pressed={s.done} aria-label={s.done ? `Undo ${s.text}` : `Tick off ${s.text}`}
                  className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-md border', s.done ? 'border-success bg-success text-white' : 'border-oat bg-soft hover:border-rust')}>
                  {s.done && <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
                </button>
                <span className={cn('min-w-0 flex-1 truncate text-sm', s.done ? 'text-muted line-through' : 'text-charcoal')}>{s.text}</span>
                <button type="button" onClick={() => deleteTask(s.id)} aria-label={`Remove ${s.text}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-faint hover:bg-danger/10 hover:text-danger"><X className="h-3.5 w-3.5" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-1.5 flex gap-1.5">
            <input className="field !py-1.5 text-sm" value={sub} onChange={(e) => setSub(e.target.value)} maxLength={500} placeholder="Add a subtask"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } }} aria-label="New subtask" />
            <button type="button" onClick={addSub} disabled={!sub.trim()} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-oat bg-ivory px-3 text-xs font-bold text-charcoal hover:border-rust disabled:opacity-50">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />Add
            </button>
          </div>
        </section>
      )}

      {problem && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{problem}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="rounded-lg bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">Save</button>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">Close</button>
        <TwoTapButton icon={Trash2} label="Delete task" confirmText={subtasks.length ? `Tap again: delete with ${subtasks.length} subtask${subtasks.length === 1 ? '' : 's'}` : 'Tap again to delete'}
          onConfirm={async () => { if (await deleteTask(task.id)) onClose(); }}
          className="ml-auto rounded-lg px-2.5 py-2 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger">Delete</TwoTapButton>
      </div>
    </Dialog>
  );
}
