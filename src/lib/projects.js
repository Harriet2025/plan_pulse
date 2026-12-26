// Projects and tasks (supabase/projects.sql). A project is a goal with kind 'project'; its tasks are the goal's steps,
// with a stage (to do / doing / blocked), a priority, a due date, a milestone flag and one level of subtasks.
// Done is still the step's tick (set_task_done), so points, streaks and goal completion work as before.
import { addDays, isoWeekday, localDate, parseDay } from './utils';

export const COLUMNS = [
  { id: 'TODO', label: 'To do' },
  { id: 'DOING', label: 'Doing' },
  { id: 'BLOCKED', label: 'Stuck' },
  { id: 'DONE', label: 'Done' },
];
export const TASK_PRIORITIES = [
  { id: 'HIGH', label: 'High', color: '#DC2626' },
  { id: 'MEDIUM', label: 'Medium', color: '#D97706' },
  { id: 'LOW', label: 'Low', color: '#64748B' },
];
const PRIO_RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 };

export const isProject = (g) => g.kind === 'project';
export const projectsOf = (goals) => goals.filter(isProject);

/** The board column a task sits in. */
export const columnOf = (t) => (t.done ? 'DONE' : t.stage ?? 'TODO');

/** Main tasks in order, each with its subtasks: [{ ...task, subtasks: [...] }]. A subtask whose parent is gone shows as a main task. */
export function taskTree(goal) {
  const ids = new Set(goal.sub_plans.map((t) => t.id));
  const mains = goal.sub_plans.filter((t) => !t.parentId || !ids.has(t.parentId));
  return mains.map((m) => ({ ...m, subtasks: goal.sub_plans.filter((s) => s.parentId === m.id) }));
}

/** Open tasks first by priority, then by due date (none last), then in the order they were added. */
export function sortTasks(list) {
  return [...list].sort((a, b) => (PRIO_RANK[a.priority] ?? 3) - (PRIO_RANK[b.priority] ?? 3)
    || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.id - b.id);
}

/** A date as "Fri 14 Nov" (with the year when it is not this year). */
export function dayText(due, today) {
  if (!due) return '';
  const d = parseDay(due);
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== parseDay(today).getFullYear() && { year: 'numeric' }) });
}

/** "2 days late", "Today", "Tomorrow", "Fri 14 Nov", for an open task's due date. */
export function dueText(due, today) {
  if (!due) return '';
  const n = Math.round((parseDay(due) - parseDay(today)) / 86400000);
  if (n < 0) return `${-n} day${n === -1 ? '' : 's'} late`;
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return dayText(due, today);
}

/**
 * A project at a glance: { total, done, pct, columns: { TODO, DOING, BLOCKED, DONE }, late, milestones: { done, total },
 * nextMilestone, daysLeft } (daysLeft: to the project's due date; negative when past).
 */
export function projectStats(goal, today) {
  const tasks = goal.sub_plans;
  const columns = { TODO: 0, DOING: 0, BLOCKED: 0, DONE: 0 };
  for (const t of tasks) columns[columnOf(t)] += 1;
  const done = columns.DONE;
  const ms = tasks.filter((t) => t.milestone);
  const nextMilestone = ms.filter((t) => !t.done).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.id - b.id)[0] ?? null;
  return {
    total: tasks.length, done, pct: tasks.length ? Math.round((100 * done) / tasks.length) : 0, columns,
    late: tasks.filter((t) => !t.done && t.due && t.due < today).length,
    milestones: { done: ms.filter((t) => t.done).length, total: ms.length }, nextMilestone,
    daysLeft: goal.due_date ? Math.round((parseDay(goal.due_date) - parseDay(today)) / 86400000) : null,
  };
}

/** Milestones in date order (undated last), for the project's road. */
export function milestonesOf(goal) {
  return goal.sub_plans.filter((t) => t.milestone).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.id - b.id);
}

/**
 * Every open task with a due date or a stage, across active goals and projects, grouped for "My tasks":
 * { late, today, week, later, someday }, each [{ task, goal }]. `week` runs to this Sunday.
 * Someday holds open project tasks with no date. Plain goal steps without a date stay with their goal.
 */
export function myTasks(goals, today) {
  const sunday = localDate(addDays(parseDay(today), 7 - isoWeekday(parseDay(today))));
  const out = { late: [], today: [], week: [], later: [], someday: [] };
  for (const g of goals) {
    if (g.status !== 'ACTIVE') continue;
    for (const t of g.sub_plans) {
      if (t.done) continue;
      const row = { task: t, goal: g };
      if (!t.due) { if (isProject(g)) out.someday.push(row); continue; }
      if (t.due < today) out.late.push(row);
      else if (t.due === today) out.today.push(row);
      else if (t.due <= sunday) out.week.push(row);
      else out.later.push(row);
    }
  }
  const order = (a, b) => (a.task.due ?? '9999').localeCompare(b.task.due ?? '9999') || (PRIO_RANK[a.task.priority] ?? 3) - (PRIO_RANK[b.task.priority] ?? 3) || a.task.id - b.task.id;
  for (const k of Object.keys(out)) out[k].sort(order);
  return out;
}

/** The goal horizon a project's due date falls in, so it also sits in the right goal period. */
export function timeframeFor(due, today) {
  const t = parseDay(today);
  const sunday = localDate(addDays(t, 7 - isoWeekday(t)));
  if (due <= sunday) return 'WEEKLY';
  const monthEnd = localDate(new Date(t.getFullYear(), t.getMonth() + 1, 0));
  return due <= monthEnd ? 'MONTHLY' : 'YEARLY';
}

/**
 * A project form checked: { problem } or { fields } for createGoal/updateGoal.
 * form: { title, due, categoryId, why }.
 */
export function projectFields(form, today) {
  const title = (form.title ?? '').trim();
  if (!title) return { problem: 'Give the project a name.' };
  if (title.length > 255) return { problem: 'Keep the name under 255 characters.' };
  if ((form.why ?? '').trim().length > 500) return { problem: 'Keep "why it matters" under 500 characters.' };
  // Goals always carry a due date (the database sets one when left out), so a project asks for its finish date
  if (!form.due || !/^\d{4}-\d{2}-\d{2}$/.test(form.due)) return { problem: 'Pick a finish date. You can change it later.' };
  return {
    fields: {
      title, kind: 'project', category_id: form.categoryId || null, due_date: form.due, quote: (form.why ?? '').trim() || null,
      timeframe: timeframeFor(form.due, today), priority: 'MEDIUM',
    },
  };
}

/** A task form checked: { problem } or { fields } for addTask / updateTask. */
export function taskFields(form) {
  const text = (form.text ?? '').trim();
  if (!text) return { problem: 'Name the task.' };
  if (text.length > 500) return { problem: 'Keep the task under 500 characters.' };
  if (form.milestone && form.parentId) return { problem: 'A subtask cannot be a milestone.' };
  const est = form.estimate === '' || form.estimate == null ? null : Number(form.estimate);
  if (est !== null && !(est >= 5 && est <= 720)) return { problem: 'A time estimate is 5 minutes to 12 hours.' };
  return {
    fields: {
      text, stage: form.stage ?? 'TODO', priority: form.priority || null, due: form.due || null,
      milestone: !!form.milestone, parentId: form.parentId || null, estimate: est,
    },
  };
}
