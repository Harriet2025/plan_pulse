# Daylo Pages: Phase 1 architecture proposal

Status: **approved, with the final amendments below. Ready for implementation, starting with increment 0.**
No Phase 1 code has been written.

Pages makes Daylo a personal workspace: nested pages that link to each other and to your goals, tasks and days. It
is part of the existing app. It uses the same React app, the same Supabase project, sign-in, storage and security
rules, and the same editor as goal pages.

---

## 1. What exists today (relevant to Pages)

| Table / piece | What it holds | How Pages relates to it |
|---|---|---|
| `goals` | A goal: title, category, priority, timeframe, due date, status, `is_private` | Pages **link** to goals. No goal data is copied |
| `sub_plans` | A goal's steps ("tasks"): text, done, estimate | Pages can show and tick them live, by id |
| `day_plans` (+ `day_plan_marks`) | A day's own plans: date, time, repeats, done or skipped per day | Pages can show a day's plans live, by date |
| `categories` | Built-in and your own areas of life | A page can show a category's goals (later) |
| `journal_entries` | Diary notes, period reviews, goal reflections | **Stays the journal.** Pages do not copy it. A page can link to a day, and the journal stays the place for daily writing |
| `goal_pages` | One private page per goal: `why` + `blocks` (jsonb) | Its block format is what Pages uses. See decision D3 |
| `team_goal_pages`, `team_goal_comments` | A shared goal's page that both partners edit | Unchanged. Phase 1 pages are private |
| Storage buckets (`avatars`, `chat-media`) | Private files, opened through signed links, with an owner-folder policy | `page-media` follows the same pattern |
| Security pattern | RLS on every table, column-level grants, `security definer` functions with `search_path = ''` that check `auth.uid()` | Every Pages table and function follows it |
| Scheduled jobs | `pg_cron` + `pg_net` (`jobs.sql`) | Used to empty the trash and trim history |

The client side:
- `App.jsx` registers sections (`planner`, `journal`, and so on) that load on demand. The section on show is
  AppContext's `view` state, not a URL.
- A goal page opens through `openGoalPage()`, which pushes a history entry so the Back button closes it.
- All server calls live in `src/api/index.js`, using one Supabase client (`src/lib/supabase.js`).
- `BlockEditor.jsx` edits a list of blocks `[{ id, type, text, done? }]` with a `/` menu and Markdown shortcuts.
  Each block is a plain text box, so there is no inline formatting yet.

---

## 2. Database changes (new migration `supabase/pages.sql`, part 11)

Three new tables, one new bucket, a handful of functions. No existing table is altered.

### 2.1 `public.pages`

| Column | Type | Notes |
|---|---|---|
| `id` | bigint identity PK | |
| `user_id` | uuid, not null, default `auth.uid()`, FK `auth.users` on delete cascade | The owner |
| `parent_id` | bigint, FK `pages(id)` on delete cascade | Null means top level |
| `position` | double precision | Order among siblings (fractional ordering: a move writes one number) |
| `title` | text, ≤ 255 | |
| `icon` | text, ≤ 16 | An emoji |
| `cover` | text | A preset name, or a path in `page-media` |
| `blocks` | jsonb array, ≤ 500 KB | The content (section 4) |
| `mode` | text, `blocks` or `document` | How the page opens |
| `is_favourite` | boolean | |
| `favourite_pos` | double precision | Order among favourites |
| `is_template` | boolean | Your own templates |
| `search` | tsvector, GIN index, kept by trigger | Title plus the plain text of the blocks |
| `deleted_at` | timestamptz | In the trash since. Null means live |
| `deleted_with` | bigint | The page whose deletion took this one along, so a branch is restored together |
| `version` | integer | +1 on every save. Stops two devices silently overwriting each other |
| `created_at`, `updated_at` | timestamptz | `updated_at` is set by the existing `private.touch_updated_at()` |

**Indexes:**
- `(user_id, parent_id, position)` where `deleted_at is null`: the tree.
- `(user_id) where is_favourite`: favourites.
- `(user_id, deleted_at)` where `deleted_at is not null`: the trash.
- The GIN index on `search`.

**Integrity:**
- The parent must be your own, live page.
- No loops: a trigger walks up the ancestors.
- At most 12 levels deep.
- At most 5,000 pages per person.
- The content size cap above.

### 2.2 `public.page_refs`: links and backlinks, kept by the database

| Column | Notes |
|---|---|
| `page_id` | FK `pages` on delete cascade: the page containing the link |
| `ref_type` | `page`, `goal`, `task` (a `sub_plans` row), `plan` (a `day_plans` row) or `day` |
| `ref_id` | The target's id, or the date for `day` |
| `user_id` | The owner, for RLS |
| PK `(page_id, ref_type, ref_id)` | Index `(user_id, ref_type, ref_id)` makes backlinks one lookup |

A trigger on `pages` rebuilds a page's rows on every save. It reads the mentions inside the text
(`[[page:12]]`, `[[goal:4]]`, `[[day:2026-11-11]]`) and the ids in live blocks (section 5).

`ref_id` has no foreign key, because it points at different tables. This is a deliberate trade-off: one table
instead of five link tables. Because there is no foreign key, ownership and existence are checked explicitly, both
when links are written and when they are read (2.2.1).

#### 2.2.1 Validating link targets (ownership and existence)

**On write.** The trigger that rebuilds a page's `page_refs` stores a link only if its target exists and belongs to
the page's owner:

| `ref_type` | Stored only if |
|---|---|
| `page` | A row in `pages` with that id and the same `user_id` (live or in the trash) |
| `goal` | A row in `goals` with that id and the same `user_id` |
| `task` | A row in `sub_plans` whose goal has the same `user_id` |
| `plan` | A row in `day_plans` with that id and the same `user_id` |
| `day` | A valid calendar date between 1970 and 2100 |

- A mention that fails these checks stays in the page text, so nothing you typed is lost. It gets no `page_refs`
  row and is shown as "Unavailable".
- The trigger runs as `security definer`, but it compares against the page's own `user_id`, never against an id
  sent by the client. A link to someone else's goal therefore can't be stored, and it can't be used to learn
  whether that goal exists, because the result is "Unavailable" either way.
- Live blocks (`goal`, `tasks`, `plans`) go through the same checks.

**On read.** A target can be deleted after the link was written, and no trigger is added to the existing tables
(they stay unaltered). So reads check again:
- `page_backlinks(id)` first confirms that page `id` belongs to `auth.uid()`, and otherwise returns nothing. It then
  returns only live pages owned by `auth.uid()`. It can never reveal another person's page, title or link.
- `resolve_refs(page_id)` returns each link of a page you own with a status: `ok` (with title or label), `trashed`
  (pages only, offers Restore), or `missing`. The status is computed at read time from the real tables, so a
  deleted goal shows as "This goal was deleted" straight away.
- Rows whose target is missing are removed on the next save of that page, and by the nightly job.

### 2.3 `public.page_versions`: history

| Column | Notes |
|---|---|
| `id` | bigint identity PK |
| `page_id` | FK `pages` on delete cascade |
| `user_id` | The owner, for RLS |
| `title`, `blocks` | A snapshot |
| `saved_at` | When |
| `reason` | `autosave`, `before-restore`, `before-trash`, `before-template` or `before-overwrite` (6.1) |

**How snapshots are taken:**
- A `before update` trigger stores the old content when the last snapshot is more than 10 minutes old. Typing
  doesn't create hundreds of versions; you get one per working session.
- A snapshot is always taken before a version is restored and before the page goes to the trash.

**What is kept (11.3):**
- At most **30 versions per page**. Saving a 31st removes the oldest, in the same transaction.
- Each version **expires 30 days** after it was saved. The nightly job removes expired versions.
- Whichever limit is reached first applies.

**Size trade-off:** a 50 KB page with its maximum 30 versions is about 1.5 MB. The 500 KB cap and these limits keep
Supabase's free 500 MB database safe for personal use.

### 2.4 Storage: bucket `page-media`

Private, images only, 5 MB per file. Paths are `<user id>/<page id>/<file>`, and the policy requires the first folder
to equal `auth.uid()` (the same rule as `avatars`). Files open through short-lived signed links.

### 2.5 Functions (`security definer`, `search_path = ''`, `auth.uid()` checked, no `anon` access)

| Function | What it does |
|---|---|
| `move_page(id, new_parent, position)` | Moves a page. Refuses loops, other people's pages and pages in the trash |
| `trash_page(id)` | Sets `deleted_at` on the page and its live descendants, and `deleted_with` = this page's id. Takes a version snapshot first. Clears favourite, remembering it for restore |
| `restore_page(id)` | Restores the page and the pages deleted **with** it (same `deleted_with`). Sub-pages deleted separately earlier stay in the trash. If the parent is still in the trash or gone, see 11.2 |
| `purge_page(id)` | Permanent delete, only for pages already in the trash, together with their whole branch |
| `duplicate_page(id, with_children)` | Copies a page, or a branch |
| `page_from_template(template_id, parent)` | A new page from your template. Built-in templates are created client-side |
| `restore_page_version(version_id)` | Snapshots the current content, then brings back the old title and blocks (see 11.3) |
| `search_pages(q, limit)` | Ranked results with a snippet (`ts_rank`, `ts_headline`) |
| `page_backlinks(id)` | Live pages that link here, with title and icon |
| `resolve_refs(page_id)` | A page's links with status `ok`, `trashed` or `missing` (2.2.1) |
| `purge_expired_pages()` | The cleanup: purges branches in the trash for more than 30 days (measured from the top page's `deleted_at`), deletes versions older than 30 days, and drops `page_refs` rows whose target is missing. Not callable by users |
| Nightly `pg_cron` job | Runs `purge_expired_pages()` once a night. See 2.8 for checking that `pg_cron` works in our project, and the fallback |

### 2.6 Why this structure (trade-offs)

| Choice | Instead of | Why |
|---|---|---|
| **One row per page, blocks as a jsonb array** | One row per block | Matches `goal_pages`, so the editor and its save logic are reused. A save is one atomic write. Loading a page is one read. The cost: a save sends the whole page (capped at 500 KB), and two people can't edit one page at the same moment. That's fine for private pages. If shared live editing comes later, it would need a different model (per-block rows or a CRDT); this is noted for the future, not needed now |
| **`parent_id` (adjacency list)** | Materialised paths or `ltree` | Moving a page is one update, with no rewriting of every descendant. A personal tree (up to 5,000 pages) is loaded once as a light list (id, parent, title, icon, position) and built in the browser. Breadcrumbs and subtrees use a recursive query when needed |
| **Fractional `position`** | Integer order renumbered on every move | A move or reorder writes one row. The numbers are occasionally re-spaced |
| **Favourite and template as columns** | Separate tables | A page has one owner, so a flag is enough. If pages are ever shared, favourites would move to a per-user table; that is a small, contained change |
| **Soft delete (`deleted_at`)** | Delete straight away | Gives the trash and recovery. Partial indexes keep normal queries as fast as if trashed pages didn't exist |
| **One `page_refs` table** | A link table per target type | One trigger, one backlinks query, any target type. The cost: no foreign key on `ref_id` (see 2.2) |
| **Trigger-built search vector** | Searching the jsonb at query time | Search stays fast as pages grow, with GIN-indexed full-text search |

### 2.7 Reversibility

`supabase/pages.sql` only adds objects. A matching `supabase/pages_down.sql` drops them (the job, the functions,
the three tables and the bucket's policies) and leaves every existing table untouched. Until the migration has
run, the app shows "Pages isn't set up yet", the same safeguard goal pages use.

### 2.8 Checking `pg_cron` in our Supabase project

What the repository shows: `supabase/jobs.sql` already runs `create extension if not exists pg_cron` and
`pg_net`, and schedules the `auragoal-worker` job every minute. What is not yet verified is whether that job is
installed and running in the live project. I can't query the live database from here, because Claude Code's
Supabase connection needs to be signed in again (`/mcp`).

**Step 1 of increment 1, before the migration:** run this read-only query in the Supabase SQL editor and share
the result.

```sql
select extname, extversion from pg_extension where extname in ('pg_cron', 'pg_net');
select jobid, jobname, schedule, active from cron.job;
select jobid, status, start_time, return_message
  from cron.job_run_details order by start_time desc limit 5;
```

- **Good result:** both extensions are listed, `auragoal-worker` is active, and recent runs say `succeeded`.
  `pages.sql` then schedules `daylo-pages-cleanup` (`15 3 * * *`, 03:15 UTC) to call `purge_expired_pages()`.
  After the migration, it is run once by hand (`select private.purge_expired_pages();`) and the
  `cron.job_run_details` row is checked the next morning.
- **If `pg_cron` is missing or failing:** the migration still installs without it, because the job is only scheduled
  `if exists (select 1 from pg_extension where extname = 'pg_cron')`. Cleanup then falls back to a per-user
  function, `purge_my_expired_pages()`, which the app calls when you open the Trash or History. That way nothing
  expired is ever shown, even without the job.
- `pages_down.sql` unschedules `daylo-pages-cleanup` and leaves `auragoal-worker` untouched.

---

## 3. Security (RLS and the rest)

**`pages`:**
- `select`, `update` and `delete` require `user_id = (select auth.uid())`.
- `insert` and `update` also check, in `with check`, that `parent_id` (if set) is your own live page.
- Column grants: you may write `title`, `icon`, `cover`, `blocks`, `mode`, `parent_id`, `position`,
  `is_favourite`, `favourite_pos` and `is_template`. Never `user_id`, `version`, `search`, `deleted_at` or
  `deleted_with`, which are set by triggers and functions.

**`page_refs` and `page_versions`:** `select` your own rows only. No insert, update or delete grants at all; only
the triggers and functions write them.

**Goal links:** a mention of someone else's goal is stored but resolves to nothing. The client and the backlinks
function only return targets that `auth.uid()` owns, through existing policies.

**Partners:** never see Pages in Phase 1. Nothing here touches `goal_shares` or the partner functions.

**Rendering:**
- Inline formatting is drawn by our own renderer. User text is never inserted as HTML.
- Link targets must be `http:`, `https:` or `mailto:`. Image sources must be `page-media` signed links.

**Abuse limits:** the page count, size, depth and file size caps protect the free tier.

**Testing RLS (`supabase/tests/pages_rls.sql`):** a SQL test script runs inside a transaction that is always
rolled back. It acts as two users, A and B, and checks that each one is refused the other's pages, links, versions
and functions. It also checks that a link to B's goal or page, saved in A's page, is not stored, and that
`page_backlinks` never returns B's pages.

**Storage permission tests (separate, `supabase/tests/pages_storage.sql` plus a browser checklist):**
- **In SQL** (rolled back), acting as A, B and an anonymous visitor against `storage.objects` in `page-media`:
  - A can upload, read and delete under `A/…`;
  - A can't upload, read, list, rename into or delete anything under `B/…`;
  - an anonymous visitor can do none of these;
  - the bucket is private (`public = false`), with a 5 MB limit and image types only.
- **In the browser,** on the test account, because the size and file-type limits and signed links are enforced
  by the Storage API rather than SQL:
  - a 6 MB image is refused;
  - a `.html` or `.svg` file is refused;
  - a signed link stops working after it expires;
  - B's path requested with A's session is refused.

---

## 4. Page content: one document representation for both ways of editing

There is **one** representation: the block list that goal pages already use. Block editing and rich-text editing
are two views of it, not two systems.

> **Scope of Phase 1:** inline rich formatting (bold, italic, underline, strike, code, links and mentions) and a
> document-style view. This is **not** a complete WYSIWYG editor. While you type in a block, you see its light
> markup (for example `**Friday**`), and the formatting appears as soon as you leave the block. A full
> what-you-see-is-what-you-get editor would be a later, separate decision (see D2).

```json
[
  { "id": "a1", "type": "h1", "text": "Catering launch" },
  { "id": "a2", "type": "p", "text": "Menu ready by **Friday**, see [[page:31]] and [[goal:2]]." },
  { "id": "a3", "type": "todo", "text": "Book the tasting", "done": false, "indent": 1 },
  { "id": "a4", "type": "goal", "goal_id": 2 },
  { "id": "a5", "type": "image", "path": "uid/7/menu.webp", "caption": "" }
]
```

- **Inline formatting** lives inside `text` as a small, strict markup: `**bold**`, `*italic*`, `__underline__`,
  `~~strike~~`, `` `code` ``, `[label](https://…)`, and mentions `[[page:id]]`, `[[goal:id]]`, `[[day:date]]`.
  - It is readable in exports.
  - It is easy to search: the trigger strips it to plain text.
  - It is drawn safely (section 3).
- **Block mode** (today's editor): handles, the `/` menu, drag to reorder.
- **Document mode:** the same blocks shown as one continuous sheet, with no handles and a formatting toolbar.
  Enter and Backspace move between blocks like paragraphs in a word processor. Switching modes changes nothing in
  the data.
- **Ordering** is the array order. **Nesting** inside a page (lists, toggles) is an `indent` of 0–3 on a block. Only
  sub-pages are separate rows.
- **Block types:**
  - Existing: `p`, `h` (shown as the medium heading), `todo`, `bullet`, `quote`, `callout`, `divider`, `log`.
  - New: `h1`, `h3`, `numbered`, `toggle`, `code`, `image`, `bookmark`, `page` (a sub-page link), and the live
    blocks `goal`, `tasks` and `plans` (section 5).
- **Backward compatibility:** goal pages already store this format, and every old block type stays valid. A unit
  test loads the old format.

**How typing works:**
- The block you are typing in stays a plain text box. Its markup is visible but tidy, and the toolbar and
  Ctrl+B, Ctrl+I, Ctrl+U and Ctrl+K add it for you. This keeps today's reliable typing, cursor and phone keyboard.
- Every other block shows its formatting.
- The alternative is a rich-text library (TipTap/ProseMirror). It gives true formatted typing, but it means
  rewriting the editor, adding a large dependency and converting data. See decision D2.

---

## 5. Integration with goals, tasks and plans (no duplicated data)

Pages store **ids**, never copies. The live record is always read from its own table.

| Need | How |
|---|---|
| A goal's planning page | Any page can mention a goal, or hold a live `goal` block. The goal gets a "Pages" list (from `page_refs`) with "New page for this goal" |
| Open the goal from its page | Goal mentions and goal blocks open the existing goal page (`openGoalPage`) |
| A project page listing its tasks | A live `tasks` block for one goal shows that goal's `sub_plans` with their ticks. Ticking calls the existing `setTaskDone`, so streaks, points and the partner scoreboard update as they do today |
| A page showing planner records | A live `plans` block shows the `day_plans` for a date or a week, using the planner's own repeat rules. Ticking calls the existing `markDayPlan` |
| Days | `[[day:2026-11-11]]` mentions. The planner's Day view gets "Pages about this day". Daily writing stays in the journal, so there is no second diary |
| Deleted targets | A live block shows "This goal was deleted" and offers to remove the block |
| Privacy | Live blocks read through the existing policies, so they show only your own records |

---

## 6. Components

```
src/components/pages/
  PagesWorkspace.jsx      the section: PagesSidebar + the open page (phone: sidebar list, then the page)
  PagesSidebar.jsx        search box, Favourites, PageTree, Templates, Trash
  PageTree.jsx            the tree (lazy expand, drag to move or nest, keyboard arrows)
  PageTreeItem.jsx        one row: icon, title, expand, ••• menu (rename, duplicate, favourite, move, delete)
  PageEditor.jsx          PageBreadcrumbs + header (icon, cover, title, mode switch, save status) + the editor
  PageBreadcrumbs.jsx
  PageRelations.jsx       linked goals and days, as chips
  PageBacklinks.jsx       "Linked from"
  PageHistory.jsx         versions panel: preview, restore
  PageSearch.jsx          Ctrl+K quick finder (pages and goals), opens anywhere in the app
  PageTemplates.jsx       built-in and your own templates
  PageTrash.jsx           restore, or delete for good
  blocks/LiveGoal.jsx, blocks/LiveTasks.jsx, blocks/LivePlans.jsx
src/components/editor/
  InlineText.jsx          draws inline markup safely (marks, links, mention chips)
  FormatToolbar.jsx       selection toolbar (block mode) and top toolbar (document mode)
  MentionPicker.jsx       the [[ and @ picker
src/components/BlockEditor.jsx   the existing editor, extended. Goal pages keep their current props; new abilities are opt-in
src/lib/inline.js         parse, render and toggle inline markup; extract mentions
src/lib/pages.js          build the tree, fractional positions, built-in templates, Markdown import and export
src/lib/usePages.js       the Pages section's data: tree list, open page, autosave with version check
```

**How they connect:**

- **The API layer:** new functions in `src/api/index.js` (`listPages`, `getPage`, `createPage`, `savePage`,
  `movePage`, `trashPage`, `restorePage`, `purgePage`, `searchPages`, `getBacklinks`, `listVersions`,
  `restoreVersion`, `uploadPageImage`). They use the existing Supabase client and error handling. The screenshot
  and test pipeline's `mock-api.js` gets matching fakes.
- **AppContext gains only:**
  - `openPage(id)` and `pageId`, using the same history pattern as `openGoalPage`, so Back works.
  - `openSearch()`.
  - Page data stays in `usePages` inside the section, so the main store and the dashboard don't load it.
- **Saving:** autosave 0.9 s after you stop typing, with "Saving…" then "Saved". The details are in 6.1.

### 6.1 Local drafts, user isolation, logout and conflicts

**Local draft storage:**
- While a change hasn't been confirmed by the server, it is kept in the browser's `localStorage` under
  `auragoal.pageDraft.<user id>.<page id>`, using the app's existing key prefix.
- The draft holds `{ baseVersion, title, blocks, mode, editedAt }`.
- It is written at most once a second, and deleted as soon as the server confirms the save.
- Size: a draft over 500 KB isn't stored locally. The page shows "Not saved yet. Keep this tab open" until the
  server save succeeds.
- If `localStorage` is unavailable (private mode or full), editing still works and saving still happens. Only the
  offline safety net is missing, and the page says so.
- Drafts older than 30 days are removed when the app starts.

**User isolation:**
- Every draft key contains the user id.
- The app reads only keys for the user who is signed in.
- On sign-in, drafts belonging to any other user id on this device are deleted unread.
- Drafts never leave the device and are never sent to another account.

**Logout cleanup:**
- Before signing out, the app tries to save any pending drafts.
- If some can't be saved (for example offline), it asks: "2 pages have changes that aren't saved. Sign out and
  discard them?" Choosing Cancel keeps you signed in.
- Signing out then removes every `auragoal.pageDraft.<that user>.*` key, and clears Pages data held in memory.
- This is added to the existing `signOut` in AppContext, as an extra step before `api.logout()`. Nothing else in
  sign-out changes.

**Conflict handling** (the same page edited on two devices):
- Every save sends the version it started from. The update only applies `where id = … and version = baseVersion`,
  and the database increases `version`.
- If no row is updated, the page was changed elsewhere. The editor stops autosaving that page and shows the
  choice:
  1. **Keep mine:** saves your copy over the newer one. The newer one is kept as a version (`before-overwrite`),
     so it can be restored.
  2. **Use the newer copy:** loads the server copy, and your draft is discarded.
  3. **Keep both:** your copy is saved as a new page next to this one, named "(my copy)".
- Nothing is overwritten silently, and choosing 1 or 3 loses nothing.
- **On opening a page that has a leftover draft:** if `baseVersion` equals the server version, the draft is
  applied and saved; it was simply never sent. If the server has moved on, the same three-way choice appears.

---

## 7. Routing and navigation

- **New section** `pages` in `App.jsx`, loaded on demand like the others.
- **Deep links:** opening a page sets `#page=<id>` in the address, so Back and Forward work, a page can be
  bookmarked, and reloading reopens it. This uses the same history approach the goal page uses; no router
  library is added.
- **Sidebar:** a "Pages" item below Journal.
- **Phone bottom bar:** see decision D1.
- **Ctrl+K / ⌘K** opens PageSearch from anywhere in the signed-in app.
- **Existing screens gain small links:**
  - The goal page: a "Pages" list.
  - The planner's Day view: "Pages about this day".
  - The dashboard: a "Recent pages" card, only if you have pages.

---

## 8. Increments (each tested, committed, deployed and checked live)

| # | Increment | Done when |
|---|---|---|
| 0 | **Test tooling:** add Vitest (development only). Tests for the existing `BlockEditor` block format: `newBlock()`, every current block type, the Markdown shortcuts, and how today's saved goal-page data loads. No change to `BlockEditor` itself | `npm test` passes. The build and the app are unchanged |
| 1 | **Database:** the `pg_cron` check (2.8), then `pages.sql`, `pages_down.sql`, the RLS test script and the storage test script. You run them in Supabase | RLS, link-validation and storage tests pass for two users. `pages_down.sql` is tested on a copy. The app is unchanged |
| 2 | **Editor upgrade:** inline markup and renderer, toolbar, document mode, new static block types, indent, drag and drop, Markdown paste and export | Unit tests pass. Goal pages behave exactly as before (checked by hand and by test) |
| 3 | **Pages core:** workspace, sidebar, tree, create, rename, nest, move, icons, covers, favourites, autosave, local drafts, logout cleanup and conflict handling (6.1), deep links, the mobile bottom bar (11.1) | Create, edit, move and reload work in the browser, and against Supabase on your test account |
| 4 | **Links and relations:** mentions, sub-page blocks, backlinks, live goal, tasks and plans blocks, goal "Pages" list, the Day view link | Ticking a task in a page updates the goal, the streak and points as before |
| 5 | **Search, templates, trash, history, images** | Each restore path is tested |
| 6 | **Finish:** documentation, screenshots, a Pages section on the home page | The live site is checked |

---

## 9. Testing strategy

- **Unit tests (Vitest)** for the pure logic: inline markup (including refusing unsafe links), mention extraction,
  tree building and positions, Markdown import and export, and the old block format loading.
- **Database:** the rolled-back SQL test scripts, run in Supabase. They cover:
  - own versus other-user access;
  - link-target validation and backlinks;
  - loops, depth and limits;
  - trash and nested restore;
  - version retention and restore.
- **Storage:** the separate storage permission tests in section 3.
- **Drafts and conflicts:** unit tests for draft keys, user isolation and cleanup. A two-tab browser test for the
  conflict choice. A logout test that checks no draft keys remain.
- **Browser:** the sample-data build opens every app screen (dashboard, planner, partners, journal, goal page,
  Pages) at laptop and phone sizes, light and dark, and fails on any page error.
- **Against the real backend:** this needs a signed-in session. I can't type your password, so one of these:
  1. You create a separate test account and run a short checklist I write for each increment. This is
     recommended.
  2. You sign in on a browser I can drive, and I run the checklist there.
- **After every deploy:** Vercel's deployment status for the commit, then the live site checks.

---

## 10. Risks and decisions

**Risks:**
- **Editor regressions in goal pages.** Mitigated by keeping the data format, making new abilities opt-in, adding
  unit tests, and checking goal pages after increment 2.
- **Large pages.** The 500 KB cap. A warning appears as a page nears it.
- **Free-tier storage.** History trimming, caps and the image size limit.
- **Mobile typing quirks.** Mitigated by keeping native text boxes rather than a contenteditable rewrite.

**Decisions (agreed):**

- **D1. Phone bottom bar** (six places now: Home, Planner, Partners, Catch up, Journal, Settings).
  **Agreed:** Pages takes Catch up's place, with the conditions in 11.1.
- **D2. Rich text.**
  **Agreed:** inline rich formatting and a document-style view on the current editor (section 4). This is not a
  full WYSIWYG editor. The alternative, TipTap, is a rewrite and a large dependency, and can be reconsidered after
  Phase 1.
- **D3. The existing goal pages** (`goal_pages` table).
  **Agreed:** leave them working as they are in Phase 1. Pages link to goals through `page_refs`, so no
  content is stored twice. After Phase 1 is stable, a separate, reversible step can turn each goal's page into a
  regular page, after which the old table is retired. Doing it now would change a working feature at the same
  time as building a new one.
- **D4. Trash.**
  **Agreed:** empty it automatically after 30 days, with the recovery conditions in 11.2.
- **D5. Version history depth.**
  **Agreed:** at most 30 versions per page, each expiring after 30 days, whichever comes first (11.3).
- **D6. Test tooling.**
  **Agreed:** add Vitest (development only, not shipped to users). The project has no automated tests today.

---

## 11. Conditions on the agreed decisions

> **Confirmed** on 2026-12-25, with the version-history amendment in 11.3.

### 11.1 Mobile navigation (D1)

- The phone bottom bar keeps six places: Home, Planner, Partners, **Pages**, Journal, Settings.
- Catch up is **moved, not removed**, and must stay reachable from the dashboard and the phone menu. Every current way in still works:
  - the dashboard card, which already shows how many tasks slipped;
  - the desktop sidebar, unchanged;
  - a new "Catch up" item at the top of the phone menu, with the same count badge.
- If there are slipped tasks, the Home icon in the bottom bar shows a small dot, so the reminder isn't lost.
- The Pages tab opens the page list first, then the page. Back returns to the list.
- The phone layout is checked at 360 and 390 px wide, light and dark, before increment 3 ships. No label is cut off,
  and every tap target is at least 44 px.

### 11.2 Nested-page recovery (D4)

- **Deleting a page takes its sub-pages with it.** The trash shows one entry ("Recipes, and 4 pages inside"), not
  five.
- **Restoring that entry brings the whole branch back** to its old place, in its old order, with favourites
  restored.
- **A sub-page deleted on its own earlier** keeps its own trash entry and its own 30-day clock. Restoring its parent
  doesn't bring it back unexpectedly.
- **Restoring a sub-page whose parent is still in the trash:** you choose between
  1. restoring the parent too, which is the default, or
  2. restoring just this page to the top level.
- **If the old parent was deleted for good,** the page is restored to the top level and you see a notice saying so.
- **The trash shows** "Deleted 3 days ago, removed in 27 days" for each entry. Entries with fewer than 3 days left
  are highlighted.
- **Delete for good** asks for confirmation and states how many pages inside will go with it.
- **Links to a page in the trash** show "In trash" with a Restore button. They are not shown as broken.
- **Backlinks and search ignore** pages in the trash. Their link rows are kept, so everything reconnects on restore.
- **Tests:** the SQL test script covers each case above, including a branch three levels deep and a mixed branch,
  where one sub-page was deleted earlier.

### 11.3 Version history (D5)

- **Kept:**
  - A maximum of **30 versions** per page.
  - Each version **expires after 30 days**.
  - Whichever limit is reached first applies.
  - There is no other ceiling.
- **When a snapshot is taken:**
  - at most one automatic snapshot every 10 minutes while you edit;
  - always before a version is restored;
  - always before the page is moved to the trash;
  - before a template is applied;
  - before "Keep mine" overwrites a newer copy (6.1).
- **Restoring never loses anything.** The current content is saved as a version first, so a restore can itself be
  undone.
- **What a version holds:** the page's title and content only. Restoring doesn't move the page, change its
  sub-pages, or bring back goals or tasks deleted elsewhere; links to those show as deleted.
- **Viewing an old version** is read-only, with Restore and "Copy as a new page" buttons.
- **A page in the trash keeps its history.** Its versions still expire after 30 days. Restoring the page brings back
  whatever history remains. Deleting it for good deletes its history.
- **Versions are private** to the owner, and written only by the database (section 3).
- **Tests:** snapshot frequency; the 31st version removing the oldest; a 31-day-old version expiring while fewer
  than 30 exist; the snapshots before restore and before trash; restoring; undoing a restore.

---

## Change log

- 2026-12-25: first proposal.
- 2026-12-25: revised. Added version history, live goal, task and plan blocks, full RLS detail, trade-offs,
  reversibility and test tooling. Removed daily-note pages to avoid duplicating the journal.
- 2026-12-25: D1–D6 marked agreed. Added section 11, conditions for mobile navigation, nested-page recovery and
  version history (awaiting confirmation). Trash now snapshots first. Version history has a 100-per-page
  ceiling.
- 2026-12-25: final amendments. Approved status.
  - Version history: at most 30 versions, each expiring after 30 days, whichever comes first. The 100-version
    ceiling is removed.
  - The editor scope is stated: inline formatting and a document view, not WYSIWYG.
  - Added link-target validation (2.2.1) and `resolve_refs`.
  - Added local drafts, user isolation, logout cleanup and conflicts (6.1).
  - Added separate storage permission tests.
  - Added the `pg_cron` check and fallback (2.8).
  - Increments 0 and 1 are detailed.

## Implementation log

### Increment 0: test tooling (2026-12-25)

- **Added:** Vitest 2, jsdom and Testing Library, as development dependencies only. `npm test` runs the tests
  once; `npm run test:watch` keeps re-running them while you work.
- **`vitest.config.js`:** test settings only. `vite.config.js` and the app's build are unchanged; the main
  bundle's file hash is the same as before.
- **`src/components/BlockEditor.test.jsx`:** 26 tests of the current block format. They cover:
  - the eight block types;
  - `newBlock()`;
  - loading saved notes of every type (including pinned blocks, ticked to-dos and progress logs) without
    rewriting them;
  - an empty page;
  - an unknown block type;
  - editing one block leaving the others exactly as saved;
  - read-only mode;
  - every Markdown shortcut, and the `/` menu;
  - Enter and Backspace;
  - the 300-block limit.
- **`BlockEditor.jsx` was not changed.**
- **Known:**
  - `npm audit` reports advisories for Vitest 2 and its helpers (`vite-node`, `@vitest/mocker`, `tinypool`). They
    affect the Vitest UI and dev servers, which we don't run. Fixing them needs Vitest 5, which needs a newer major
    version of Vite, so it is a separate, later upgrade.
  - The shipped app has no advisories (`npm audit --omit=dev`: 0).

### Increment 1: database (applied to Supabase and tested 2026-12-25)

**Results on the live project (PlanPulse):**

- **pg_cron is installed and working.** `auragoal-worker` had 1,440 successful runs and 0 failures in the 24 hours
  before. The nightly job `daylo-pages-cleanup` is now scheduled for 03:15 UTC.
- **`pages.sql` applied** in one transaction. Checked afterwards: 3 tables, 26 functions, the `page-media` bucket,
  4 storage policies and the cron job.
- **`tests/pages_rls.sql`:** "All Pages database checks passed".
- **`tests/pages_storage.sql`:** "All page-media storage checks passed".
- **Failures are reported.** A deliberate `raise exception` in the same setup came back as an error, so a passing
  run means every check ran.
- **Nothing left behind.** Afterwards there were 0 test users, 0 pages, 0 test goals and 0 files.
- **Supabase security advisor:** the only new items are the expected notice that signed-in users can call the page
  functions. That is the same pattern as the existing functions, and each one checks `auth.uid()`. Anon can't call
  any of them.
- **The app is unchanged.** Nothing in the app uses these tables yet.
- **`pages_down.sql`, tested on the live project inside a transaction that was rolled back.** The first run found
  two problems:
  - `private.my_page()` returns the `pages` row type, so it has to be dropped before the table. The order is now
    fixed.
  - Supabase blocks `delete from storage.buckets`, so deleting the bucket is now a dashboard step.
  
  After the fixes, it removes every part 11 table, function, policy and the cron job. `goal_pages` and
  `auragoal-worker` are left untouched.

**Files:**

| File | What it is |
|---|---|
| `supabase/pages.sql` | Part 11, after `google_sign_in.sql`, which is part 10. It runs as one transaction, so it either completes or creates nothing |
| `supabase/pages_down.sql` | Removes everything in part 11. Afterwards, delete the `page-media` bucket in the dashboard, because Supabase refuses to delete files or buckets with SQL |
| `supabase/tests/pages_rls.sql` | About 50 checks, rolled back at the end. They cover ownership, grants, loops, depth, versions and conflicts, link validation, backlinks, search, trash and nested recovery (including independent sub-pages), retention, and signed-out visitors |
| `supabase/tests/pages_storage.sql` | Bucket settings and file-access rules for A, B and signed-out visitors, rolled back at the end |

**Details settled while writing the SQL:**

- **No delete grant on `pages`.** Pages only leave through `trash_page()` and `purge_page()`.
- **Moving pages.** `move_page()` exists, and `parent_id` and `position` can also be updated directly. Both paths go
  through the same trigger checks.
- **New columns on `pages`:**
  - `was_favourite` remembers a favourite while the page is in the trash.
  - `orphaned` marks a trashed sub-page whose trashed parent was deleted for good. Restoring it reports
    `parent-gone`.
- **New functions:**
  - `overwrite_page()` handles "Keep mine" by snapshotting the newer copy first.
  - `pages_linking_to(type, id)` lists the pages that link to a goal, task, plan, day or page. `page_backlinks()`
    uses it.
- **Version retention:** the row-level policy hides versions older than 30 days immediately, so expired versions
  never show even before the cleanup removes them.
- **Search** uses the `simple` text configuration, which suits any language and matches the starts of words. Results
  mark matches with `<<` and `>>`, and the app draws them as plain text.
- **Known limitation, images of purged pages:** SQL can't delete files from Storage. The app will delete a page's
  image folder when you delete it for good. Files from pages purged automatically after 30 days stay in the bucket.
  A small server cleanup can be added later; until then they are private, and they count towards storage.

### Order: V6 not approved (2026-12-25)

**The original order stands:** 0, 1, 2 (editor upgrade), then 3 (Pages workspace).

The section below (3a) was built and deployed early, because "go ahead" was taken as approval of V6. It was not
approved. **Decision (2026-12-25): keep 3a live.** Increment 2 (the editor upgrade) followed on top of it, and the rest
of increment 3 (3b, 3c) comes next.

### Increment 3a: Pages section (2026-12-25)

**What you can do:**
- Open Pages from the sidebar (below Journal) or the phone bar.
- Create pages, and pages inside pages (up to 12 levels).
- Rename a page by typing its title; the list follows as you type.
- Add or remove an emoji icon.
- Write with the existing block editor. It autosaves 0.9 s after you stop, showing "Saving…" and then "Saved".
- Follow the breadcrumbs to the pages above.
- Move a page to the trash with a two-tap Delete. Its sub-pages go with it, and Undo is offered.
- Restore pages from the Trash, or delete them for good.
- Use `#page=<id>` links: they survive a reload, and Back and Forward work.

**Conflicts (6.1):**
- Every save carries the version it started from, so nothing is overwritten silently.
- A save that loses to another device shows three choices:
  - **Keep mine:** the newer copy is kept in the history first.
  - **Use the newer copy.**
  - **Keep both:** yours is saved as "… (my copy)".

**Phone (11.1):**
- The bottom bar is Home, Planner, Partners, Pages, Journal, Settings.
- The Pages tab shows the list, and a page replaces it.
- "← Pages" or tapping the tab again returns to the list.
- Home shows a dot while tasks have slipped.

**Deviation from 11.1:** the app has no separate phone menu to put Catch up in. On phones, Catch up stays reachable
from the dashboard's Catch up card, which appears whenever something has slipped (the only time Catch up has content),
and Home's dot points there. A top-bar button was tried and removed, because at 360 px it squeezed the section name
to "Pa…". The desktop sidebar keeps Catch up unchanged.

**Files:**
- **New:**
  - `src/components/pages/PagesView.jsx`: the list, tree, trash and empty state.
  - `src/components/pages/PageEditor.jsx`: header, icon, title, autosave and conflicts.
  - `src/lib/pages.js` and `src/lib/pages.test.js`: tree helpers, with 12 tests.
- **Changed:**
  - `src/api/index.js`: `listPages`, `getPage`, `createPage`, `savePage`, `overwritePage`, `trashPage`,
    `restorePage`, `purgePage`.
  - `src/context/AppContext.jsx`: `pageId`, `openPage`, `closePage`, `#page=` handling, cleared on sign-out.
  - `src/App.jsx`, `Sidebar.jsx`, `ui.jsx` (section icon), `TopBar.jsx` (title): the section itself.
  - `BottomNav.jsx`.
  - `EmojiPicker.jsx`: an optional `placement="below"`. The chat is unchanged.
  - `scripts/shots/mock-api.js`: an in-memory Pages backend for screenshots and browser checks.

**Tests:**
- `npm test`: 38 passed (26 editor-format tests and 12 tree tests).
- **Browser:** 58 checks passed against the sample-data build in headless Chrome. They cover:
  - every action above, and all three conflict choices;
  - Back and Forward, and `#page` links;
  - trash, Undo and delete for good;
  - 360 px light and 390 px dark: tabs at least 44 px, no labels cut, no sideways scrolling;
  - every other section still opening;
  - no page errors.
- **Live API:** the API recognises `pages` and its functions, and refuses signed-out visitors (`42501`).
- **Not yet checked:** a signed-in run against your real account. I can't sign in for you. A checklist is in
  the report.
- **Fixed along the way:** the screenshot sample data had no `devices` list, which made Settings fail there. The
  real app was not affected.

### Increment 2: Editor upgrade (2026-12-25)

Pages now uses the richer editor from section 4. Goal pages and shared goal pages are unchanged: the new abilities
only switch on with `rich`, and the 26 format tests from increment 0 still pass untouched.

**What you can do on a page:**
- **Inline formatting:** bold, italic, underline, strike, inline code and links. Text is stored as light markup in
  the same `text` field (`**b**`, `*i*`, `__u__`, `~~s~~`, `` `c` ``, `[label](url)`). A block shows its formatting
  until you click into it, then shows the markup for typing.
  - Select words for a small dark formatting bar, or use Ctrl/⌘ + B, I, U, E (code), Shift+X (strike), K (link).
  - Links accept only web and email addresses (`http`, `https`, `mailto`; a bare `example.com` becomes `https://`).
    They open in a new tab with `noopener noreferrer nofollow`. Nothing typed is ever turned into HTML.
- **New block types:** big heading, small heading, numbered list, toggle and code (13 types in all). New
  shortcuts: `# `, `## `, `### `, `1. `, `>> ` (toggle) and ` ``` ` (code).
- **Nesting:** Tab and Shift+Tab, up to 3 levels and never more than one deeper than the block above. Numbers restart
  under each level. A closed toggle folds away what is nested under it and says how many blocks are inside. On touch
  screens, Indent and Outdent are in the block menu.
- **Moving:** drag a block by its handle (what is nested under it moves too), or press Alt+Shift+↑/↓.
- **Code blocks:** keep line breaks and spacing; Tab adds two spaces; Enter on an empty last line or Ctrl+Enter
  leaves the block; a Copy button.
- **Paste:** several lines of Markdown become blocks. A web address pasted over selected words links them.
- **Blocks / Document:** two views of the same content, saved with the page (`pages.mode`). Document is one centred
  sheet with a formatting bar (Turn into, the marks, link, indent) and no handles.
- **Export:** saves the page as a `.md` file.

**Design (Daylo, not a copy of another tool):** a big heading carries a short accent bar; small headings are spaced
capitals in the accent colour; numbers are bold accent figures; bullets are small diamonds; toggles use a chevron in a
bordered square; code sits on a dark card with a label.

**Files:**
- **New:** `src/lib/inline.js` (parse, safe links, toggle marks, set links), `src/lib/markdown.js` (blocks ↔ Markdown),
  `src/components/editor/InlineText.jsx` (draws formatting as React elements, never HTML), with tests
  `src/lib/inline.test.js`, `src/lib/markdown.test.js` and `src/components/BlockEditor.rich.test.jsx`.
- **Changed:** `src/components/BlockEditor.jsx` (`rich`, `mode`, `RICH_TYPES`); `src/components/pages/PageEditor.jsx`
  (view switch, Export, the richer editor); `src/api/index.js` (`mode` in `getPage`, `savePage`, `createPage`);
  `scripts/shots/mock-api.js` (`mode`, and a sample page with every new block type).
- **No database change:** `pages.mode` already existed in part 11, with insert and update grants.

**Tests:**
- `npm test`: 83 passed (26 goal-page format, 20 rich editor, 37 library).
- **Browser:** 37 checks passed in headless Chrome against the sample-data build, using real keys and mouse clicks:
  formatting drawn and opened, Ctrl+B, the selection bar keeping focus, shortcuts, Enter and Tab in lists, the toggle,
  Markdown paste, dragging a toggle with its child, Document view (bar, saved mode, Turn into), Export, a goal page
  still offering its 8 types with no formatting layer, a 360 px dark phone with no sideways scrolling, and no errors.
- **Fixed along the way:** the new header buttons made the page header 613 px wide on a phone; the action row now
  wraps. Nested blocks were indented twice as far in Blocks view; nesting now uses padding.
- **Not yet checked:** a signed-in run on your real account.

**Left for later increments (as planned):** mentions and live goal/task blocks (4), images, bookmarks and sub-page
blocks (4–5), keyboard drag on phones beyond the menu, and syntax colouring in code blocks.

### Increment 3b: Local drafts, sign-out cleanup, leaving with unsaved changes (2026-12-25)

Section 6.1, built as written.

**What it does:**
- **Local drafts.** Until the server confirms a change, the page keeps a copy in this browser under
  `auragoal.pageDraft.<user id>.<page id>`: `{ baseVersion, title, icon, blocks, mode, editedAt }`. It is written at
  most once a second and removed as soon as the save is confirmed.
- **Offline.** A failed save says "Not saved yet. Kept on this device; it saves when you are back online." When the
  browser comes back online it saves by itself.
- **Reopening a page with a leftover draft.** If the draft started from the version the server still has, it is
  brought back and saved ("Brought back changes that had not been saved yet."). If the page changed elsewhere, the
  three-way choice appears (Keep mine, Use the newer copy, Keep both). Use the newer copy and Keep both discard the
  draft; Keep mine removes it once saved.
- **Too big or no storage.** A draft over 500 KB isn't kept; the page says to keep the tab open until it says Saved.
  If the browser can't store anything, editing and saving still work, and a failed save says to keep the tab open.
- **User isolation.** Only the signed-in user's keys are read. On sign-in, other users' drafts on this device are
  deleted unread, and so are this user's drafts older than 30 days.
- **Sign-out.** Open pages save first, then any remaining drafts are tried. If some still can't be saved, it asks
  "1 page has changes that aren't saved. Sign out and discard them?". Cancel keeps you signed in; OK removes every
  draft of that user. After sign-out, an editor closing in the same tab cannot write that user's draft back.
- **Leaving.** Closing or reloading the tab while a change is unconfirmed keeps the draft and lets the browser ask
  first.

**Files:**
- **New:** `src/lib/drafts.js` and `src/lib/drafts.test.js` (10 tests).
- **Changed:** `src/components/pages/PageEditor.jsx`; `src/context/AppContext.jsx` (an extra step at the start of
  `signOut`, and tidying drafts on sign-in; nothing else in sign-out changed); `scripts/shots/mock-api.js` (a switch
  that lets a check script make saves fail, as if offline).

**Tests:**
- `npm test`: 93 passed.
- **Browser (headless Chrome, sample-data build):** 17 draft checks passed: other users' drafts removed, no draft
  after a confirmed save, offline draft with the right key and version, saving itself when back online, a reload
  bringing an unsent change back and saving it, the three choices for a draft behind the server, an immediate choice
  staying settled, and sign-out asking, cancelling and then removing every draft. The Pages (3a) and editor (2)
  checks were run again and pass.
- **Fixed along the way:** choosing "Use the newer copy" or "Keep both" within a second of a conflict could bring
  the conflict back, because a scheduled draft write landed after the draft was discarded. Discarding now cancels
  the scheduled write.
- **Not yet checked:** a signed-in run on your real account, including turning the network off in the browser.

### Increment 3c, part 1: Pages on the Dashboard, favourites, moving pages (2026-12-25)

Built after feedback that finished work inside Pages was hard to notice on the live site.

**What you can do:**
- **Dashboard:**
  - A **Your pages** card under Today, with starred pages first and then the most recently edited ones. It has
    New page and All pages buttons. It shows nothing if Pages can't be loaded.
  - A one-time **New in Pages** banner near the top, beside the other Dashboard notes. "Try it" opens Pages; "Got it"
    hides it for good on that device (`auragoal.seen.pagesEditor`).
- **Favourites:** a star beside each page title. Starred pages are listed at the top of the page list in the order
  they were starred. Starring doesn't change the page's version, so it can't cause a conflict.
- **Moving pages:**
  - Drag a page in the list. Dropping on the middle of another page puts it inside (shown by a ring); near the top
    or bottom edge puts it before or after (shown by a line). A page can't be dropped into itself or a page inside it.
  - **Move to** in the page header does the same without dragging (phones, keyboard), listing the top level and every
    page except this one and the pages inside it.
  - Moves are shown at once. If the database refuses one, the list reloads and says why.

**Files:**
- **New:** `src/components/pages/PagesCard.jsx` (the card and the banner).
- **Changed:**
  - `src/lib/pages.js`: `favourites`, `recentPages`, `isInside`, `dropPlace`, with 5 new tests in `pages.test.js`.
  - `src/api/index.js`: `setFavourite`, `movePage`; `favourite_pos` added to the list columns.
  - `src/components/pages/PagesView.jsx`: Favourites, dragging, the star and move handlers.
  - `src/components/pages/PageEditor.jsx`: the star and Move to.
  - `src/components/Dashboard.jsx`: the card and the banner.
  - `scripts/shots/mock-api.js`: `setFavourite`, `movePage`.
- **No database change:** `is_favourite`, `favourite_pos` and `move_page()` were already in part 11.

**Tests:**
- `npm test`: 98 passed.
- **Browser:** 26 new checks passed: the card and banner (in view at 1366 × 900, shown once), Try it, starring
  (Favourites list, the Dashboard card, version unchanged), dragging inside and before with their markers, a refused
  drop into a page's own sub-page, Move to (choices, result, breadcrumbs), and a 360 px phone with no sideways
  scrolling. The editor, drafts and Pages checks were run again and pass.

**Still to do in 3c:** cover images (needs image upload to the `page-media` bucket) and dragging the order of
favourites.

### Pages home, templates, Find anything (⌘K) and the landing page (2026-12-25)

Built after feedback that Pages was confusing: it opened on a bare list, an "Untitled" page and Trash, with nothing
saying what Pages is for or how to start.

**What changed:**
- **Pages home** (when no page is open): what Pages is for, New blank page and Find anything buttons, find a page by
  name, Favourites, Recently edited, eight templates, and four tips. On phones it shows above the page list.
- **Templates** (`src/lib/pageTemplates.js`): study notes, meeting notes, project plan, weekly plan, business idea,
  exam revision, reading list and recipe. They are plain blocks, so a page made from one is an ordinary page. A new
  blank page also offers them until you type a title or a block. (Built-in templates only; saving your own pages as
  templates uses the database's `is_template`, later.)
- **Find anything** (`src/components/CommandPalette.jsx`): Ctrl/⌘ + K anywhere, or the search button in the top bar.
  It finds pages by name and by the words inside them (`search_pages()`), goals and sections, and creates a page or a
  goal. Arrow keys and Enter, or tap. Inside a page, Ctrl/⌘ + K on selected words still adds a link. Snippets are
  drawn as plain text with the match highlighted, never as HTML.
- **Getting back:** on a computer, the page's trail now starts with **Pages**, and the sidebar's Pages item returns
  to the Pages home when a page is open (phones already had "← Pages" and the bottom bar).
- **Top bar:** the search button; on narrow phones the light/dark button moves out of the bar (it's in Settings) to
  make room.
- **Landing page:** a **Pages** section (with a header link) using real screenshots (`public/shots/pages.webp`,
  `pages-find.webp`, made by `scripts/shots/take.mjs`), and a **Coming next** section listing habits, the calendar,
  projects, money, the content planner and databases, each marked "Coming soon" so nothing is promised as available.

**Tests:**
- `npm test`: 101 passed (3 new template tests).
- **Browser:** 25 new checks on the sample-data build (home, find by name, a template page, getting back, a blank
  page's templates, Find anything by keyboard and by the top bar, words inside pages, goals, sections, Ctrl+K as link
  inside a page, phone layout) and 7 on the production build as a signed-out visitor (the landing sections, the
  header link, the screenshots, a 390 px phone). The editor, drafts, Pages and 3c checks were run again and pass.
