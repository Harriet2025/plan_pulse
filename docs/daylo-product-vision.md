# Daylo: product vision and long-term roadmap

Status: **draft for review** (2026-12-25).

This document sets the long-term direction for Daylo. It does not replace the approved Phase 1 plan,
[`docs/pages-phase-1.md`](pages-phase-1.md), which stays the immediate implementation plan. Every stage below is
built in small increments, and each one is tested, reviewed and deployed before the next begins.

---

## Contents

1. Vision and positioning
2. What exists today
3. Feature catalogue (modules A to M)
4. Functional description of each module
5. How the modules connect
6. Navigation and workspace structure
7. Daylo design principles
8. Architecture
9. Phased roadmap
10. Dependencies between features
11. Database templates versus built-in modules
12. Technical and security considerations
13. Relationship to the Phase 1 plan
14. Open decisions

---

## 1. Vision and positioning

**Daylo is a personal workspace that turns what you write into what you do.**

Notion gives you a blank canvas and leaves the planning to you. Planners give you a schedule, but nowhere to think.
Daylo joins the two:

- **Pages, databases and knowledge** are where you think, collect and organise.
- **Goals, tasks, the planner, habits and reviews** are where the work happens and progress shows.
- **Time is the spine.** Everything that has a date appears on your day, your week and your calendar. Everything you
  finish counts towards your streaks, points and reviews.

**Who it is for:**
- Students, especially at university or preparing for exams.
- Working professionals.
- Small business owners and freelancers.
- Anyone running a household or personal projects.

It is designed to work well on phones, on slow connections and on limited data.

**What makes Daylo different:**

| Daylo | A generic notes workspace |
|---|---|
| Opens on **your day**: what's due, what's planned, your habits and your next step | Opens on a page tree |
| Writing becomes action: send items from a page to a goal, the planner or a habit in one step | Tasks in a page are just text |
| Progress is visible and rewarded: streaks, points, levels, medals, weekly reviews | No sense of progress |
| An accountability partner, already built in | Collaboration without accountability |
| Ready-made systems for real life: study, small business, money, church and community | Generic templates |
| Light, fast and installable | Heavy web app |

**What Daylo is not:**
- It is not a copy of Notion's interface. Notion is the reference for *what* a workspace can do, not for how
  Daylo looks or behaves.
- It is not a team wiki. Daylo stays personal-first. Sharing is with a partner, or by publishing a single page.

---

## 2. What exists today

Read from the repository and the live database on 2026-12-25.

| Area | Existing pieces |
|---|---|
| **Stack** | React 18 and Vite, Tailwind with design tokens (`rust`, an accent and the surfaces), Framer Motion, lucide icons. Sections load on demand (`LOADERS` in `src/App.jsx`). Installable app (PWA) |
| **Backend** | Supabase: Postgres with RLS everywhere, column grants, `security definer` functions that check `auth.uid()`, a `private` schema for helpers. Migrations are "parts" 1–11 in `supabase/*.sql` |
| **Goals** | `goals` (category, priority, timeframe, due date, private flag, status), `sub_plans` (steps with a time estimate), `categories`, `reviews` (badges) |
| **Planner** | `day_plans` (time, duration, repeat daily, weekly or monthly, an end date, a private flag) and `day_plan_marks` (done or skipped per day). Calendar, weekly plan, catch-up, "lighten my day" |
| **Focus** | "What should I do now?" (`src/lib/next.js`) and the focus timer |
| **Reflection** | `journal_entries` (notes, weekly, monthly and yearly reviews, goal reflections, guided answers), wind-down |
| **Rewards** | `src/lib/rewards.js`: points, levels, perfect days and weekly medals, all worked out from saved records |
| **Partners** | `partnerships`, messages, shares, `team_goals` and team plans, challenges and check-ins, chat wallpapers, team goal pages and comments |
| **Notes** | `goal_pages` (the block editor attached to a goal) |
| **Reminders** | `push_subscriptions`, `notification_log`, the `notify` edge function (push and email), and `pg_cron` running it every minute |
| **Pages (Phase 1)** | `pages`, `page_refs`, `page_versions` and the `page-media` bucket, applied and tested. No screen uses them yet |
| **Look and feel** | Light and dark themes, several accent colours, Plus Jakarta Sans for headings, tightened corners and weights (`tailwind.config.js`) |

**Two consequences for the plan:**
- Habits, the calendar and reminders already have strong foundations: repeating plans with daily marks, a calendar
  view, and the notify worker. Those modules should **extend what exists, not start again**.
- Goals and tasks are already real tables. Databases must **show them, never copy them**.

---

## 3. Feature catalogue

Status: ✅ exists today · 🟡 partly exists · 🔨 Phase 1 (approved) · ⬜ planned.

**A. Workspace and navigation**
- Personal workspace 🔨
- Sidebar and navigation 🟡
- Nested pages 🔨
- Favourites 🔨
- Recent pages ⬜
- Breadcrumbs 🔨
- Global search 🔨 (pages) ⬜ (everything)
- Quick navigation (⌘K) 🔨
- Workspace dashboard 🟡
- Trash 🔨
- Archiving ⬜

**B. Pages and editor**
- Pages and sub-pages 🔨
- Rich text 🔨 (inline formatting)
- Headings, lists, checklists, callouts, quotes and dividers ✅
- Toggles, code blocks, images 🔨
- Files, bookmarks and embeds ⬜
- Slash commands ✅
- Drag and drop 🔨
- Columns ⬜
- Table of contents ⬜
- Templates 🔨
- History 🔨
- Internal links and backlinks 🔨

**C. Databases**
- User-created databases, records as pages, property types ⬜
- Relations, rollups and formulas ⬜
- Filters, sorting and grouping ⬜
- Database templates ⬜
- Bulk editing ⬜
- Linked views ⬜
- Views: table, board, calendar, timeline, list, gallery and chart ⬜

**D. Calendar and scheduling**
- Month, week and day views 🟡
- Events ⬜
- Deadlines and milestones 🟡
- Reminders ✅
- Filters ⬜
- External calendars (later) ⬜

**E. Goals, projects and tasks**
- Goals, steps, priorities, deadlines and progress ✅
- Repeating plans ✅
- Projects and milestones ⬜
- Subtasks, statuses and dependencies ⬜
- Project dashboards ⬜

**F. Habits**
- Repeating plans with daily marks, streaks and points ✅ (as plans)
- A habits view, custom frequencies, statistics and charts ⬜

**G. Knowledge hub**
- Notes and pages 🔨
- Tags, library, related pages and knowledge templates ⬜

**H. Finance**
- Income and expenses, categories, budgets, savings goals, monthly summaries and charts ⬜

**I. Content planner**
- Ideas, a calendar, drafts and scripts, platforms, status, campaigns and performance ⬜

**J. Reminders and notifications**
- Plan reminders and the morning email ✅
- Event, deadline and habit reminders 🟡
- Custom reminders and per-kind preferences ⬜

**K. Automation**
- Buttons, reusable actions, triggers and conditions, scheduled automations ⬜
- Webhooks (late) ⬜

**L. Dashboard and analytics**
- Today, progress, streaks and medals ✅
- A customisable dashboard, insights and charts ⬜

**M. Template library**
- Built-in page templates 🔨
- System templates: project, study, content, finance, habit, client and personal ⬜

---

## 4. Functional description of each module

### A. Workspace and navigation
- **One workspace per person.** Everything belongs to its owner (`user_id`), the same as today.
- **Sidebar:** see section 6.
- **Recent pages:** kept locally and from `updated_at`. No extra tracking table is needed at first.
- **Global search:** starts with pages (Phase 1) and grows to goals, tasks, plans, records, journal entries and
  habits. Each module adds a search function behind one `search_everything()` interface.
- **⌘K quick navigation:** jump to anything, and run actions such as "New page", "Add plan for tomorrow" or
  "Start focus".
- **Archiving** differs from the trash. Archived items are kept indefinitely but hidden from the sidebar and
  pickers. Goals already have `ARCHIVED`, and pages and databases would get an `archived_at`.

### B. Pages and editor
- **One editor everywhere:** goal pages, Pages, database records and templates all use the same editor and block
  format (Phase 1, section 4).
- **New block types** are added the same way as existing ones: a type name, its fields, how it is drawn and a test.
- **Later block types:**
  - toggle, code (with a language), image, file, bookmark (a link preview), embed, columns, table of contents;
  - live views: `goal`, `tasks`, `plans` (Phase 1), plus `database_view` and `habit`.
- **Embeds** are limited to an allowlist (for example YouTube, Google Maps and Figma) and shown in sandboxed
  iframes. Bookmark previews are fetched by a server function, never by the browser from an arbitrary site.
- **Columns** are a `columns` block holding child block lists. The format stays a list of blocks; nested lists
  appear only inside container blocks (toggle, columns, callout).

### C. Databases
- **A database** is a collection of **records**. Each record is a page: it opens with a title and content, and it
  carries **properties**.
- **Property types:**
  - text, number (with a format such as GH₵), date (or a date range), select, multi-select, status;
  - checkbox, URL, email, phone, file;
  - relation, rollup, formula;
  - created time, edited time.
- **Views** are saved ways of looking at one database: their type, filters, sort, grouping, visible properties and
  layout settings. Every database has at least one view.
  - Table first, then board, list, calendar, gallery, timeline and chart.
- **Relations** link records across databases in both directions. **Rollups** summarise related records (count,
  sum, average, percent done). **Formulas** use a small, safe expression language (see 8.4).
- **Linked views** show a view of a database inside any page, as a `database_view` block.
- **Database templates:** a record template (pre-filled properties and content), and whole database templates
  (module M).
- **Bulk editing:** select many records, then set a property, move, duplicate or delete them.

### D. Calendar and scheduling
- **One calendar for everything that has a date:** day plans (with their repeats), goal due dates, task deadlines,
  habit days, events, and any database whose records have a date property (deadlines, content dates, bill dates).
- **Events** are timed entries with a start and end, a location and a note. They belong in the planner's
  `day_plans` family (see 8.3) so they get repeats, marks and reminders for free.
- **Filters:** by source (plans, goals, habits, each database), category and privacy.
- **External calendars (later):** first read-only import of an ICS link, then Google Calendar sync through a server
  function holding the token. Tokens never reach the browser.

### E. Goals, projects and tasks
- **Today:** a goal has steps (`sub_plans`), and the planner has day plans.
- **Additions, all extending the existing tables:**
  - **Projects:** a project is a goal with a `kind` of `project`, milestones and a dashboard page. No separate
    projects table, so progress, badges and partners keep working.
  - **Milestones:** steps marked as milestones, with a date.
  - **Subtasks:** `sub_plans.parent_id`, one level deep.
  - **Status and priority on steps:** to do, doing, done, blocked; high, medium, low.
  - **Deadlines on steps:** `sub_plans.due_date`.
  - **Dependencies:** a `task_dependencies` table (a step blocked by another step), checked for loops like page
    nesting.
  - **Recurring tasks:** repeating day plans can link to a goal (`day_plans.goal_id`), so a weekly "Revise
    chapter" counts towards a goal.
- **Goals and tasks as a database:** the database engine reads goals and steps through a built-in **source
  adapter** (see 8.2). A board of your tasks is a view over `sub_plans`, not a copy.

### F. Habits
- **A habit** is a repeating day plan marked as a habit (`day_plans.kind = 'habit'`). Check-ins use
  `day_plan_marks`, which already exists, so streaks, points and perfect days work immediately.
- **Additions:**
  - frequencies such as "N times a week" or "every N days", beyond daily, weekly and monthly;
  - an optional amount per check-in (for example 8 glasses or 30 minutes);
  - a habits view with a grid, statistics, completion rate and charts;
  - habit reminders through the notify worker.
- **XP:** check-ins already earn plan points. Habit streak milestones (7, 30 or 100 days) can earn medals.

### G. Knowledge hub
- **A "Library" database template** with a type (note, article, course, documentation, book), tags (multi-select),
  a source URL and a status (to read, reading, done).
- **Related pages** are suggested from shared tags, shared links and backlinks.
- **Searchable** through global search, with filters by tag and type.

### H. Finance
- **A system template:** "Money" databases for transactions (amount, type income or expense, category, account
  such as cash, mobile money or bank, date), budgets (category, monthly limit), and savings goals.
- **Insights:** monthly summaries and charts are database chart views and rollups (spent this month against the
  budget).
- **Savings goals can link to Daylo goals,** so progress shows on the goal.
- **Privacy:** Daylo records amounts that you enter. It never connects to bank or mobile money accounts, and never
  stores card or account numbers.

### I. Content planner
- **A system template:** a "Content" database (idea, draft, scheduled, published; platform; publish date;
  campaign relation; script in the page content; performance numbers entered by hand) with board, calendar and
  table views.
- **Performance:** imported automatically only if a platform API is added later, through a server function.

### J. Reminders and notifications
- **One reminder model** for plans, events, habits, deadlines (goals, steps, records with a date) and custom
  reminders.
- **Delivery:** the existing `notify` edge function on its one-minute cron job. It already sends push
  notifications and email, and avoids duplicates with `notification_log`.
- **Preferences:** per kind (push, email or off), quiet hours, and the morning digest.
- **In the app:** the existing `NotifList`.

### K. Automation and quick actions
- **Buttons:** a block or a database property that runs a list of actions. Examples: "Add a record with these
  values", "Set a property", "Create tomorrow's plan", "Open a page".
- **Triggers:** a record is created, a property changes, a date arrives, or a schedule (daily or weekly).
  Conditions use the same filter language as views.
- **Actions run on the server** (the notify worker, or a sibling worker). They are limited per user, logged, and
  can only touch the owner's own data.
- **Webhooks (last):** outgoing first, with signed requests. Secrets are stored server-side.

### L. Dashboard and analytics
- **"Today"** stays the home screen: agenda, next step, habits due, deadlines, streak and medal progress.
- **Customisable:** a grid of widgets (today's agenda, a database view, goal progress, habit grid, a chart, recent
  pages, a quote). The layout is saved per user and per device size.
- **Insights:**
  - work out patterns, for example "You finish most tasks before noon" and "Revision slips on Fridays";
  - computed from records the person already has, in plain language, without AI;
  - shown only when there is enough data.

### M. Template library
- **Three kinds:**
  - page templates (Phase 1);
  - database templates (a database with properties and views);
  - **system templates:** a bundle of pages, databases, views, buttons and links. Examples: "Exam revision",
    "Small business", "Money", "Content studio", "Client manager", "Habits starter".
- **Installing a system template copies its structure** into the workspace, optionally with sample data the person
  can remove in one step.
- **Ghana-relevant starter templates:**
  - WASSCE, BECE and university revision;
  - a small business ledger (for example catering);
  - a susu or savings tracker;
  - a church or community programme;
  - wedding or funeral planning with budget and to-dos.

---

## 5. How the modules connect

```
                     ┌──────────────── Time spine (Today · Calendar · Reviews · Reminders) ────────────────┐
                     │   reads anything with a date: plans, events, habits, goal and step deadlines, records  │
                     └──────────────────────────────────────────────────────────────────────────────────────┘
                                ▲                      ▲                       ▲                ▲
  ┌───────────┐   links    ┌──────────┐  adapters  ┌────────────┐  records   ┌───────────┐   ┌──────────┐
  │   Pages   │◀──────────▶│  Goals ·  │◀──────────│  Database   │──────────▶│  Records   │   │  Habits  │
  │ (editor)  │  mentions  │  steps ·  │  (no copy) │   engine    │ are pages  │  (pages)   │   │ (= plans)│
  └───────────┘  backlinks │  plans    │            │ views·props │            └───────────┘   └──────────┘
        │                  └──────────┘            └────────────┘                  │
        └─────────── one block editor · one search · one template system · one reward system ───────┘
```

**The rules that keep this from becoming a pile of separate apps:**

1. **One record, one home.** A goal lives in `goals`, a step in `sub_plans`, a plan or habit or event in
   `day_plans`, a note or record in `pages`. Everything else refers to it by id.
2. **Links are typed references** (`page_refs` from Phase 1, extended with new target types such as `event`,
   `habit` and `database`). They are validated for existence and ownership by the database.
3. **Anything with a date can appear on the time spine.** Each source provides one function that returns its items
   for a date range.
4. **Anything you finish can count.** Rewards are worked out from saved records (as `rewards.js` does today), so
   adding a source of done-ness, such as habit check-ins, means adding one rule.
5. **Send to.** From any block, record or selection: send to a goal (as a step), to the planner (as a plan on a
   date), to habits, or to a database. This creates a real record and leaves a link behind, not a copy.

---

## 6. Navigation and workspace structure

An original structure, built around the day rather than a page tree.

**Desktop:**

```
┌────┬────────────────────────────────────────────────────────┬─────────────┐
│ ◉  │  Breadcrumbs · title                     ⌘K   +  ⋯    │  Day panel  │
│Today│                                                        │  (toggle)   │
│ ▦  │                                                        │ 09:00 Class │
│Plan │                Main canvas                             │ □ Revise ch3│
│ ◎  │   (Today dashboard, planner, a page, a database view)   │ ◌ Habits 2/4│
│Goals│                                                        │ Drop blocks │
│ ▤  │                                                        │ here to plan│
│Space│                                                        │ them today  │
│ ◇  │                                                        │             │
│Journ│                                                        │             │
│ ⚇  │                                                        │             │
│Partn│                                                        │             │
└────┴────────────────────────────────────────────────────────┴─────────────┘
```

- **The rail** (left, narrow, icon and label) has six hubs:
  - **Today:** the dashboard.
  - **Plan:** planner, calendar, weekly plan, catch-up.
  - **Goals:** goals, projects, habits.
  - **Spaces:** pages, databases, library, templates and trash.
  - **Journal.**
  - **Partners.**
  - Settings and profile sit at the bottom.
- **A context panel** opens beside the rail only in Spaces: the page tree, favourites, recent pages and databases.
  Other hubs use the full width.
- **The Day panel** is Daylo's signature. It is a collapsible panel on the right, available from any page, showing
  today's agenda, open steps and habits. Dragging a block or record into it plans it for today, and ticking there
  updates everywhere.
- **⌘K** finds anything and runs actions. **+** is quick capture: a plan, a step, a note, an expense or a habit
  check-in, chosen by what you type (the existing `quickadd.js` parsing grows into this).

**Phone:**
- A bottom bar with **Today · Plan · + · Spaces · Me**. "Me" holds goals, habits, the journal, partners and settings
  in a grid.
- The **+** button opens quick capture as a sheet.
- The Day panel becomes a pull-down from the top of Today.

**Fit with Phase 1:** Phase 1 adds "Pages" to the current sidebar and bottom bar (decision D1). That stays. The rail
is introduced later, in stage 3 below, as one reviewed change. "Spaces" is the proposed later name for the Pages
hub; see the open decisions.

---

## 7. Daylo design principles

Daylo's own look, building on the tokens it already has rather than imitating any other product.

1. **Time is the spine.** Dates, days and "now" are always visible and meaningful. Today is the home, and the
   current time and the next thing are never more than one tap away.
2. **Calm density.** Professional and quiet: generous line height and clear groupings, but no wasted screens.
   Show the useful number, not a wall of chrome.
3. **Progress you can feel.** Completion has weight: a satisfying tick, a filled ring, a streak flame, and a medal
   moment. These celebrations are earned, short, and can be turned off.
4. **Warm and confident.** The accent system (rust by default, user-selectable), warm neutral surfaces in light
   mode, and deep ink surfaces in dark mode. Plus Jakarta Sans for headings, the system sans for body text, and a
   monospace for code and numbers in tables.
5. **One clear action per view.** Each screen has one primary button. Secondary actions live in a `⋯` menu or ⌘K.
6. **Recognisable shapes:**
   - **Cards** carry a thin coloured edge for their category or database colour.
   - **Day chips** are used for dates.
   - **Status pills** are rounded and tinted, never neon.
   - **Progress rings and bars** are shown on goals, projects, habits and budgets.
7. **Motion with purpose.** About 150–200 ms transitions (Framer Motion, already used). Movement explains where
   something went: into the Day panel, into the trash, up a level. Reduced-motion preferences are respected.
8. **Empty states teach.** Every empty view shows what it is for, one example, and one button, or offers a template.
   For example: "No habits yet. Start with Drink water or Read 10 pages."
9. **Mobile is not a shrunken desktop.** Bottom sheets, large touch targets (44 px), swipe to complete or schedule,
   and offline capture.
10. **Accessible by default:** AA contrast in both themes, full keyboard use, visible focus, labelled controls, and
    screen-reader names for live blocks.

**A component library** is set up in stage 3 and grows from `src/components/ui.jsx`:
- Button, IconButton, Input, Select, DatePicker, Menu, Sheet, Dialog, Tabs, Pill, Chip, Card, ProgressRing, Toast,
  EmptyState, Skeleton, Tooltip;
- data components: Table, Board column, Calendar cell, Property editor.

They are documented in `docs/design-system.md` with light and dark examples.

---

## 8. Architecture

### 8.1 Foundations to share

| Foundation | Used by |
|---|---|
| **Block editor and block format** | goal pages, Pages, records, templates, journal (later) |
| **`pages` table** | pages, database records, templates |
| **Typed links (`page_refs`)** | backlinks, relations, "Pages about this goal or day" |
| **Database engine** (schema, views, filter language) | knowledge, finance, content, clients, and goals and tasks through adapters |
| **Time sources** (`items_between(from, to)` per source) | Today, calendar, reminders, timeline view |
| **Reward rules** (`rewards.js`) | goals, plans, habits, projects |
| **Notify worker** | reminders, digests, scheduled automations |
| **Search** | ⌘K and the global search page |
| **UI kit and design tokens** | every screen |

### 8.2 Database engine design (proposal for review in its own phase)

- **`databases`:** id, owner, title, icon, the page it lives in, `schema` (jsonb: properties with **stable ids**,
  types and options), and a `source` (`records`, or a built-in adapter: `goals`, `steps` or `plans`).
- **Records are pages:**
  - `pages.database_id` (null for ordinary pages) and `pages.props` (jsonb, keyed by property id).
  - Records reuse the editor, history, trash, links, search and media for free.
  - Records are hidden from the page tree.
- **`database_views`:** database id, type, name, position, and `config` (jsonb: filters, sort, group by, visible
  properties, widths, card cover, calendar date property).
- **`record_relations`:** from record, property id, to record. This is a real table, not ids inside JSON, so
  relations are checked for ownership, both directions are fast, and deletions are cleaned up.
- **Queries:** one `query_database(view_id, cursor, limit)` function. It turns the saved filter, sort and group
  settings into parameterised SQL against `props` (with GIN and expression indexes), checks ownership, and pages
  through results. The client never sends raw SQL.
- **Formulas and rollups:**
  - computed in the browser by a small expression evaluator (parse to a tree, a whitelist of functions, no `eval`);
  - rollups and simple formulas that views sort or filter by are also stored, recomputed by a trigger or on save;
  - a formula that can't be stored can't be filtered on server-side, and the view says so.
- **Built-in adapters:** a "Tasks" database shows `sub_plans` (with their goal as a relation) by mapping columns to
  properties. Editing a property writes to the real table through the existing functions (`set_task_done`, and the
  existing goal and plan updates). There are no copies.

### 8.3 Extending existing tables rather than adding parallel ones

- **Events and habits:** `day_plans.kind` (`plan`, `event`, `habit`), plus `end_time`, `location`, frequency
  fields, and an optional `goal_id`.
- **Projects:** `goals.kind` (`goal`, `project`).
- **Subtasks, status, priority, due date and milestones:** new nullable columns on `sub_plans`, plus a
  `task_dependencies` table.

All of these are additive: defaults keep today's behaviour, and each comes with its own migration part, a down
script, RLS tests and a check that existing screens are unchanged.

### 8.4 Performance
- **Lazy-loaded sections** (already in place). The database engine, charts and the calendar each load only when
  opened.
- **Virtualised tables and boards** for long databases; keyset pagination (`cursor`) instead of offset.
- **Indexes:**
  - per owner and database;
  - expression indexes for frequently filtered properties;
  - GIN on `props` and on search.
- **Charts** use a light library chosen in the analytics stage. It must be small and loaded only on demand.
- **Limits per user,** stated in the interface: pages and records, databases, properties per database, file
  storage. They are enforced by triggers, as the 5,000-page limit is today.

### 8.5 Maintainability
- One migration "part" per stage, each with a down script, RLS tests and storage tests where files are involved.
  Every database test runs and rolls back on the live project, as in increment 1.
- Vitest for pure logic (filters, formulas, frequencies, the block format), and browser checks of every screen in
  both themes at phone and laptop sizes.
- Each stage documented in its own plan (`docs/<stage>.md`) before building, like `pages-phase-1.md`.

---

## 9. Phased roadmap

Each stage is a sequence of small increments. Every increment is tested, committed, deployed, checked live and
reviewed before the next.

| Stage | Name | Contents | Depends on |
|---|---|---|---|
| **1** | **Pages** (approved, in progress) | `docs/pages-phase-1.md`: pages, nested pages, favourites, trash, history, search, templates, links and backlinks, live goal, task and plan blocks, images, ⌘K | Increments 0 and 1 done |
| **2** | **Editor completion** | Toggle, code, columns, table of contents, file attachments, bookmarks, an allowlist of embeds, "Send to" (goal, planner) from blocks | 1 |
| **3** | **Daylo shell and design system** | The rail, the Day panel, quick capture, the UI kit, `docs/design-system.md`, new empty states, the new home "Today". Existing screens move into the shell unchanged | 1 |
| **4** | **Databases core** | `databases`, records as pages, properties (non-relational types), table, board and list views, filters, sort, group, record templates, `database_view` block | 1, 3 |
| **5** | **Tasks and projects** | Step status, priority, due date, subtasks, milestones, dependencies, projects (`goals.kind`), the built-in Tasks and Goals adapters, project dashboard template | 4 |
| **6** | **Calendar and habits** | Time sources, the unified calendar (month, week, day) with filters, events (`day_plans.kind`), habits view and statistics, new frequencies, habit and deadline reminders, notification preferences | 3; 4 for database dates |
| **7** | **Relations and advanced views** | Relations, rollups, formulas, calendar, gallery, timeline and chart views, advanced filters, bulk edit, linked views | 4 |
| **8** | **System templates** | Template bundles and the gallery: knowledge library, money, content studio, client manager, study and revision, small business, community | 4, 6, 7 |
| **9** | **Dashboard and insights** | The customisable dashboard grid, widgets, charts, plain-language insights | 6, 7 |
| **10** | **Automation** | Buttons, then triggers and scheduled automations on the worker, then outgoing webhooks | 4, 7 |
| **11** | **Integrations** | ICS import, Google Calendar sync, publishing a page as a public link, data export of the whole workspace | 6 |

**Suggested order:** 1 → 3 → 2 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11.

Stage 3 (the shell) comes early on purpose. Every later module is then designed into the final navigation once,
instead of being added to the current sidebar and moved later. It can also run alongside stage 2.

---

## 10. Dependencies between features

```
Block editor ──▶ Pages ──▶ Records (databases) ──▶ Relations · rollups · formulas ──▶ System templates
     │             │              │                          │                            │
     │             ▼              ▼                          ▼                            ▼
     │       Links/backlinks   Views (table → board → calendar/timeline/chart) ──▶ Dashboard widgets
     ▼                                                        │
"Send to" ◀── Goals/steps/plans (existing) ──▶ Adapters ──────┘
                     │
                     ▼
     Time sources ──▶ Unified calendar ──▶ Reminders (notify worker) ──▶ Scheduled automations
                     │
                     ▼
     Habits (= repeating plans + marks) ──▶ Habit stats ──▶ Insights
```

**Hard dependencies:**
- Records need Pages.
- Every view needs the database core.
- Calendar and timeline views need date properties and time sources.
- Rollups need relations.
- Finance, content and knowledge templates need the database core and relations.
- Automations need the filter language (for conditions) and the worker.
- The dashboard needs views and time sources.

---

## 11. Database templates versus built-in modules

| Area | Approach | Why |
|---|---|---|
| Goals, steps, day plans | **Built-in** (exist) | Rewards, partners, reminders and review flows depend on them. Shown in databases through adapters |
| Habits | **Built-in, extending day plans** | Needs check-ins, streaks, reminders and points, which day plans already have |
| Events | **Built-in, extending day plans** | Needs repeats, reminders and the calendar |
| Journal | **Built-in** (exists) | Guided reviews and privacy rules |
| Partners | **Built-in** (exists) | Sharing rules and messaging |
| Projects | **Built-in, extending goals**, plus a dashboard template | Keeps progress, badges and partner visibility |
| Knowledge hub / library | **Template** | Properties, tags and views |
| Finance (transactions, budgets, savings) | **Template**, with chart views and rollups | Records with properties. Savings goals can link to goals |
| Content planner | **Template** | Status board, calendar and properties |
| Client manager / CRM | **Template** | Relations between clients, projects and invoices |
| Study planner, reading list, course tracker | **Template** | Can include buttons that create plans |
| Meeting notes, recipes, trip planner | **Template** | |

---

## 12. Technical and security considerations

**Data ownership and RLS:**
- Every new table has `user_id`, RLS enabled, policies for own rows only, column grants, and no `anon` access.
- Values the database should set (ids, versions, computed fields) are never granted for writing.
- Every `security definer` function sets `search_path = ''` and checks `auth.uid()`.
- Each migration part ships with rolled-back two-user test scripts, as Phase 1 does.

**Typed references:**
- Every link, relation and adapter write is validated for existence and ownership in the database, not only in
  the browser.

**Partners and sharing:**
- Nothing new is shared by default. Sharing a page or database with a partner will need explicit share rows and
  its own policies and tests, following the existing `goal_shares` pattern.
- Private flags (`is_private`) are respected everywhere a partner can look.

**Content safety:**
- Inline markup is drawn by a renderer that never uses `innerHTML` with user content.
- Links are limited to `http`, `https` and `mailto`; no `javascript:`.
- Embeds are allowlisted and shown in sandboxed iframes.
- Bookmark previews are fetched by a server function, with time and size limits and no private network
  addresses, to prevent server-side request forgery.
- Formulas run in an evaluator, never `eval` or `new Function`.

**Files:**
- Private buckets with owner-folder paths, size and type limits, and signed URLs.
- File attachments get their own bucket rules and tests.
- Storage use is shown to the person.

**Secrets:**
- External tokens (Google Calendar, webhooks, platform APIs) are stored only server-side and used by edge
  functions.
- The service-role key never reaches the client.

**Automations:**
- Run as the owner, limited per user and per minute, with a maximum chain depth to stop loops.
- Every run is logged in a table the owner can see.

**Finance:**
- Amounts entered by hand only. No bank or mobile money credentials, and no account numbers.

**Privacy and compliance:**
- Export everything (Markdown and CSV), and delete the account with everything in it.
- Respect Ghana's Data Protection Act, 2012 (Act 843) and GDPR-style expectations: minimal data, clear purpose,
  no selling.

**Reliability:**
- The cron cleanup jobs from Phase 1 have a per-user fallback, and the same pattern applies to later jobs.
- Database checks run on the live project only inside transactions that roll back.

**Performance budgets:**
- First load on a mid-range phone over 3G stays near today's.
- New modules add nothing to the first bundle; each loads only when opened.

---

## 13. Relationship to the Phase 1 plan

I checked the approved Phase 1 plan against this vision. **I found no conflict that requires changing it now.**
Three points are recorded here for the stages that will need them:

1. **The 5,000-page limit** (`pages_guard`). If database records are stored as pages (stage 4), a year of finance
   transactions could approach this limit. Stage 4's migration should count records separately, with their own
   limit, or raise the limit. Phase 1 is unaffected.
2. **Link target types** (`page_refs.ref_type`: page, goal, task, plan, day). Records are pages, so they are
   already covered. Later stages add types (for example `database`, `event`, `habit`) by changing the check
   constraint in their own migration.
3. **Navigation.** Phase 1 adds Pages to the current sidebar and bottom bar (D1). Stage 3 later moves everything
   into the new shell. That is a deliberate later change, not a conflict.

---

## 14. Open decisions

| # | Question | Recommendation |
|---|---|---|
| V1 | Name of the Pages hub once databases arrive: "Pages", "Spaces" or "Library" | **Spaces**, keeping "Pages" until stage 3 |
| V2 | Build the shell (stage 3) before or after databases (stage 4) | **Before**, so new modules are designed into it once |
| V3 | Habits as day plans with `kind = 'habit'`, or a separate table | **Day plans**: streaks, points, reminders and the calendar come for free, with no duplication |
| V4 | Records as rows in `pages`, or a separate records table | **`pages`**: records get the editor, history, trash, links and search for free |
| V5 | Chart library for stage 7 and later | Decide in stage 7, by size and accessibility |
| V6 | The proposed Phase 1 swap: Pages core (increment 3) before the editor upgrade (increment 2) | **Not approved (2026-12-25).** The original order stands. The Pages screens already built (3a) are kept live by decision; increment 2 was built next, then the rest of 3 |
