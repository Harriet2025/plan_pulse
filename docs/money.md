# Money

Module 5 of the build order (after Pages, Habits, the Calendar and Projects). **Money** keeps track of what comes in,
what goes out, monthly **budgets** and **savings goals**. You type every amount yourself.

Money is a section built into Daylo, with its own tables. It does not run on the custom databases planned for later.

## Privacy

- Daylo never connects to a bank or a mobile money provider. It never asks for, or stores, account, card, wallet or
  PIN numbers. An account in Money is only a name (such as "Cash" or "MoMo") and a kind.
- Everything in Money is private to its owner. Partners never see any of it, and no Money data is shared or sent
  anywhere else. Row-level security enforces this (see the tests below).
- **Hide amounts** in the Money header replaces every amount with ••••• in Money and on the Dashboard card. It is
  remembered on that device (`auragoal.money.hidden`), so you can use Daylo where others can see the screen.

## Where to find it

- **Menu:** Money (between Habits and Calendar).
- **Phones:** the Dashboard's **Money** card ("Start tracking" or "Open Money"). You can also use Find anything and
  type "Money". The bottom bar keeps its seven items.
- **Dashboard:**
  - the **Money** card: the total in your accounts, this month in and out, and the budget closest to its limit;
  - a one-time **New: Money** banner.
- **Landing page:** the "New · Money" section (`#money`) and a Money link in the header. Money is no longer under
  "Coming next".

## Using it

1. **First visit:** tick where you keep money (Cash, MoMo, Bank, or rename them), type what is in each now, choose
   the currency (Ghana cedi by default), and press **Start tracking**.
2. **Money out / Money in** at the top add an entry. Each entry has an amount, a date, an account, a category (money in
   and out only), and an optional note. With up to six accounts, the account is a row of buttons showing each
   balance ("Which account did it go into?"), so it is never picked silently. The category buttons list the ones you use most first, then suggestions:
   - spending: Food, Transport, Rent, Airtime & data, School fees, Tithe, Offering, Family support, Shopping,
     Bills, Health, Fun, Other;
   - income: Salary, Business sales, Allowance, Gifts, Side work, Other.
3. The entry form also has **Move** (from one account to another, such as cashing out MoMo), **Save** (from an account
   into a savings goal) and **Take out** (from a savings goal back into an account). Moves are not counted as
   spending or income.
   Money in can also **Save part of it** into a savings goal in the same step (at most what came in), and shows the
   tithe on it when the tithe tracker is on.
4. The header shows the total in all accounts and money in, out and saved for **Today**, **This week** (Monday to
   Sunday), **This month** or **This year**, up to today. The choice is remembered.
5. Tabs:
   - **Overview:** accounts with their balances and how each got there ("Started with", in, out) (click one to rename, change its starting balance, archive or delete
     it); **The month** with money in, money out, saved and left over; **Where it went** by category; budgets; the
     last **six months** as bars; the latest entries. The arrows change the month.
   - **Entries:** every entry by month, with search, month, account and kind filters. Click an entry to edit or
     delete it. **Download CSV** saves the entries shown as a spreadsheet file.
   - **Budgets:** a monthly limit per spending category, with what is spent and left. A budget turns amber at 80% and
     red when it is over. "Spending with no budget" lists categories you spent on without a limit; click one to set it.
   - **Savings:** savings goals with a target, an optional date and an optional link to one of your Daylo goals. Each
     shows what is saved, what went in this month, and what a month gets you there by the date. The target is one
     total, not a weekly or monthly amount. **Put money in** and **Take out** add the move.
   - **Tithe:** see below.

Short explanations sit behind the ⓘ buttons next to Accounts, Budgets, Savings and Tithe instead of long text.

## Tithe (`supabase/money_tithe.sql`, part 18)

- Turn it on in the **Tithe** tab: the share of money in (10% by default) and the day to count from.
- **Still to pay** = the share of every money-in entry since that day, minus the tithe paid since that day. Paying more
  than is due shows "paid ahead".
- **Today / This week / This month / This year** show money in, the tithe on it and what was paid in that period, with
  the tithe on each money-in entry and the payments listed.
- **Mark tithe paid** (also on the Overview while something is owed) opens Money out with the category **Tithe** and
  the amount owed filled in. Choose the account and save; it comes off that account like any spending. Entries in the
  older category "Tithe & offering" count as tithe paid too.
- **Change** edits the share and start day; **Turn off** hides the tracker (entries stay).
- Database: two columns on `money_prefs`: `tithe_percent` (null = off; more than 0, at most 100) and `tithe_since`.
  Undo with `supabase/money_tithe_down.sql`. Tests: `supabase/tests/money_tithe.sql` (T1–T3: turning it on, changing,
  turning off; 0% and over 100% refused; another user can't see or change it). If the columns are missing, Money still
  loads with the tracker off.

Balances: an account's balance = its starting balance + money in − money out − moved out + moved in − saved + taken out of savings.
"Left over" for a month = money in − money out − saved. The sums live in `src/lib/money.js` (with tests in
`src/lib/money.test.js`).

Deleting: an account deletes its entries; a savings goal deletes its Save and Take out entries, so that money shows back
in the accounts. Both ask for a second tap and say so. Archiving an account keeps its history and leaves it out of the total.

## The database (`supabase/money.sql`, part 15)

| Table | Holds |
| --- | --- |
| `money_prefs` | the currency (one row per person, a 3-letter code) |
| `money_accounts` | name (unique per person, ignoring case), kind (`CASH`, `MOBILE`, `BANK`, `OTHER`), starting balance, archived |
| `money_savings` | name, target, target date, optional `goal_id` (cleared if the goal is deleted), icon, archived |
| `money_tx` | kind (`INCOME`, `EXPENSE`, `TRANSFER`, `SAVE`, `UNSAVE`), a positive amount, date, account, second account (transfers only), savings goal (save/take out only), category (in and out only), note |
| `money_budgets` | category (one per category per person, ignoring case) and monthly limit |

- Check constraints keep each kind of entry the right shape (a transfer needs a different second account, and so on).
- A trigger (`private.money_guard`) trims names and notes, keeps `updated_at`, and caps rows per person: 20 accounts,
  30 savings goals, 50 budgets, 20,000 entries.
- Row-level security on every table: you can only read and write your own rows, and an entry can only use your own
  accounts and savings goals; a savings goal can only link to your own goal. Column grants limit what can be written.
- Undo with `supabase/money_down.sql` (drops the five tables and the trigger function; goals are untouched).
- Tests: `supabase/tests/money.sql` (M1–M7: setup and uniqueness, every kind of entry and the shape rules, another
  user can't see or use anything, savings links, deleting, the account limit, and anonymous visitors are refused). They run in a
  transaction and roll back.

The app loads Money with the rest of your data. If the tables are missing, Daylo still loads and Money says it can't
load yet.

## Checked

Tithe and periods (2026-12-26): unit tests for the period ranges, range totals, account breakdowns and the tithe sums;
T1–T3 on the live project (rolled back) before applying; 38 browser checks (`checkb2`) comparing the header periods
and tithe figures with an independent sum of the sample data, Mark paid, saving part of money in, settings, info
buttons, and 360px and 768px widths.

- `npm test`: the Money sums (balances, savings progress, month totals, categories, budgets, six months, filters,
  CSV export with spreadsheet formulas neutralised, category suggestions).
- Database tests M1–M7 on the live project (rolled back), the down script (rolled back), then the migration applied.
- In the browser against the sample-data build (76 checks): the Dashboard card, adding, editing, moving and deleting
  entries with balances checked against an independent sum, filters and search, budgets (including a duplicate being
  refused), savings goals and their link to a goal, accounts (duplicate names refused, archiving), Hide amounts on
  Money and the Dashboard, Escape closing the form, the first-visit setup, 360px and 768px widths, and dark mode.

## Not built yet

- Repeating entries (such as rent every month) and reminders for bills.
- Splitting one payment across categories.
- Charts beyond the six-month bars and the category breakdown.
- Several currencies at once: one currency per person.
