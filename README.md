# Daylo

Goal tracker with sub-task checklists, badges and confetti, history and analytics, and per-user accounts.

**Stack:** React 18, Vite, Tailwind CSS 3, Framer Motion, Lucide React on the front end. Supabase on the back end: Postgres, Auth, Storage and one Edge Function.

## One-time setup

1. `npm install`
2. Copy `.env.example` to `.env.local` (git-ignored) and fill in your project's `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (and `NEXT_PUBLIC_GOOGLE_CLIENT_ID` for Google sign-in, see below). Only ever the browser-safe key: never put the service role key in a `NEXT_PUBLIC_` variable.
3. For a new Supabase project, run `supabase/schema.sql`, then `supabase/jobs.sql`, then `supabase/weekly_planning.sql`, then `supabase/partner_sharing.sql`, then `supabase/together.sql` (and the later parts in order, up to `supabase/google_sign_in.sql`) in the SQL Editor, and deploy `supabase/functions/notify` with **Verify JWT off** (the function checks each request itself). `jobs.sql` has the project's address in its cron job, so change that for a different project.

## Run it

```
npm run dev      # the app on http://localhost:5173
```

There is no server of your own to run: the app talks straight to Supabase.

## Putting it online (Vercel)

The site is plain files after `npm run build`, so any static host works. On Vercel:

1. Import this GitHub repo. It detects Vite by itself.
2. Under **Settings → Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, for every environment, then redeploy. They are read when the site is built.
3. In Supabase, **Authentication → URL Configuration**: set **Site URL** to the site's address and add it under **Redirect URLs**.
4. Tell the Edge Function the address, for the links in its emails: `update public.server_settings set value = to_jsonb('https://your-site'::text) where key = 'app_url';`

`vercel.json` sets the caching: fingerprinted files for a year, and `sw.js` and the pages checked every time, so a new version reaches phones on their next visit.

## Installable app (PWA) and offline

Daylo is a Progressive Web App: on a phone, tablet or computer it can be installed and opened from the home screen, full screen, like an app (Chrome / Edge / Android: the **Install** button in Settings or the browser's install icon; iPhone and iPad: Safari's Share button, then **Add to Home Screen**).

- `public/manifest.webmanifest`: name, colours, and the icons in `public/icons/` (192, 512, a maskable 512, and an Apple touch icon).
- `public/sw.js`, the service worker:
  - **Cached:** the app's own files (built code and styles under `/assets/`, icons, the manifest, fonts and `offline.html`).
  - **Never cached:** anything from Supabase (accounts, sign-in, goals, plans, messages, photos), so no personal data is stored on the device and nothing old is shown as current. Without a connection those calls fail and the app says so.
  - **Opening offline:** pages are fetched fresh; with no connection, `public/offline.html` is shown.
  - **Updates:** a new version is offered with an **Update** message, never forced mid-use.
  - **Push:** the service worker also shows push reminders, only on devices where the user turned notifications on.
- **In the app:**
  - **Losing the connection:** a strip says you are offline, when the screen was last updated, and that changes can't be saved yet.
  - **Coming back:** when the connection returns, or the app is reopened after a while, the data is fetched fresh.
- **Testing locally:** the service worker only caches the built app, so test with `npm run build` then `npx vite preview` (http://localhost:4173). Installing needs HTTPS or localhost, which Vercel provides.

## Public pages

Visitors see a preview page at `/` (with a working sample dashboard), the sign-up and sign-in form at `/start`
(`/start?mode=signin` opens on Sign in), and `/terms`, `/privacy` and `/contact`. The legal pages hold **placeholder
text marked DRAFT**: replace it with wording reviewed for your business before launch. `vercel.json` rewrites these
paths to `index.html`.

## Continue with Google

The button is Google's own (Google Identity Services). The ID token it returns goes to Supabase Auth
(`signInWithIdToken`), which verifies it server-side (Google's signature, the audience, expiry and a nonce), finds the
account with that verified email or creates one, and starts the same session as an email sign-in. To switch it on:

1. **Google Cloud Console** → APIs & Services → **OAuth consent screen**: set it up (app name, support email; scopes
   `openid`, `email`, `profile`).
2. **Credentials** → Create credentials → **OAuth client ID** → type **Web application**.
   Under **Authorised JavaScript origins** add your site (for example `https://your-site.vercel.app` and any custom
   domain), plus `http://localhost` and `http://localhost:5173` for development. No redirect URI is needed for this button.
3. Put the client ID in `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (`.env.local`, and Vercel's environment variables, then redeploy).
4. **Supabase** → Authentication → Sign In / Providers → **Google**: turn it on and add the same client ID under
   **Client IDs** (the client secret is only needed for the redirect flow).
5. Run `supabase/google_sign_in.sql`, so a new Google account is named from the person's first name.

Without `NEXT_PUBLIC_GOOGLE_CLIENT_ID` the button is simply not shown.

## Forgotten passwords and email

Two things send email, and each needs setting up once. Both can use the same Gmail address and App password (turn on 2-step verification, then create one under Google Account → Security → App passwords).

- **Sign-up confirmations and password resets** come from Supabase Auth. Its built-in sender only reaches your own team's addresses, so real users need **Authentication → SMTP Settings**: host `smtp.gmail.com`, port `465`.
- **Partner invites and the morning email** come from the `notify` Edge Function. Add the secrets `SMTP_USER` and `SMTP_PASS` under **Edge Functions → Secrets** (optional: `SMTP_HOST`, `SMTP_FROM`). It sends over TLS on port 465, because Edge Functions cannot use port 587.

So a reset link works on any device, change Supabase's **Reset password** email template (Authentication → Email Templates) to link to `{{ .SiteURL }}/#reset={{ .TokenHash }}`.

## The Dashboard

Under the welcome card, **Your life at a glance** (`src/components/LifeOverview.jsx`) has one tile per area: Today (plans done and left), Goals (active, next deadline), Habits (done today), Next 7 days (events), Projects (tasks due, late ones in red), Money (total, tithe to pay), Content (posts to go out) and Streak. Each tile opens its section. The **Plan**, **Event**, **Money in** and **Money out** buttons add straight from the Dashboard, without leaving it. Below it sit **Today**, **Coming up** (its Add event opens the event form in place) and **Habits today**, then your goals and the other cards.

## Goals, periods and plans

**Goals are for a week, a month or a year** (`goals.timeframe`), and each period can have as many as you like. A goal's period is the one that contains its finish-by date: weeks run Monday to Sunday, and a goal set without a date finishes at the end of the current period. Each goal has **plans**, the steps that reach it (`sub_plans`), which you tick off; the goal is complete when every plan is done. For example, *Get a first class* (this year): go to class regularly, submit all assignments, study hard. Or *Buy a tripod stand* (this month): save 10% of my income, take a small loan.

**A day has no goals; it is a list of plans** (`day_plans`), separate from the goals. A day plan can have a time (`start_time` and `duration_min`, so "Create content 2:00–4:00pm" is 14:00 for 120 minutes) or be for any time that day, and it can **repeat**: every day, on chosen weekdays (Mon / Wed / Fri 8–10am), or every month. Each day of it is ticked off on its own (`day_plan_marks`), and one day of a repeating plan can be skipped without touching the rest. Typing `Create content 2pm-4pm` fills in the time for you. A timed plan's start is its reminder.

Categories are areas of life only: School, Work, Church, Personal, Health, Family, Finance, Others.

The **Planner** page has Day, Week, Month and Year tabs with ‹ › to move between periods:

- **Day:** your day hour by hour (overlaps sit side by side), the plans for any time that day, and how full the day is. Tap an empty hour to add a plan then, tap a plan to change it, tick it when it is done.
- **Week:** the seven days with how full each one is (tap one to open it), and the week's goals with their plans.
- **Month / Year:** the period's goals, plus the smaller goals inside it, so you can see what builds towards the big one.

## Deleting and reviewing

- **Delete** a goal's plan with the 🗑 next to it, or a whole goal with **Delete goal** on its card (or from History). Both ask for a second tap, and deleting is for good.
- **Review** any day, week, month or year from the Planner (**Review this week**, also for past periods): everything planned in it (that period's goals with their plans, plus each day's plans up to today) with a tick box on each, so you can mark what you really completed, and your score. When a week, month or year ends, the dashboard offers to review it.

## Editing, your own categories, reflections and the journal

- **Edit** a goal (title, category, priority, period, finish-by date, quote, who can see it) with the ✏️ on its card; rename a plan with the ✏️ next to it. A goal's plans are always in view on its card, each with a box to tick.
- **Your own categories:** add named categories with a colour ("Content creation", "Side hustle") from the category picker (**+ New category…**) or the Categories page, where you can also rename, recolour or delete them (their goals move to Others). They are yours alone (`categories.user_id`); a partner sees a category's name only on a goal you shared with them.
- **Goal reflections:** when a goal is completed, a reflection opens (after any badge): how it went, the ups, the downs, how you achieved it, the lessons learnt, and a mood. Open it again from the goal card or History.
- **Journal:** private notes with an optional mood, plus a reflection for each week, month and year (wins, challenges, lessons, next focus). Browse them by week, month or year on the **Journal** page; a period's review in the Planner shows its journal too. Partners never see the journal (`journal_entries`, `api/journal.php`).

## Quick add

Type a day plan the way you would say it, on the dashboard's Today card or in the Planner: *gym tomorrow 6-7am*, *church every Sunday 9am*, *call mum Friday 30 min*, *study weekdays 7pm for 2h until 20 Dec*. Before anything is saved it shows what it understood (the name, the day, the time or length, and how it repeats). It reads days (today, tomorrow, Friday, next Tuesday, 12 Nov, the 15th, in 3 days), times (6-7am, from 9 to 10:30, at 3, noon), lengths (30 min, 2h) and repeats (every day, weekdays, every Mon and Wed, Wednesdays and Saturdays, monthly). Words in quotes always stay in the name, and so do names like *Sunday school*. Everything is read on the device (`src/lib/quickadd.js`), so it is instant and free. The full **Add a plan** form understands the same words.

## Plan your week

A short guided session (`src/components/WeeklyPlan.jsx`): **look back** at last week and bring what slipped into the new week or let it go; pick up to **3 focus goals**; **give their plans a day**, spread to the days with the most free time; and see **the week** at a glance before saving. It saves all together (`plan_week()` in `supabase/weekly_planning.sql`). A plan scheduled this way stays linked to the goal's step, so ticking either one ticks the other. On your planning day (Sunday unless you change it in Settings → Your day), and early in a week you have not planned, the dashboard invites you to start; it is also on the Planner's Week tab. The week's focus goals show on the dashboard with their progress.

## What should I do now?

The **What should I do now?** button (on the dashboard, and the compass in the top bar) recommends one next task. It works out how long you have before your next timed plan today (or you pick 15m to 2h), lets you say how much energy you have, and scores today's day plans and your goals' plans by deadline, priority, whether they fit the time, energy, and quick wins (the last plan of a goal). It shows the reasons ("Goal is due tomorrow", "Fits your 25m"); you can **Start this task** (a focus timer that stays on screen, survives a reload and ticks the task off when you finish), **Skip** it, or **Choose something else**. When a goal's plan has no length yet it asks once, and remembers (`sub_plans.estimate_min`). The rules are in `src/lib/next.js`.

## Accountability partners

The **Partners** page lets you invite up to 5 people by email. They get an email with a link (`/#invite=<their email>`) that opens Daylo on Create account, or Sign in if they already have one, with their email filled in; once signed in they land on Partners with the invite, and accepting opens that partner on the Sharing tab. The inviter gets an email (and a push) when it is accepted, with a link to choose what to share. Without email set up, the inviter is told to pass the word on themselves. A waiting invite has **Email again** (at most once an hour), and an email that failed to send can always be tried again. The invite box never reveals who has an account (and inviting someone who already invited you just accepts theirs). Partners can:

- **See only the goals the other chose to share.** Every goal is private to you. You give a partner one goal at a time: on the goal's card (**Share**), when you set or edit a goal (**Who can see it**), or on that partner's **Sharing** tab, which lists all your goals to tick. They see that goal and its plans, and can cheer it. Day plans are private too, unless you tick **My day plans** for that partner; then you can still hide a single day plan with **Hide this one** (`goal_shares` and `share_goal()` in `supabase/partner_sharing.sql`).
- **Chat**, and share **photos** (up to 10 MB; saved again as a JPEG at most 1600 px wide, which drops hidden details such as where it was taken) and **videos** (up to 50 MB, MP4, WebM or MOV). Files live in `storage/chat/` and only the two partners can open them; removing a partner deletes them. Every day you both send something grows your **chat streak**. Days count in UTC, so both partners always see the same number. A new message also sends a push notification (at most one every 2 minutes).
- **Cheer** a goal with 🔥 👏 💪 ❤️ 🎉 ⭐, and **nudge** a quiet partner to plan their day (once every 4 hours; it arrives as a notification).
- Race on a **weekly scoreboard** of plans done (a goal's plans ticked, day plans done and shared plans ticked, Monday to Sunday).
- **Do things together** on the **Together** tab (`supabase/together.sql`):
  - **Shared goals**: a goal both partners own, for a week, a month or a year, with an emoji and an optional "why". Each plan is done **Together** (either one ticks it, and unticking it unticks it for both), by **Each of us** (both tick their own part), or by one named partner (only they can tick it). The goal completes when every plan is done. Either partner can edit, archive or delete it. Ticking a shared plan keeps your streak going and counts on the scoreboard.
  - **This week's challenge**: either partner sets one per week: *each of us finishes N plans*, *together we finish N plans*, *we both chat on N days*, or *each of us does a habit on N days* (each taps **I did it today**). It is won when both reach it, and the tab keeps the number of challenges won and the weeks in a row.
  - Starting or finishing a shared goal and setting a challenge show up in the chat and send the partner a push.

Only accepted partners can read a chat, see shared goals or load each other's photo. The rules live in the database (`supabase/schema.sql`): partners never read each other's tables, only what functions such as `partner_view()` and `get_messages()` return.

## Calendar

The **Calendar** shows your **events**, day plans, habits and goal deadlines together, by **year, month, week or day** (keys T, Y, M, W, D, ← →, N). Events can be all-day or timed, last several days, and repeat weekly, monthly or yearly, with a place, notes, a category and a reminder; they are in `supabase/calendar_events.sql` (part 13). Filter by kind or category; click an empty slot in the week or day to add an event there. The Dashboard's **Coming up** card lists the next 7 days. Details in `docs/calendar.md`.

## Projects and tasks

**Projects** are goals with more room (`goals.kind = 'project'`, `supabase/projects.sql`, part 14). The steps become tasks with a stage (To do, Doing, Stuck), a priority, a due date, a milestone flag and one level of subtasks. A project can be shown as a **Board** (drag cards between columns), a **List** or its **Milestones**. **My tasks** gathers every dated task across projects and goals. Ticking a task works like ticking a goal step (points, streak, badges, completion). Task due dates and milestones show on the Calendar. Any goal can become a project and back. Details in `docs/projects.md`.

## Money

**Money** (`supabase/money.sql`, part 15) tracks accounts (Cash, MoMo, a bank: names only, never numbers), money in and out by category, moves between accounts, monthly **budgets** and **savings goals** that can be tied to a Daylo goal. The Overview shows balances, the month's totals, where the money went and the last six months. Entries can be searched, filtered and downloaded as CSV. The header totals money in, out and saved for today, this week, this month or this year, and the **Tithe** tab (`supabase/money_tithe.sql`, part 18) works out a share of every money in (10% by default), what is still to pay, and records payments. Amounts are typed in by hand; nothing connects to a bank or mobile money, everything is private to its owner, and **Hide amounts** masks them on screen. Details in `docs/money.md`.

## Content planner

The **content planner** (`supabase/content.sql`, part 16) takes posts, videos and articles from an idea to posted: a **Board** (Ideas, Writing, Making, Ready, Posted), a month **Calendar**, and **Results** (views and engagement typed in from each app, best posts, posts per week, by platform and theme). Each item keeps its script (with a read-aloud timer), caption (checked against the platform's limits), hashtags and notes, and can be repurposed for another platform. Planned posts also show on the Daylo Calendar. **Ideas with AI** and **Draft with AI** write ideas, scripts, captions and hashtags with Claude through the `content-ai` Edge Function; it needs an `ANTHROPIC_API_KEY` secret in Supabase (see `docs/content.md`). Daylo never connects to social accounts. Details in `docs/content.md`.

## Your own databases (taken out)

Databases were built (commit 54fa722) and then taken out of the app on 2026-12-26: people found them hard to understand. The tables (`supabase/databases.sql`, part 17) are still in Supabase, so nothing saved is lost; the screens can be brought back from git history. See `docs/databases.md`.

## Catch up, rest days and streak freezes

**Catch up** (sidebar) gathers everything that slipped: goals past their end date and one-off day plans from an earlier day that were not done (a missed day of a repeating plan does not count). Each can be done, moved (tomorrow, the weekend, next week, or any date; a goal moves to "this" or "next" week, month or year instead), or let go, one tap at a time. "Move everything" and "Spread them out" (two a day, skipping rest days) handle the lot at once, and every change has an **Undo**. Nothing that is only late *today* appears here.

**Rest days and freezes** (Settings): pick up to 3 weekdays that never break your streak. Finishing a plan on one still counts. Every 7 days in a row earns a **freeze** (hold up to 2); a freeze automatically covers one missed work day. If a streak does end, the app shows your best streak and starts fresh instead of a silent zero. The rules live in `backend/streak.php`.

## Reminders when Daylo is closed

- **Push notifications:** Settings → Notifications → **Turn on** on each device. When a day plan's start time arrives (every day a repeating one happens), the `notify` Edge Function sends it through the browser's push service. A reminder does not pop up while Daylo is open and in front of you, since the plan is already on screen.
- **Morning email:** an opt-in summary of the day (its plans, goals ending today, what slipped, how full the day is, the streak) at the time you choose. It needs email set up (see above).
- **Time zones:** each browser tells the server its time zone, and reminders, the morning email and streak days all use the user's own clock.

A `pg_cron` job (`auragoal-worker`, in `supabase/jobs.sql`) calls the function every minute. Settings → Notifications shows whether it is running.

## Realistic day

Give day plans a time or a length, and set how much time you really have in Settings → **Your day**. A day holds the day plans still to do on it, repeating ones included; rest days count as zero. The dashboard's **Today** card, the Planner and the calendar warn when a day is too full, and **Lighten today** suggests one-off plans to move (as little as possible, each to the first work day with room). Repeating plans are habits, so they stay put. **Spread them out** on Catch up fills days up to your capacity.

## Points, levels and medals

Everyday effort is rewarded, not only finished goals (`src/lib/rewards.js`). Everything is worked out from what is
already saved, so past work counts and unticking something takes its points back.

- **Points:** +10 per day plan ticked off, +15 per goal step, +25 for a perfect day (every plan of the day done),
  +100 per completed goal, plus 50 / 100 / 200 for a Bronze / Silver / Gold week.
- **Levels:** Starter, Mover, Builder, Doer, Achiever, Go-getter, Champion, Master, Legend, Icon.
- **Weekly medals:** 5 perfect days in a Monday–Sunday week is Bronze, 6 Silver, 7 Gold.
- The dashboard ring shows **this week / month / year so far** (switch under the ring, shared with Your goals): only the steps of that period's own goals (yours, and your part of shared ones). Each period stands on its own: weekly goals never count toward the month or year, and day plans are not part of it. Goal badges
  (Bronze / Silver / Gold when a goal is reviewed) are unchanged.

## Habits

**Habits** in the menu (and **Habits today** on the Dashboard). A habit repeats every day, on chosen weekdays, or a
number of times a week on any days. Tick it off to check in; each habit has its own streak (days, or weeks for a
times-a-week habit), best streak, last-30-days rate, a 12-week grid where a forgotten day can be tapped, week-by-week
bars and milestones. A habit is a day plan with `kind = 'habit'` (`supabase/habits.sql`, part 12), so a check-in is the
plan's DONE mark: it earns the usual 10 points, keeps the Daylo streak, shows in the day's plans and can have a reminder
time. The maths is in `src/lib/habits.js`. More in `docs/habits.md`.

## Goal pages

Every goal opens into its own page (tap its title, or the page icon on its card). The page shows the goal's details as a tidy list (status, period, due date, category, priority, progress, who can see it), then **Why it matters**, the **Steps**, and **Notes**, with an **Activity** timeline alongside (created, steps finished, badges, reflection, completed). It is private, like the goal.

A **shared goal** opens into a page both partners use: the reason you agreed, the steps with who does each (tick your part there), **shared notes** that either of you can edit, a **Discussion** (a comment can be about one step; posting one says so in the chat, so the other sees it), and the activity of you both. Notes save as you type. If your partner saved while you were writing, nothing is overwritten: their version is shown and yours is kept below to restore.

Notes are made of blocks (`src/components/BlockEditor.jsx`): type `/` for headings, to-dos, bullets, quotes, callouts and dividers, or start a line with `# `, `- `, `[] ` or `> `. The handle beside each block changes its type, moves it or deletes it. The tables and functions are in `supabase/goal_pages.sql`.

## Wind-downs

A few guided minutes to close a period (`src/components/WindDown.jsx`), saved to your private journal:

- **Evening** (the dashboard invites you from 6 pm until it is done, or "Not tonight"): tick off today, move what is left to tomorrow or let it go, pick a mood and write what went well and what got in the way, then set up tomorrow with a quick add (with a time, for a reminder).
- **End of a week, month or year** (the dashboard card when a period ends, or any time from the Journal page): look back at that period's own goals (tick anything done but not marked), decide for each unfinished goal (move to the next period or let it go), reflect (wins, challenges, lessons, next focus: the same reflection the Planner's review shows), and set the goals for the next one.

## Progress log

A block type in goal notes (type `/progress`): name what you track, a unit and an optional target, then log a number per day. It shows latest, total, best and change since the start, a line chart with the target as a dashed line (hover or tap a point for its value), and the entries as a table. It can be pinned.

## Light and dark mode, and the app colour

The default palette is **Charcoal & Electric Blue**, in a light and a dark theme. Pick **Light** or **Dark** in Settings → **Appearance** (before anyone picks, it starts from the device setting once), or flip between them with the sun / moon button in the top bar. Under it, **App colour** offers Blue, Pink, Purple, Teal, Green, Orange, Brown and Graphite. Both choices switch at once and are saved on that device (`localStorage`, keys `auragoal.theme` and `auragoal.accent`).

- **App colours are generated and checked.** `node scripts/make-accents.mjs` builds `src/accents.css` (every colour token for `[data-accent="…"]` in both themes), the app icon in each colour (`public/icons/<colour>/`) and an install file for each (`public/manifest-<colour>.webmanifest`). Each shade is found by searching lightness until it meets a contrast target, and the script stops if any text pairing would fall under 4.5:1. Blue is the hand-tuned palette in `src/index.css`, with its icons in `public/icons/`.
- **The icon follows the colour.** Picking a colour swaps the browser-tab icon, the Apple home-screen icon and the linked install file. An installed app on Android or a computer picks up the new icon when the browser next checks the install file (usually within a day). iPhone keeps the icon it was added with, so re-add it to change it.

- **One set of colour variables, two sets of values.** `src/index.css` defines every colour as a semantic CSS variable (page, card, panel, border, primary, primary-as-text, secondary, main / secondary / faint text, success, warning, danger, text on a status colour, and so on), once under `[data-theme="light"]` and once under `[data-theme="dark"]`. `tailwind.config.js` maps those variables to the Tailwind colour names the components already used (`bg-soft`, `text-muted`, `bg-rust`...), so components need no `dark:` variants. The comment at the top of `src/index.css` says what each name is for.
- **Typography is separate.** The font is its own variable (`--font-sans`), outside both themes, so a theme can never change a font, size or weight.
- **Readable first.** Every text colour pair meets WCAG AA (4.5:1) in both themes. Solid buttons use a slightly deeper blue than the dark theme's accent (#3A69C4 rather than #477BDB), because white on #477BDB is only 4.1:1. Text on solid success / warning / danger fills uses `text-on-status`, which is white in light mode and near-black in dark mode, where those colours are lighter.
- **No flash.** A small script in `index.html` sets `data-theme` before anything draws; `src/lib/theme.js` changes it at run time (and keeps the browser's status-bar colour in step).
- Category colours are chosen by people, so they stay the same in both themes; they are only used as accents (dots, stripes, tints), never as the colour of body text.

## Where things live

| Path | Purpose |
| --- | --- |
| `src/lib/supabase.js` | The connection to Supabase |
| `src/api/index.js` | The only file that talks to the backend: tables, database functions, storage and the Edge Function |
| `src/context/AppContext.jsx` | App state and every action (sign in, tick a task, create a goal, rewards queue, notifications) |
| `src/components/` | UI: `Dashboard`, `PlannerView`, `GoalCard`, `HistoryView`, `CategoriesView`, `TopBar`, `Sidebar`, `NewGoalModal`, `RewardModal`, `AuthScreen` and friends |
| `src/lib/` | `constants.js` (categories, tiers, quotes), `utils.js` (dates, progress, analytics), `sound.js` (Web Audio sounds) |
| `supabase/schema.sql` | Tables, access rules (row level security), streak, badge and partner rules, and the storage buckets |
| `supabase/jobs.sql` | Server-only settings, and the every-minute job |
| `supabase/weekly_planning.sql` | The weekly planning ritual: planning day, focus goals, and day plans linked to a goal's plans |
| `supabase/partner_sharing.sql` | Every goal private until shared: which partner sees which goal (`goal_shares`) |
| `supabase/together.sql` | Shared goals two partners own, and the weekly challenge |
| `supabase/projects.sql` | Projects and task fields on goal steps (undo: `projects_down.sql`, tests: `tests/projects.sql`) |
| `supabase/money.sql` | Money: accounts, entries, budgets and savings goals (undo: `money_down.sql`, tests: `tests/money.sql`) |
| `supabase/content.sql` | The content planner (undo: `content_down.sql`, tests: `tests/content.sql`) |
| `supabase/databases.sql` | Your own databases (undo: `databases_down.sql`, tests: `tests/databases.sql`) |
| `supabase/calendar_events.sql` | Calendar events (undo: `calendar_events_down.sql`, tests: `tests/calendar_events.sql`) |
| `supabase/habits.sql` | Habits: `kind`, `icon` and `per_week` on day plans (undo: `habits_down.sql`, tests: `tests/habits.sql`) |
| `supabase/functions/notify/` | The Edge Function: email, Web Push, reminders and the morning email |
| `public/sw.js` | The service worker: offline page, and showing push notifications |
| `legacy/index.old.html` | The previous single-file front end. Safe to delete. |

History, analytics and notifications are worked out in the browser from the snapshot, so they have no server code of their own.

## Notes

- The browser talks to the database directly, so the database enforces everything: each table has row level security, streaks and badges only change through functions that work them out from the data, and the browser's numbers are never trusted.
- Keep **Confirm email** on in Supabase Auth: partner invites are matched by email address, so an unconfirmed address must not be able to claim one.
- Photos and chat files are in private buckets, opened with short-lived links.
