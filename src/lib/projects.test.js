import { describe, expect, it } from 'vitest';
import { columnOf, dueText, milestonesOf, myTasks, projectFields, projectStats, sortTasks, taskFields, taskTree, timeframeFor } from './projects';
import { itemsOn, KINDS } from './calendar';

const T = (id, f = {}) => ({ id, text: `t${id}`, done: false, estimate: null, stage: 'TODO', priority: null, due: null, milestone: false, parentId: null, ...f });
const P = (f = {}) => ({ id: 1, kind: 'project', title: 'Shop', status: 'ACTIVE', category_id: null, due_date: '2026-12-01', timeframe: 'MONTHLY', sub_plans: [], ...f });
const TODAY = '2026-11-11';   // a Wednesday

describe('tasks', () => {
  it('sit in a column by their tick and stage', () => {
    expect(columnOf(T(1))).toBe('TODO');
    expect(columnOf(T(1, { stage: 'DOING' }))).toBe('DOING');
    expect(columnOf(T(1, { stage: 'BLOCKED', done: true }))).toBe('DONE');
  });
  it('group subtasks under their main task, and orphans stand alone', () => {
    const g = P({ sub_plans: [T(1), T(2, { parentId: 1 }), T(3), T(4, { parentId: 1 }), T(5, { parentId: 99 })] });
    const tree = taskTree(g);
    expect(tree.map((t) => t.id)).toEqual([1, 3, 5]);
    expect(tree[0].subtasks.map((t) => t.id)).toEqual([2, 4]);
  });
  it('sort by priority, then due date, then age', () => {
    const list = [T(1), T(2, { priority: 'LOW' }), T(3, { priority: 'HIGH', due: '2026-11-20' }), T(4, { priority: 'HIGH', due: '2026-11-12' }), T(5, { due: '2026-11-01' })];
    expect(sortTasks(list).map((t) => t.id)).toEqual([4, 3, 2, 5, 1]);
  });
  it('describe due dates plainly', () => {
    expect(dueText(null, TODAY)).toBe('');
    expect(dueText('2026-11-11', TODAY)).toBe('Today');
    expect(dueText('2026-11-12', TODAY)).toBe('Tomorrow');
    expect(dueText('2026-11-10', TODAY)).toBe('1 day late');
    expect(dueText('2026-11-08', TODAY)).toBe('3 days late');
    expect(dueText('2026-11-20', TODAY)).toMatch(/20/);
  });
});

describe('a project at a glance', () => {
  it('counts columns, progress, late tasks and milestones', () => {
    const g = P({ sub_plans: [T(1, { done: true }), T(2, { stage: 'DOING' }), T(3, { stage: 'BLOCKED', due: '2026-11-01' }),
      T(4, { milestone: true, due: '2026-11-20' }), T(5, { milestone: true, done: true, due: '2026-11-05' }), T(6, { milestone: true })] });
    const s = projectStats(g, TODAY);
    expect(s.columns).toEqual({ TODO: 2, DOING: 1, BLOCKED: 1, DONE: 2 });
    expect(s.pct).toBe(33);
    expect(s.late).toBe(1);
    expect(s.milestones).toEqual({ done: 1, total: 3 });
    expect(s.nextMilestone.id).toBe(4);
    expect(s.daysLeft).toBe(20);
    expect(milestonesOf(g).map((t) => t.id)).toEqual([5, 4, 6]);
  });
  it('is empty without tasks', () => {
    expect(projectStats(P(), TODAY)).toMatchObject({ total: 0, pct: 0, nextMilestone: null });
  });
});

describe('my tasks', () => {
  it('groups open dated tasks across goals and projects; undated project tasks are someday', () => {
    const goals = [
      P({ sub_plans: [T(1, { due: '2026-11-09' }), T(2, { due: TODAY }), T(3, { due: '2026-11-15' }), T(4, { due: '2026-11-16' }), T(5), T(6, { due: TODAY, done: true })] }),
      P({ id: 2, kind: 'goal', sub_plans: [T(7), T(8, { due: '2026-11-13' })] }),
      P({ id: 3, status: 'COMPLETED', sub_plans: [T(9, { due: TODAY })] }),
    ];
    const m = myTasks(goals, TODAY);
    const ids = (k) => m[k].map((r) => r.task.id);
    expect(ids('late')).toEqual([1]);
    expect(ids('today')).toEqual([2]);
    expect(ids('week')).toEqual([8, 3]);   // to Sunday the 15th, in date order
    expect(ids('later')).toEqual([4]);
    expect(ids('someday')).toEqual([5]);   // the plain goal's undated step stays with its goal
  });
});

describe('forms', () => {
  it('a project needs a name and a finish date, and lands in the matching period', () => {
    expect(projectFields({ title: ' ', due: '2026-12-01' }, TODAY).problem).toMatch(/name/);
    expect(projectFields({ title: 'Shop', due: '' }, TODAY).problem).toMatch(/finish date/);
    const { fields } = projectFields({ title: ' Shop ', due: '2026-12-20', why: ' Income ' }, TODAY);
    expect(fields).toMatchObject({ title: 'Shop', kind: 'project', due_date: '2026-12-20', quote: 'Income', timeframe: 'YEARLY' });
    expect(timeframeFor('2026-11-15', TODAY)).toBe('WEEKLY');
    expect(timeframeFor('2026-11-30', TODAY)).toBe('MONTHLY');
    expect(timeframeFor('2027-02-01', TODAY)).toBe('YEARLY');
  });
  it('a task needs a name, a sensible estimate, and a subtask is not a milestone', () => {
    expect(taskFields({ text: '' }).problem).toBeTruthy();
    expect(taskFields({ text: 'x', estimate: 3 }).problem).toMatch(/estimate/);
    expect(taskFields({ text: 'x', milestone: true, parentId: 4 }).problem).toMatch(/milestone/);
    expect(taskFields({ text: ' Logo ', priority: 'HIGH', due: '2026-11-20', estimate: '60' }).fields)
      .toEqual({ text: 'Logo', stage: 'TODO', priority: 'HIGH', due: '2026-11-20', milestone: false, parentId: null, estimate: 60 });
  });
});

describe('on the calendar', () => {
  const all = new Set(KINDS.map((k) => k.id));
  const base = { goals: [P({ sub_plans: [T(1, { due: TODAY, milestone: true }), T(2, { due: TODAY, done: true }), T(3, { due: '2026-11-10' })] })], dayPlans: [], events: [], categories: [] };
  it('shows dated tasks and milestones on their day', () => {
    const items = itemsOn({ ...base, key: TODAY, kinds: all, now: new Date(2026, 10, 11, 9) }).filter((i) => i.kind === 'task');
    expect(items.map((i) => [i.task.id, i.milestone, i.done])).toEqual([[1, true, false], [2, false, true]]);
    const late = itemsOn({ ...base, key: '2026-11-10', kinds: all, now: new Date(2026, 10, 11, 9) });
    expect(late[0].overdue).toBe(true);
  });
  it('can be switched off', () => {
    const items = itemsOn({ ...base, key: TODAY, kinds: new Set(['event', 'goal']), now: new Date(2026, 10, 11, 9) });
    expect(items.some((i) => i.kind === 'task')).toBe(false);
  });
});
