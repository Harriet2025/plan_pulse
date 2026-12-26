# Your own databases

> **Taken out of the app on 2026-12-26** at the owner's request: it was hard to understand next to Pages and
> Projects. The menu item, Dashboard card, landing section and screens were removed. The tables in Supabase
> (`supabase/databases.sql`) were kept, so nothing is lost. The screens are in commit 54fa722 if it comes back.

Module 7, the last in the build order. **Databases** are tables people design themselves, for anything Daylo has no
section for: a reading list, catering clients, job applications, stock, recipes, courses. Each database has the
columns (properties) you choose and can be shown as a table or a board. Only the owner can see them; partners can't.

## Where to find it

- **Menu:** Databases (after Content).
- **Phones:** the Dashboard's **Databases** card, or Find anything ("Databases").
- **Dashboard:**
  - the **Databases** card: the four databases changed last, with their row counts. Click one to open it. When you
    have none, **Make a database**;
  - a one-time **New: your own databases** banner.
- **Landing page:**
  - the "New · Your own databases" section (`#databases`) and a Databases link in the header;
  - the "Coming next" section is gone, because everything it listed is now built.

## Using it

**The Databases home**
- **New database** makes an empty one (a Name column and a Notes column) and opens it.
- **Start from a template**: Reading list, Job applications, Client list, Recipes, Course tracker, Inventory.
  Each is only a start; every column can be renamed, retyped or deleted.
- **Bring in a spreadsheet (CSV)**: export any sheet from Excel or Google Sheets as CSV and pick the file.
  - The first column becomes each row's name, and a column called Notes becomes the notes.
  - Every other column becomes a property whose type is guessed from what is in it:
    - numbers (2,000 works);
    - dates (2026-01-05 or 05/01/2026);
    - yes/no as a tick box;
    - links;
    - a few repeated words as a choice;
    - everything else as text.
  - Numbers that start with 0, like phone numbers, stay as text.
  - Limits: up to 5 MB, 30 columns and 5,000 rows.

**A database**
- **The top:** click the icon to change it (type an emoji), and click the name or description to edit them.
  **Delete database** asks for a second tap and deletes its rows too.
- **Table:**
  - Type straight into any cell; it saves when you leave the cell or press Enter (Escape undoes).
  - Choices are picked from a list, tags from a small menu, dates from a date picker, ratings with stars, and tick
    boxes with a click.
  - The ⤢ button opens the whole row.
  - The bottom line adds up number columns, averages ratings and counts ticked boxes, for the rows shown.
  - On phones the table scrolls sideways, with the name column pinned.
- **Board:**
  - Grouped by a Choice or Tick box column, picked under **Group by** when there are several.
  - Drag a card to another column to change it, or use **+ Add** at the bottom of a column.
  - A database with no Choice or Tick box column explains that it needs one.
- **Search** looks in names, every cell and the notes.
- **Filter:** one column at a time.
  - Choice or tags: one of the choices, or empty.
  - Tick box: ticked or not.
  - Date: before today, the next 7 days, or no date.
  - Number: at least a value.
  - Rating: at least so many stars.
  - Text: contains.
- **Sort:** by name or any column, either way; empty cells always go last. "Your order" is the order rows were added.
- **Columns:**
  - **+ Column** (or the + at the end of the table) adds one. Click a column's name to rename it, change its type,
    edit its choices (name and colour), hide it from the table, or delete it.
  - Changing a type keeps what is already there and reads it the new way where it can. Text becoming a choice gets
    one choice for each different value.
  - Up to 30 columns and 50 choices per column.
- **A row** (opened from the table or a card) shows every column plus **Notes**, with **Duplicate** and **Delete**
  (two taps).
- **CSV** downloads the rows shown (after search and filter) for Excel or Google Sheets. Cells that start with
  = + - or @ get a leading ' so a spreadsheet can't run them as formulas.

The table and board, sort, filter, group and hidden columns are remembered per database.

The logic is in `src/lib/databases.js`, with tests in `src/lib/databases.test.js`.

## How values are stored

Each row keeps its cells as `{ propertyId: value }`:

| Type | Stored as |
|---|---|
| Text | text |
| Number | a number |
| Choice | an option id |
| Tags | a list of option ids |
| Date | `YYYY-MM-DD` |
| Tick box | true or false |
| Link | `https://...` |
| Rating | 1 to 5 |

Values are always read through `coerce()`. Because of that:
- changing a column's type never rewrites rows;
- a deleted column's values are left in the rows but no longer shown.

## The database (`supabase/databases.sql`, part 17)

**Tables**
- `user_dbs`: name (1–80 characters), icon, description (≤500), `properties` (a JSON list of at most 30, ≤20 kB),
  `views` (a JSON object, ≤4 kB) and position.
- `user_db_rows`: the database it belongs to, title (≤200), `cells` (a JSON object, ≤20 kB), notes (≤20,000) and
  position.

**Trigger** `private.user_db_guard`:
- trims names and titles;
- keeps `updated_at`;
- refuses to move a row to another database;
- caps each person at 50 databases and each database at 5,000 rows.

**Security**
- Row-level security: own rows only.
- A row can only be added to your own database.
- Deleting a database deletes its rows.
- Column grants limit what can be written: owner and ids can't be set.

**Files**
- Undo: `supabase/databases_down.sql` (deletes every database and row).
- Tests: `supabase/tests/databases.sql` (D1–D6). They run in a transaction and roll back. They cover:
  - trimming and keeping cells;
  - the shape and size rules;
  - another person sees and changes nothing and can't add to your database;
  - a row can't change database;
  - rows go with their database;
  - the limit of 50;
  - anonymous visitors are refused.

If the tables are missing, Daylo still loads and Databases says it can't load yet.

## Checked

- **`npm test`:** reading values of every type, including after a type change; typed values; text becoming choices;
  search, every filter, sorting with empty values last, board groups, totals, CSV out (formula-safe) and in (type
  guessing, phone numbers, dates, notes), and templates.
- **Database:** tests D1–D6 on the live project (rolled back), the down script (rolled back), then the migration
  applied. RLS is on with one policy per table, and the security advisor shows nothing new.
- **In the browser with sample data (71 checks):**
  - the Dashboard card;
  - the board: drag, add in a column, open a card;
  - the row dialog: notes, stars, duplicate, delete;
  - the table: sort, filter, search, and editing text, choice, date and tag cells;
  - new rows;
  - columns: add a number column, refuse words, totals and average, add a choice, text to choice, delete a column;
  - CSV export;
  - renaming the database;
  - templates, a new and a deleted database, and the board needing a choice;
  - CSV import with its types guessed;
  - date filters;
  - a first visit;
  - 360px and 768px widths, and dark mode.

## Not built yet

- Relations between databases, formulas and roll-ups.
- A calendar or gallery view, and showing date columns on the Daylo calendar.
- Sharing a database with a partner.
- Dragging rows into a custom order in the table (new rows go to the end; sort to reorder).
