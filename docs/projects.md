# Projects and tasks

Module 4 of the build order (after Pages, Habits and the Calendar). A **project** is a bigger piece of work, such as a
final year project, a business launch, an event or a move, laid out as **tasks**, **subtasks** and **milestones** on a
board.

## Where to find it

- **Menu:** Projects (between Pages and Habits).
- **Phones:** the Dashboard's **Projects** card ("Start a project", a project's name, or "All projects"). You can also
  use Find anything (the search button) and type "Projects". The bottom bar keeps its seven items.
- **Dashboard:**
  - the **Projects** card: up to three active projects, with progress, the next milestone and how many tasks are due by Sunday;
  - a one-time **New: Projects** banner.
- **Calendar:** a new **Tasks & milestones** filter chip. Task due dates show on their day, and milestones are marked ◆.
- **Landing page:** the "New · Projects" section (`#projects`) and a Projects link in the header. It is no longer under
  "Coming next".

## How it is built: on goals, not beside them

A project is a goal with `kind = 'project'`, and its tasks are that goal's steps (`sub_plans`). There is no
separate projects or tasks table and no copied records. So, with no extra code:

- ticking a task earns step points (15), keeps the streak, counts towards the goal badges, and finishing every task
  completes the project (`set_task_done` and the existing triggers);
- projects appear in "What should I do now?", the Planner, Catch up (when past their finish date), History, sharing
  with partners and the goal notes page ("Notes page" on a project);
- any goal can become a project ("New project" → "Start from a goal you already have"), and a project can become a
  goal again ("Make it a goal"). Nothing is lost either way.

Projects are left out of the Dashboard's "Your goals" list and its progress ring, because they have their own card.

## What a task has (`supabase/projects.sql`, part 14)

| Column on `sub_plans` | Meaning |
| --- | --- |
| `stage` | `TODO`, `DOING` or `BLOCKED` ("Stuck") while not done. Done is still `is_completed`. |
| `priority` | `HIGH`, `MEDIUM`, `LOW` or none |
| `due_date` | a deadline, shown in My tasks and on the calendar |
| `is_milestone` | a checkpoint on the way (main tasks only) |
| `parent_id` | makes it a subtask of a main task in the same project. One level only. Deleting a main task deletes its subtasks. |

Plus `goals.kind` (`goal` or `project`). The database enforces:

- subtasks are one level deep;
- a subtask's main task is in the same project;
- a task with subtasks can't become a subtask itself;
- a subtask can't be a milestone;
- a project holds at most 300 tasks.

Row-level security is unchanged: a step belongs to its goal's owner. New column grants cover only the new columns.

**Undo and tests:**
- `supabase/projects_down.sql` removes the columns, the trigger and `kind`, and restores `create_goal`;
- `supabase/tests/projects.sql` checks P1–P7: kinds, the new fields and their checks, the subtask rules, progress and
  completion through `set_task_done`, deleting a parent, another user, and the 300-task limit. It ends in a rollback.

**Applied to the live project on 2026-12-26:**
- the rolled-back trial of the migration and tests passed, and so did the down-script trial;
- afterwards all 90 existing goals were `kind = 'goal'`, and all 154 existing steps had the defaults (`TODO`, no parent, not a milestone);
- no test users were left;
- the security advisor shows no new findings.

## Screens

- **Projects:** a card per active project (progress, in progress, stuck, late, days left, next milestone), then
  finished projects. With no projects yet, there are four ideas with first tasks: final year project, small business,
  event, move.
- **My tasks:** every open task with a date across all goals and projects, grouped into Late, Today, This week (to
  Sunday), Later, plus undated project tasks under "No date yet". Tick from the list.
- **A project:**
  - **Board:** To do, Doing, Stuck and Done. Drag a card to another column (on a computer), or open it and tap
    where it is. Moving to Done ticks it. Moving out of Done unticks it. Cards show priority, due date and subtask
    count. On phones the board scrolls sideways inside the page.
  - **List:** open tasks sorted by priority, then due date, with subtasks indented under their main task. Done tasks
    are listed below.
  - **Milestones:** the checkpoints in date order, as a road to the finish line. Tick one when it is reached.
  - **Add a task** (or a milestone, in the Milestones view) with an optional due date.
  - **Edit, Notes page, Make it a goal, Archive, Delete** (the last three ask for a second tap).
- **A task** (dialog): name, where it is (applied at once), priority, due date, time estimate (used by "What should I
  do now?"), milestone, "Part of" (makes it a subtask), subtasks (add, tick, remove), delete.

## Client

| File | What |
| --- | --- |
| `src/lib/projects.js` | Columns, `taskTree`, `sortTasks`, `dueText`/`dayText`, `projectStats`, `milestonesOf`, `myTasks`, `timeframeFor`, form checks |
| `src/lib/projects.test.js` | 11 tests, including tasks on the calendar |
| `src/components/projects/ProjectsView.jsx` | Projects, My tasks, and a project's Board, List and Milestones |
| `src/components/projects/TaskSheet.jsx`, `ProjectForm.jsx`, `Dialog.jsx` | The task and project dialogs |
| `src/components/projects/ProjectsCard.jsx` | The Dashboard card |
| `src/api/index.js` | Task fields on every goal, `updateTask`, `addTask(goalId, text, extra)`, `createGoal({ kind })` |
| `src/context/AppContext.jsx` | `openProject`, `createProject`, `updateProject`, `updateTask`, `moveTask` |
| `src/lib/calendar.js` | The `task` kind in `itemsOn` |

## Checks run

- `npm test`: all unit tests pass (11 new).
- Browser check against the sample-data build (`checkproj`, 57 checks), covering:
  - the Dashboard card and banner;
  - My tasks: groups, and ticking from the list;
  - the board columns, and dragging a card;
  - adding a task with a date;
  - the task dialog: stage, priority, subtasks, Done and back, "Part of";
  - the List and Milestones views, and adding and reaching a milestone;
  - calendar items, the filter, and opening a task's project from the calendar;
  - creating, editing, turning into a goal and back, and deleting a project;
  - finishing a project;
  - 360 and 768 px widths;
  - no console errors.
- The earlier suites (calendar, habits, pages, editor, drafts, home, landing) pass again. Their scripts were updated
  for the new banner and the fuller sample data.
- Dark mode checked by eye.

## Not done yet

- **Dependencies** ("this task waits on that one"): use the Stuck column for now.
- Reminders for task due dates: they show in My tasks, the calendar and the Projects card, but there are no pushes.
- A shared project with a partner works as a shared goal does today (the partner sees the tasks and ticks), with no
  board for them.
