# Habits

Module 2 of the build order (after Pages). Shipped as one increment.

## Where to find it

- **Menu:** Habits, between Pages and Calendar. On phones it is in the bottom bar.
- **Dashboard:** the **Habits today** card in the right-hand column (one tap ticks a habit), and a one-time **New: Habits** banner.
- **Find anything (Ctrl/⌘ K):** type "habits".
- **Landing page:** the "New · Habits" section (`#habits`), and a Habits link in the header. Habits is no longer listed under "Coming next".

## The model

A habit is a **day plan** with `kind = 'habit'`. No new table.

| Frequency in the form | Stored as |
| --- | --- |
| Every day | `repeat_rule = 'DAILY'` |
| On certain days | `repeat_rule = 'WEEKLY'`, `repeat_days` bitmask |
| N times a week, any days | `repeat_rule = 'DAILY'`, `per_week = N` (1–6 in the form, 1–7 allowed by the database) |

A check-in is the plan's `DONE` mark for that day, written by the existing `mark_day_plan()`. So, with no extra code, a habit:

- keeps the Daylo streak (`touch_streak`);
- earns 10 points per tick, and counts toward perfect days and weekly medals;
- shows in the Planner and the Dashboard's day list;
- can have a reminder: the "Remind me at" time is the plan's `start_time`, which the `notify` function already uses;
- follows the partner sharing of day plans, with **Hide from partners** (`is_private`);
- is deleted with its history, like any plan.

**Times-a-week habits** can be done on any day, so they would otherwise "fail" every day they are not done. `plansOn()` (`src/lib/utils.js`) therefore leaves them out of a day unless they were done that day. As a result they never stop a perfect day and never weigh down the day's load.

Known gap: the `notify` Edge Function still treats a times-a-week habit with a reminder as due every day. It sends the reminder daily, and the morning email lists it, until it is ticked that day. Fixing this needs a function redeploy. It is listed for the next notify update.

## Database (`supabase/habits.sql`, part 12)

- Adds three columns to `day_plans`:
  - `kind` (`'plan'` or `'habit'`, default `'plan'`);
  - `icon` (16 characters or fewer);
  - `per_week` (1–7).
- Adds three checks:
  - only habits have an icon or a `per_week`;
  - a habit must repeat;
  - `per_week` only goes with `DAILY`.
- Adds a partial index on habits.
- Grants:
  - insert on all three columns;
  - update on `icon` and `per_week` only, so `kind` is fixed once a row is made.
- `habits_down.sql` removes exactly these.
- `tests/habits.sql` checks H1–H7:
  - plans stay plans;
  - the three frequencies;
  - shape rules;
  - `kind` can't be changed;
  - check-ins touch the streak;
  - another user can't see or tick your habits;
  - anon can't read.
  It ends in a rollback.

Applied to the live project on 2026-12-25:

- the trial run, the down-script trial, and the tests against the live schema all passed and were rolled back;
- all 157 existing day plans read `kind = 'plan'` afterwards;
- the security advisor shows no new findings from this change.

## Client

| File | What |
| --- | --- |
| `src/lib/habits.js` | Pure maths: `dueOn`, `streak`/`bestStreak` (days, or weeks for times-a-week), `completion` (last 30 days), `history` (12-week grid), `weeklyCounts`, `milestones` (7/30/100/365 days or 4/12/26/52 weeks), `openToday`. Today never breaks a streak. Skipped days are not due |
| `src/lib/habits.test.js` | 13 tests |
| `src/components/habits/HabitsView.jsx` | Today / Not today / Starting later lists with one-tap check-ins; the add/edit form (name, icon, how often, reminder, hide from partners); ideas to start from; the detail panel (stats, tappable 12-week grid, week-by-week bars, milestones, edit, delete) |
| `src/components/habits/HabitsCard.jsx` | Dashboard card |
| `src/components/WhatsNew.jsx` | The Dashboard's one-time news banner. It now holds a list (newest first): Habits, then the earlier Pages news |
| `src/api/index.js` | `kind`, `icon`, `per_week` read with every plan; `kind` set only on create |

## Checked

- `npm test`: 114 passed.
- Production build passes.
- Browser checks on the sample-data build passed:
  - `checkhabits`: 25 checks covering Dashboard tick and untick, page tick, streak units, grid back-fill, create, edit, delete, ideas, Planner integration, the keyboard, and 360 px and 320 px phones;
  - `checklanding`: 10 checks;
  - the Pages suites, which still pass.
- Dark mode was checked by eye. One bug was found (an invisible "New habit" button) and fixed.
- Not checked: a signed-in run against a real account. That needs the account owner.
