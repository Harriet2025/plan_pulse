# Calendar

Module 3 of the build order (after Pages and Habits). It replaces the month-only calendar with one calendar for
everything, shown by **year, month, week or day**, and adds **events**.

## Where to find it

- **Menu:** Calendar. On phones, open it from the Dashboard's **Coming up** card ("Open calendar"), or from the Planner.
- **Dashboard:**
  - the **Coming up** card (events in the next 7 days, plus "Add event");
  - a one-time **New: one calendar** banner.
- **Bell:** coming events are listed under "Coming up".
- **Landing page:** the "New · Calendar" section (`#calendar`) and a Calendar link in the header. It is no longer under "Coming next".

## What it shows

| Kind | From | Colour |
| --- | --- | --- |
| Events | `calendar_events` (new) | Its category's colour, otherwise teal |
| Plans | `day_plans` (kind `plan`), on every day they happen | Blue |
| Habits | `day_plans` (kind `habit`), on the days they are due | Green |
| Goal deadlines | `goals.due_date` | The goal's category colour |
| Tasks & milestones | `sub_plans.due_date` (part 14) | Orange; milestones purple |
| Content | `content_items.publish_on` / `posted_on` (part 16) | Pink; posted ones crossed out |

- **Filters:**
  - a chip for each kind (the choice is remembered on this device);
  - a category selector, which keeps only events and goals in that category (plans have no category).
- **Views:**
  - **Year:** twelve small months. Each day is shaded by how much is on it, with a dot for a goal deadline. Above them is a summary of the year: events, deadlines, and days with something on. Click a month name to open that month.
  - **Month:** as before, with day-load bars. In each cell, deadlines come first, then events, then timed plans, then habits.
  - **Week / Day:** a time grid with an all-day row and a red line for the time now. Items that overlap sit side by side. Click an empty slot to start an event at that half hour. On phones the week view is a list of days.
- **Keys:** T today · Y M W D views · ← → move · N new event. Not active while typing or when a dialog is open.
- **The panel on the right:**
  - the selected day's items;
  - the time planned, with "Lighten this day";
  - "Add event" and "Plan this day";
  - "Open in day view".
- **Clicking an item:**
  - an event opens it for editing;
  - a plan or habit opens that day in the Planner;
  - a goal deadline opens the goal.

**Tasks and milestones (added with Projects, `docs/projects.md`):** a goal or project task with a due date shows on that day under the **Tasks & milestones** filter. Milestones are marked ◆ and count as deadlines in the year view. Clicking one opens its project or goal. Filters saved before this kind existed get it switched on.

**Content (added with the content planner, `docs/content.md`):** a planned post shows on its day, at its time in the week and day views, under the **Content** filter; a posted one shows on the day it went out. Clicking it opens it in the planner.

## Events (`supabase/calendar_events.sql`, part 13)

- **What an event can be:**
  - all-day, or timed (a start, and an optional end);
  - one day or several (up to a year);
  - once, or every week, month or year, optionally until a date. A monthly event on the 31st falls on the last day of shorter months; a birthday on 29 February falls on 28 February in other years.
- **Details:** an optional category (built-in or your own), place, notes, and a reminder for timed events (from "when it starts" to "1 day before").
- **No points:** events are not ticked off, so they never change points, perfect days or streaks.
- **Privacy:** an event is private to its owner. Row-level security covers read, add, edit and delete. A category must be built-in or your own. Column grants mean the owner (`user_id`) can't be changed.
- **Undo and tests:**
  - `calendar_events_down.sql` removes the table and its trigger function;
  - `tests/calendar_events.sql` checks E1–E6: every kind of event, the shape rules, editing, another user, deleting, and signed-out visitors. It ends in a rollback.

**Applied to the live project on 2026-12-25:**
- the rolled-back trial of the migration and tests passed, and so did the down-script trial;
- afterwards the table had 4 policies and 0 rows, and no test users were left;
- the security advisor shows no findings for the new table.

**Reminders:** event reminders show as a sound, a toast and (if allowed) a desktop notification **while Daylo is open** in a tab or the installed app. Pushes when Daylo is closed need the `notify` Edge Function to read events. That is not done yet and is listed for the next notify update, together with the times-a-week habit note in `docs/habits.md`.

## Client

| File | What |
| --- | --- |
| `src/lib/calendar.js` | When events happen (`occurrenceStart`, `eventsOn`), everything on a day (`itemsOn`), side-by-side layout (`layoutTimed`), view helpers, form checks (`eventFields`), reminders (`eventReminders`) |
| `src/lib/calendar.test.js` | 18 tests |
| `src/components/CalendarView.jsx` | The views, filters, keys, and the selected-day panel |
| `src/components/calendar/TimeGrid.jsx` | Week and day time grid |
| `src/components/calendar/EventForm.jsx` | Add or edit an event (a dialog) |
| `src/components/calendar/UpcomingCard.jsx` | Dashboard card |
| `src/api/index.js` | Events are loaded with the snapshot (an empty list if the table is missing); `createEvent`, `updateEvent`, `deleteEvent` |

## Checked

- `npm test`: 132 passed.
- Production build passes.
- Browser checks on the sample-data build:
  - `checkcal` (41 checks): the Dashboard card and banner; month, next month and Today; the year view and opening a month; keys; overlaps and the now line; click-a-slot to add an event; edit; a wrong time explained; an all-day event over three days; filters and category; delete; a reminder while open; the bell; the remembered view; all four views fit at 390 px and 360 px.
  - The Habits, Pages, editor, drafts, home and landing suites all still pass.
- Dark mode was checked by eye.
- The landing header now switches to its menu button below 1280 px, because nine section links no longer fit at 1024 px.
- Not checked: a signed-in run on a real account. That needs the account owner.
