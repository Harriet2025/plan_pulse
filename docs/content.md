# Content planner

Module 5b of the build order (after Money). The **content planner** follows posts, videos and articles from an
**idea** to **posted**, for creators, small businesses, churches and student groups.

Daylo never connects to social networks and never posts anything. Dates, words and results are typed in by the user,
and only the owner can see them. Partners can't.

## Where to find it

- **Menu:** Content (between Money and Calendar).
- **Phones:** the Dashboard's **Content** card ("Plan your content", a post's name, or "Open the planner"). You can
  also use Find anything and type "Content".
- **Dashboard:**
  - the **Content** card: the next three posts to go out (late ones first) and how many ideas are waiting;
  - a one-time **New: Content planner** banner.
- **Calendar:** a new **Content** filter. Planned posts show on their day (at their time in the week and day views),
  and posted ones on the day they went out. Click one to open it in the planner.
- **Landing page:** the "New · Content planner" section (`#content`) and a Content link in the header. It is no longer
  under "Coming next".

## Using it

- **Jot down an idea** in the box at the top and press Enter. It lands in Ideas.
- **Plan a post** opens a new item in Writing, on today.
- **Board:** five columns: Ideas, Writing, Making, Ready, Posted. Drag a card to another column, or open it and tap
  where it is. Late cards (not posted, day gone) say "Was due". Posted shows the latest 8 ("Show all" for the rest).
- **Calendar:** a month of posts. Click a day's number to plan a post on it; click a post to open it. "Needs a day"
  lists work being written or made with no day yet.
- **Results:** for the last 30 days, 90 days or year: how many posted, views, engagement (likes, comments,
  shares and saves per view) and shares + saves. It also shows posts each week for 8 weeks, the 5 that did best,
  results by platform and by theme, and posted items still missing their numbers.
- **Platform filter** chips (when more than one platform is used) narrow every tab.

An item has a title, a stage, a platform (Instagram, TikTok, YouTube, Facebook, X, LinkedIn, WhatsApp, Blog, Podcast,
Other) and format, a day and optional time, a theme (pillar), an optional goal or project it belongs to, a script,
a caption, hashtags and notes. Once posted it also has a link, the day it was posted, and views, likes, comments,
shares and saves.

- **Script:** shows the word count and about how long it runs out loud (150 words a minute).
- **Caption:** counts characters (with the hashtags) and hashtags against the platform's limit, for example 2,200 and
  30 hashtags on Instagram, or 280 on X, and says when it is too long. **Copy caption** copies the caption and hashtags.
- **Repurpose:** makes a copy for another platform in Writing, with the script, caption, theme and goal, a fitting
  format (a TikTok video becomes a YouTube Short) and no day or results.
- **Delete** asks for a second tap.

The sums are in `src/lib/content.js` (tests in `src/lib/content.test.js`).

## Drafting with AI (`supabase/functions/content-ai`, `supabase/content_ai.sql` part 19)

- **Ideas with AI** (top of the content page): describe what to post about, pick the platform, format, how many (1-5)
  and optionally the tone and audience. Claude returns ideas, each with a title, hook, script, caption and hashtags.
  **Add to Ideas** saves one into the Ideas column; nothing is saved until you do.
- **Draft with AI** (in a post, above the script): writes the script, caption and hashtags from the title, notes and
  what is already there. The draft shows first; **Use this draft** fills the fields (the title is kept), and Save saves.
- The browser never holds the key. The `content-ai` Edge Function checks the person is signed in, allows 20 requests an
  hour per person, calls Claude (`claude-opus-5-6`, low effort, JSON output, with Anthropic's default fallback if a
  request is declined) and returns the drafts. `content_ai_log` records only the mode and token counts (no text), and
  only the function can read or write it. Undo with `supabase/content_ai_down.sql`; tests in `supabase/tests/content_ai.sql`.

### Switching it on (one time, done by the owner)

1. Create an API key at https://platform.claude.com (Settings, API keys). Each request costs a little; set a monthly
   spend limit there.
2. In Supabase: Project settings, Edge Functions, Secrets, add `ANTHROPIC_API_KEY` with the key. Never put it in a
   `VITE_` variable, `.env.local` or the code.
3. That's it: the next request uses it. Until then the app says "AI drafting isn't switched on yet".

## The database (`supabase/content.sql`, part 16)

One table, `content_items`, with the fields above. Checks keep the stage, platform and format to their lists, a time
only with a day, links to `http(s)://`, and results at 0 or more. A trigger (`private.content_guard`) trims text,
sets `posted_on` when an item becomes Posted (the typed day, else its planned day, else today) and clears it if it moves
back, keeps `updated_at`, and caps items at 5,000 per person. Row-level security: own rows only; a linked goal must be
the user's own; deleting the goal keeps the item and clears the link. Column grants limit what can be written.

- Undo: `supabase/content_down.sql`.
- Tests: `supabase/tests/content.sql` (C1–C6: trimming and defaults, the shape rules, the posted day, another person sees
  and changes nothing, the goal link, anonymous visitors refused). They run in a transaction and roll back.

If the table is missing, Daylo still loads and the planner says it can't load yet.

## Checked

- `npm test`: stages, late and upcoming, caption limits and hashtags, engagement and results, posts per week,
  repurposing, theme suggestions, short numbers, and posts on the calendar.
- Database tests C1–C6 on the live project (rolled back), the down script (rolled back), then the migration applied.
- In the browser with sample data (56 checks): the Dashboard card opening an item, the board and dragging, quick ideas,
  writing with the caption meter and script timer, the title and link checks, posting and adding results (with
  "2,000" typed with a comma), repurposing, deleting, the platform filter, the month calendar and planning on a day,
  results for 30 and 90 days, the Daylo Calendar filter and opening a post from it, 360px and 768px widths, and dark mode.

## Not built yet

- Reminders before a post is due (the Dashboard card and Calendar show them; there is no push yet).
- Attaching images or video files to an item.
- Reading results from the networks automatically (on purpose: Daylo does not connect to your accounts).
