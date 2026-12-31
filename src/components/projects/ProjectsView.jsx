import { useMemo, useState } from 'react';
import { Archive, ArrowLeft, CalendarDays, Check, Diamond, FileText, FolderKanban, LayoutList, Pencil, Plus, Route, SquareKanban, Target, Trash2, Undo2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { COLUMNS, TASK_PRIORITIES, columnOf, dayText, dueText, milestonesOf, myTasks, projectStats, projectsOf, sortTasks, taskTree } from '../../lib/projects';
import { POINTS } from '../../lib/rewards';
import { cn, localDate } from '../../lib/utils';
import { InfoTip, TwoTapButton, cardShadow, heroStyle } from '../ui';
import ProjectForm from './ProjectForm';
import TaskSheet from './TaskSheet';
import ProjectDoc from './ProjectDoc';
import { FolderCard, folderPaint } from './ProjectFolder';

// Projects (supabase/projects.sql): goals with kind 'project'. Their tasks are the goal's steps, so ticking one earns
// step points, keeps the streak, counts towards badges and can finish the project, exactly like a goal.

const IDEAS = [
  { icon: '🎓', title: 'Final year project', why: 'Graduate on time with work I am proud of.',
    tasks: ['Agree the topic with my supervisor', 'Write the proposal', 'Read and summarise 10 sources', 'Collect the data', 'Write chapters 1 to 3', 'Analyse the results', 'Submit the final copy'] },
  { icon: '🛍️', title: 'Launch a small business', why: 'An income of my own.',
    tasks: ['Choose the name', 'Work out costs and prices', 'Open the social media pages', 'Make the first 10 products', 'Get the first 5 customers'] },
  { icon: '🎉', title: 'Plan an event', why: 'A day people remember.',
    tasks: ['Set the date and budget', 'Book the venue', 'Send the invitations', 'Order food and drinks', 'Confirm the programme'] },
  { icon: '📦', title: 'Move to a new place', why: 'A calm start in the new place.',
    tasks: ['Give notice', 'Book the truck', 'Pack room by room', 'Change my address', 'Set up internet'] },
];
const TAB_KEY = 'auragoal.projects.tab';
const VIEW_KEY = 'auragoal.project.view';
const read = (k, ok, d) => { try { const v = localStorage.getItem(k); return ok.includes(v) ? v : d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } };
const tab = (on) => cn('inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-colors', on ? 'bg-soft text-charcoal shadow-sm' : 'text-muted hover:text-charcoal');
const prioOf = (id) => TASK_PRIORITIES.find((p) => p.id === id);

export default function ProjectsView() {
  const { projectId, goals } = useApp();
  const project = projectId ? goals.find((g) => g.id === projectId) : null;
  return project ? <ProjectPage project={project} /> : <ProjectsHome />;
}

// ---- The list of projects, and My tasks

function ProjectsHome() {
  const { goals, now, categories, openProject } = useApp();
  const today = localDate(now);
  const [view, setView] = useState(() => read(TAB_KEY, ['projects', 'tasks'], 'projects'));
  const [form, setForm] = useState(null);   // null | {} | { idea }
  const all = projectsOf(goals);
  const active = all.filter((p) => p.status === 'ACTIVE');
  const finished = all.filter((p) => p.status === 'COMPLETED');
  const mine = useMemo(() => myTasks(goals, today), [goals, today]);
  const dueSoon = mine.late.length + mine.today.length + mine.week.length;
  const show = (v) => { setView(v); keep(TAB_KEY, v); };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-5">
      <section className="relative overflow-hidden rounded-3xl p-5 text-white md:p-6" style={heroStyle} aria-label="Projects">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-white/70">Projects</p>
            <h2 className="mt-1 flex items-center gap-1.5 font-display text-2xl font-extrabold">
              {!all.length ? 'Big things, one task at a time' : `${active.length} active project${active.length === 1 ? '' : 's'}`}
              <InfoTip tone="light" label="What are projects?" text="A project is a big piece of work with many tasks, like a final-year project or planning an event. Add tasks, move them from To do to Done, and their deadlines show on your calendar." />
            </h2>
            <p className="mt-1 max-w-lg text-sm text-white/80">
              {!all.length
                ? 'Start one below, or from an idea.'
                : dueSoon ? `${dueSoon} task${dueSoon === 1 ? '' : 's'} due by Sunday${mine.late.length ? `, ${mine.late.length} late` : ''}. Each finished task earns ${POINTS.step} points.`
                  : `Nothing due this week. Each finished task earns ${POINTS.step} points.`}
            </p>
          </div>
          <button type="button" onClick={() => setForm({})} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-soft px-4 py-2.5 text-sm font-extrabold text-rust-dark hover:bg-panel">
            <Plus className="h-4 w-4" aria-hidden="true" />New project
          </button>
        </div>
      </section>

      <div className="flex w-max gap-1 rounded-xl border border-oat bg-panel p-1" role="group" aria-label="Show">
        <button type="button" aria-pressed={view === 'projects'} onClick={() => show('projects')} className={tab(view === 'projects')}><FolderKanban className="h-4 w-4" aria-hidden="true" />Projects</button>
        <button type="button" aria-pressed={view === 'tasks'} onClick={() => show('tasks')} className={tab(view === 'tasks')}>
          <LayoutList className="h-4 w-4" aria-hidden="true" />My tasks{dueSoon > 0 && <span className="rounded-full bg-rust px-1.5 text-[11px] font-extrabold tabular-nums text-white">{dueSoon}</span>}
        </button>
      </div>

      {view === 'tasks' ? <MyTasks groups={mine} today={today} /> : !all.length ? (
        <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-labelledby="ideasH">
          <h3 id="ideasH" className="text-sm font-extrabold text-charcoal">Start from an idea</h3>
          <p className="mt-1 text-sm text-muted">Each comes with a first list of tasks you can change. Or turn a goal you already have into a project.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {IDEAS.map((idea) => (
              <button key={idea.title} type="button" onClick={() => setForm({ idea })} className="flex items-start gap-3 rounded-2xl border border-oat bg-ivory p-3 text-left transition-colors hover:border-rust">
                <span className="text-2xl leading-none" aria-hidden="true">{idea.icon}</span>
                <span className="min-w-0"><span className="block text-sm font-bold text-charcoal">{idea.title}</span><span className="block text-xs text-muted">{idea.tasks.length} tasks to start</span></span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          {active.length > 0 ? (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
              {active.map((p) => <FolderCard key={p.id} project={p} today={today} category={categories.find((c) => c.id === p.category_id)} onOpen={() => openProject(p.id)} />)}
            </div>
          ) : <p className="rounded-2xl border border-dashed border-oat p-5 text-center text-sm text-muted">No active projects. Start a new one when you are ready.</p>}
          {finished.length > 0 && (
            <section aria-labelledby="doneH">
              <h3 id="doneH" className="text-sm font-extrabold text-charcoal">Finished</h3>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
                {finished.map((p) => <FolderCard key={p.id} project={p} today={today} category={categories.find((c) => c.id === p.category_id)} onOpen={() => openProject(p.id)} />)}
              </div>
            </section>
          )}
        </>
      )}
      {form && <ProjectForm idea={form.idea} onClose={() => setForm(null)} />}
    </div>
  );
}

const GROUPS = [['late', 'Late'], ['today', 'Today'], ['week', 'This week'], ['later', 'Later'], ['someday', 'No date yet']];

function MyTasks({ groups, today }) {
  const [open, setOpen] = useState(null);   // { goalId, taskId }
  const total = GROUPS.reduce((n, [k]) => n + groups[k].length, 0);
  if (!total) {
    return <p className="rounded-3xl border border-oat bg-soft p-6 text-center text-sm text-muted" style={cardShadow}>No open tasks with a date. Give a task a due date and it shows here, and on your calendar.</p>;
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {GROUPS.filter(([k]) => groups[k].length).map(([k, label]) => (
        <section key={k} className="rounded-3xl border border-oat bg-soft p-4" style={cardShadow} aria-labelledby={`mt-${k}`}>
          <h3 id={`mt-${k}`} className={cn('flex items-center gap-2 text-sm font-extrabold', k === 'late' ? 'text-danger' : 'text-charcoal')}>
            {label}<span className="text-xs font-bold tabular-nums text-muted">{groups[k].length}</span>
          </h3>
          <ul className="-mx-1 mt-2 grid grid-cols-[minmax(0,1fr)]">
            {groups[k].map(({ task, goal }) => <TaskRow key={task.id} task={task} goal={goal} today={today} showGoal onOpen={() => setOpen({ goalId: goal.id, taskId: task.id })} />)}
          </ul>
        </section>
      ))}
      {open && <TaskSheet goalId={open.goalId} taskId={open.taskId} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** A task in a list: tick, name (opens it), and what matters at a glance. */
function TaskRow({ task, goal, today, showGoal = false, onOpen, sub = false, subCount = null }) {
  const { toggleTask, openProject, openGoal } = useApp();
  const prio = prioOf(task.priority);
  const late = !task.done && task.due && task.due < today;
  return (
    <li className={cn('flex min-w-0 items-center gap-2 rounded-xl px-1 py-1 hover:bg-panel', sub && 'ml-7')}>
      <button type="button" onClick={() => toggleTask(goal.id, task.id, !task.done)} aria-pressed={task.done} aria-label={task.done ? `Undo ${task.text}` : `Tick off ${task.text}`}
        className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-md border', task.done ? 'border-success bg-success text-white' : 'border-oat bg-ivory hover:border-rust')}>
        {task.done && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />}
      </button>
      <button type="button" onClick={onOpen} className="flex min-h-[40px] min-w-0 flex-1 flex-col justify-center text-left">
        <span className={cn('flex min-w-0 items-center gap-1.5 text-sm font-semibold', task.done ? 'text-muted line-through' : 'text-charcoal')}>
          {task.milestone && <Diamond className="h-3.5 w-3.5 shrink-0 text-[#7C3AED]" aria-label="Milestone" />}
          <span className="truncate">{task.text}</span>
        </span>
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted">
          {showGoal && <span className="truncate">{goal.title}</span>}
          {!task.done && task.stage !== 'TODO' && <span className={task.stage === 'BLOCKED' ? 'font-semibold text-warning' : 'font-semibold text-rust-dark'}>{task.stage === 'BLOCKED' ? 'Stuck' : 'Doing'}</span>}
          {subCount && <span className="tabular-nums">{subCount}</span>}
        </span>
      </button>
      {prio && !task.done && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: prio.color }} title={`${prio.label} priority`} aria-label={`${prio.label} priority`} />}
      {task.due && <span className={cn('shrink-0 text-xs font-semibold tabular-nums', late ? 'text-danger' : 'text-muted')}>{task.done ? dayText(task.due, today) : dueText(task.due, today)}</span>}
      {showGoal && (
        <button type="button" onClick={() => (goal.kind === 'project' ? openProject(goal.id) : openGoal(goal.id))} aria-label={`Open ${goal.title}`} title={goal.kind === 'project' ? 'Open project' : 'Open goal'}
          className="hidden h-8 w-8 shrink-0 place-items-center rounded-lg text-faint hover:bg-oat/60 hover:text-charcoal sm:grid">
          {goal.kind === 'project' ? <FolderKanban className="h-4 w-4" aria-hidden="true" /> : <Target className="h-4 w-4" aria-hidden="true" />}
        </button>
      )}
    </li>
  );
}

// ---- One project

const VIEWS = [['page', 'Page', FileText], ['board', 'Board', SquareKanban], ['list', 'List', LayoutList], ['road', 'Milestones', Route]];

function ProjectPage({ project }) {
  const { now, categories, closeProject, addTask, archiveGoal, deleteGoal, updateProject } = useApp();
  const today = localDate(now);
  const [view, setView] = useState(() => read(VIEW_KEY, VIEWS.map(([v]) => v), 'page'));
  const [edit, setEdit] = useState(false);
  const [open, setOpen] = useState(null);   // task id
  const [text, setText] = useState('');
  const [due, setDue] = useState('');
  const s = projectStats(project, today);
  const category = categories.find((c) => c.id === project.category_id);
  const finished = project.status === 'COMPLETED';
  const paint = folderPaint(project, category);
  const show = (v) => { setView(v); keep(VIEW_KEY, v); };
  const add = async (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    if (await addTask(project.id, t, { due: due || null, milestone: view === 'road' })) { setText(''); setDue(''); }
  };

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] gap-4">
      <button type="button" onClick={closeProject} className="inline-flex w-max items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />All projects
      </button>

      <div className="relative pt-7">
        {/* the folder's tab, with its area */}
        <span className="absolute left-0 top-0 flex h-8 max-w-[60%] items-center gap-1.5 rounded-t-xl px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-white" style={{ background: paint }}>
          <span className="absolute inset-0 rounded-t-xl bg-black/25" aria-hidden="true" /><span className="relative truncate">{category?.name ?? 'Project'}</span>
        </span>
        <section className="relative overflow-hidden rounded-3xl rounded-tl-none p-5 text-white md:p-6" style={{ background: paint }} aria-labelledby="projH">
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/10 to-black/15" aria-hidden="true" />
          {/* papers tucked in the folder */}
          <span className="pointer-events-none absolute -right-6 top-6 hidden h-40 w-56 rotate-6 rounded-lg bg-[rgb(var(--soft))] opacity-90 shadow-lg md:block" aria-hidden="true"
            style={{ backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 17px, rgb(var(--oat) / .8) 17px 18px)' }} />
          <span className="pointer-events-none absolute -right-2 top-10 hidden h-40 w-56 -rotate-3 rounded-lg bg-[rgb(var(--ivory))] opacity-80 shadow-md md:block" aria-hidden="true" />
          <div className="relative flex flex-wrap items-start justify-between gap-3 md:pr-56">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/90 text-2xl shadow-md" aria-hidden="true">{project.folder_icon || '📁'}</span>
              <div className="min-w-0">
                <h2 id="projH" className="break-words font-serif text-2xl font-semibold leading-tight [text-shadow:0_1px_2px_rgba(0,0,0,.25)] md:text-3xl">{project.title}</h2>
                {project.quote && <p className="mt-1 max-w-2xl font-hand text-xl leading-snug text-white/90">{project.quote}</p>}
              </div>
            </div>
          </div>
          <div className="relative mt-3 flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => setEdit(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-2 text-xs font-bold text-white hover:bg-white/25"><Pencil className="h-3.5 w-3.5" aria-hidden="true" />Edit</button>
            <TwoTapButton icon={Undo2} label="Turn back into a goal" confirmText="Tap again: make it a goal"
              onConfirm={async () => { if (await updateProject(project.id, { kind: 'goal' }, 'Now a goal again. Find it on your Dashboard.')) closeProject(); }}
              className="rounded-lg px-2.5 py-2 text-xs font-bold text-white/90 hover:bg-white/15" armedClassName="bg-white text-rust-dark">Make it a goal</TwoTapButton>
            <TwoTapButton icon={Archive} label="Archive project" confirmText="Tap again to archive"
              onConfirm={async () => { await archiveGoal(project.id); closeProject(); }}
              className="rounded-lg px-2.5 py-2 text-xs font-bold text-white/90 hover:bg-white/15" armedClassName="bg-white text-rust-dark">Archive</TwoTapButton>
            <TwoTapButton icon={Trash2} label="Delete project" confirmText="Tap again: delete it and its tasks"
              onConfirm={async () => { if (await deleteGoal(project.id)) closeProject(); }}
              className="rounded-lg px-2.5 py-2 text-xs font-bold text-white/80 hover:bg-white/15" armedClassName="bg-white text-danger">Delete</TwoTapButton>
          </div>
          <div className="relative mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end md:mr-56">
            <div>
              <div className="flex items-baseline justify-between text-xs text-white/80">
                <span><span className="font-bold tabular-nums text-white">{s.done} of {s.total}</span> tasks done</span>
                <span className="font-bold tabular-nums text-white">{s.pct}%</span>
              </div>
              <span className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-white/25" role="img" aria-label={`${s.pct}% done`}><span className="block h-full rounded-full bg-white" style={{ width: `${s.pct}%` }} /></span>
            </div>
            <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/80">
              <div className="flex gap-1"><dt>Finish by</dt><dd className="font-semibold text-white">{project.due_date ? (finished ? dayText(project.due_date, today) : dueText(project.due_date, today)) : 'No date'}</dd></div>
              {s.milestones.total > 0 && <div className="flex gap-1"><dt>Milestones</dt><dd className="font-semibold tabular-nums text-white">{s.milestones.done} of {s.milestones.total}</dd></div>}
              {s.late > 0 && <div className="flex gap-1"><dt>Late</dt><dd className="rounded bg-white px-1 font-semibold tabular-nums text-danger">{s.late}</dd></div>}
            </dl>
          </div>
          {finished && <p className="relative mt-3 w-max max-w-full rotate-[-2deg] rounded-md border-2 border-white px-3 py-1 text-sm font-extrabold uppercase tracking-wider">Finished · every task is done</p>}
        </section>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-2">
        {/* index tabs, like the dividers in a folder */}
        <div className="-mb-px flex gap-1 overflow-x-auto" role="group" aria-label="View">
          {VIEWS.map(([v, label, Icon]) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => show(v)}
              className={cn('inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-t-xl border border-b-0 px-3.5 text-sm font-bold transition-colors',
                view === v ? 'border-oat bg-soft text-charcoal shadow-[0_-3px_8px_-4px_rgba(0,0,0,.18)]' : 'border-transparent bg-oat/50 text-muted hover:bg-oat hover:text-charcoal')}>
              <Icon className="h-4 w-4" aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        {view !== 'page' && <form onSubmit={add} className="mb-1 flex w-full min-w-0 gap-1.5 sm:w-auto">
          <input className="field min-w-0 !py-2 text-sm sm:w-72" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label={view === 'road' ? 'New milestone' : 'New task'}
            placeholder={view === 'road' ? 'Add a milestone' : 'Add a task'} />
          <input type="date" className="field !w-auto !py-2 text-sm" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date (optional)" title="Due date (optional)" />
          <button type="submit" disabled={!text.trim()} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rust px-3 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">
            <Plus className="h-4 w-4" aria-hidden="true" /><span className="sr-only sm:not-sr-only">Add</span>
          </button>
        </form>}
      </div>

      {view === 'page' ? <ProjectDoc project={project} today={today} /> : !project.sub_plans.length ? (
        <p className="rounded-3xl border border-dashed border-oat p-8 text-center text-sm text-muted">No tasks yet. Add the first one above: the smallest next step is a good start.</p>
      ) : view === 'board' ? <Board project={project} today={today} onOpen={setOpen} />
        : view === 'list' ? <ListView project={project} today={today} onOpen={setOpen} />
          : <Road project={project} today={today} onOpen={setOpen} />}

      {edit && <ProjectForm project={project} onClose={() => setEdit(false)} />}
      {open && <TaskSheet goalId={project.id} taskId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Board({ project, today, onOpen }) {
  const { moveTask } = useApp();
  const [over, setOver] = useState(null);
  const [drag, setDrag] = useState(null);
  const tree = taskTree(project);
  const byCol = Object.fromEntries(COLUMNS.map((c) => [c.id, sortTasks(tree.filter((t) => columnOf(t) === c.id))]));
  const drop = (col) => (e) => {
    e.preventDefault(); setOver(null);
    const t = project.sub_plans.find((x) => x.id === Number(e.dataTransfer.getData('text/plain')));
    if (t && columnOf(t) !== col) moveTask(project.id, t, col);
  };
  return (
    <div className="-mx-3 overflow-x-auto px-3 pb-2 md:mx-0 md:px-0">
      <div className="grid min-w-[880px] grid-cols-4 gap-3">
        {COLUMNS.map((c) => (
          <section key={c.id} aria-labelledby={`col-${c.id}`} onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(c.id); } }} onDragLeave={() => setOver((o) => (o === c.id ? null : o))} onDrop={drop(c.id)}
            className={cn('flex min-h-[12rem] flex-col rounded-2xl border p-2.5 transition-colors', over === c.id ? 'border-rust bg-rust/5' : 'border-oat bg-panel')}>
            <h3 id={`col-${c.id}`} className="flex items-center justify-between px-1 pb-2 text-xs font-extrabold uppercase tracking-wider text-muted">
              {c.label}<span className="tabular-nums">{byCol[c.id].length}</span>
            </h3>
            <ul className="grid gap-2">
              {byCol[c.id].map((t) => {
                const prio = prioOf(t.priority);
                const subsDone = t.subtasks.filter((x) => x.done).length;
                const late = !t.done && t.due && t.due < today;
                return (
                  <li key={t.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(t.id)); e.dataTransfer.effectAllowed = 'move'; setDrag(t.id); }} onDragEnd={() => { setDrag(null); setOver(null); }}>
                    <button type="button" onClick={() => onOpen(t.id)} className={cn('w-full cursor-grab rounded-xl border bg-soft p-2.5 text-left shadow-sm transition-colors hover:border-rust active:cursor-grabbing', t.milestone ? 'border-[#7C3AED]/40' : 'border-oat', drag === t.id && 'opacity-50')}>
                      <span className={cn('flex items-start gap-1.5 text-sm font-semibold leading-snug', t.done ? 'text-muted line-through' : 'text-charcoal')}>
                        {t.milestone && <Diamond className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7C3AED]" aria-label="Milestone" />}<span className="min-w-0 break-words">{t.text}</span>
                      </span>
                      {(prio || t.due || t.subtasks.length > 0) && (
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted">
                          {prio && !t.done && <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: prio.color }} aria-hidden="true" />{prio.label}</span>}
                          {t.due && <span className={cn('inline-flex items-center gap-1 font-semibold', late ? 'text-danger' : '')}><CalendarDays className="h-3 w-3" aria-hidden="true" />{t.done ? dayText(t.due, today) : dueText(t.due, today)}</span>}
                          {t.subtasks.length > 0 && <span className="inline-flex items-center gap-1 tabular-nums"><Check className="h-3 w-3" aria-hidden="true" />{subsDone}/{t.subtasks.length}</span>}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {!byCol[c.id].length && <p className="px-1 py-4 text-center text-xs text-faint">{c.id === 'DONE' ? 'Finished tasks land here.' : c.id === 'BLOCKED' ? 'Waiting on something? Put it here.' : 'Nothing here.'}</p>}
          </section>
        ))}
      </div>
      <p className="mt-2 hidden text-xs text-muted md:block">Drag a card to another column, or open it to change where it is.</p>
    </div>
  );
}

function ListView({ project, today, onOpen }) {
  const tree = taskTree(project);
  const open = sortTasks(tree.filter((t) => !t.done));
  const done = tree.filter((t) => t.done);
  const rows = (list) => list.flatMap((t) => [
    <TaskRow key={t.id} task={t} goal={project} today={today} onOpen={() => onOpen(t.id)} subCount={t.subtasks.length ? `${t.subtasks.filter((x) => x.done).length}/${t.subtasks.length} subtasks` : null} />,
    ...t.subtasks.map((s) => <TaskRow key={s.id} task={s} goal={project} today={today} sub onOpen={() => onOpen(s.id)} />),
  ]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <section className="rounded-3xl border border-oat bg-soft p-4" style={cardShadow} aria-label="Open tasks">
        {open.length ? <ul className="grid grid-cols-[minmax(0,1fr)]">{rows(open)}</ul> : <p className="py-4 text-center text-sm text-muted">Every task is done.</p>}
      </section>
      {done.length > 0 && (
        <section className="rounded-3xl border border-oat bg-soft p-4" style={cardShadow} aria-labelledby="doneTasksH">
          <h3 id="doneTasksH" className="px-1 text-xs font-extrabold uppercase tracking-wider text-muted">Done · {done.length}</h3>
          <ul className="mt-1 grid grid-cols-[minmax(0,1fr)]">{rows(done)}</ul>
        </section>
      )}
    </div>
  );
}

function Road({ project, today, onOpen }) {
  const { toggleTask } = useApp();
  const ms = milestonesOf(project);
  if (!ms.length) {
    return <p className="rounded-3xl border border-dashed border-oat p-8 text-center text-sm text-muted">No milestones yet. Add checkpoints above, such as "Proposal approved" or "First customer", each with a date.</p>;
  }
  return (
    <section className="rounded-3xl border border-oat bg-soft p-5" style={cardShadow} aria-label="Milestones">
      <ol className="relative grid gap-4 border-l-2 border-oat pl-6">
        {ms.map((m) => {
          const late = !m.done && m.due && m.due < today;
          return (
            <li key={m.id} className="relative">
              <button type="button" onClick={() => toggleTask(project.id, m.id, !m.done)} aria-pressed={m.done} aria-label={m.done ? `Undo ${m.text}` : `Mark ${m.text} reached`}
                className={cn('absolute -left-[2.15rem] top-0.5 grid h-6 w-6 rotate-45 place-items-center rounded-md border-2', m.done ? 'border-[#7C3AED] bg-[#7C3AED] text-white' : 'border-[#7C3AED] bg-soft hover:bg-[#7C3AED]/10')}>
                {m.done && <Check className="h-3.5 w-3.5 -rotate-45" strokeWidth={3} aria-hidden="true" />}
              </button>
              <button type="button" onClick={() => onOpen(m.id)} className="block text-left">
                <span className={cn('block text-sm font-bold', m.done ? 'text-muted line-through' : 'text-charcoal')}>{m.text}</span>
                <span className={cn('block text-xs', late ? 'font-semibold text-danger' : 'text-muted')}>
                  {m.due ? (m.done ? `Reached · planned for ${dayText(m.due, today)}` : dueText(m.due, today)) : 'No date yet'}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {project.due_date && <p className="mt-4 border-t border-oat pt-3 text-xs text-muted">The finish line: <span className="font-semibold text-charcoal">{dueText(project.due_date, today)}</span></p>}
    </section>
  );
}
