// The content planner: posts, videos and articles on their way from an idea to posted (supabase/content.sql).
// Daylo never connects to the social networks: dates, words and results are kept here, typed in by the user.

export const STAGES = [
  { id: 'IDEA', label: 'Ideas', one: 'Idea' },
  { id: 'SCRIPT', label: 'Writing', one: 'Writing' },
  { id: 'MAKING', label: 'Making', one: 'Making' },
  { id: 'READY', label: 'Ready', one: 'Ready to post' },
  { id: 'POSTED', label: 'Posted', one: 'Posted' },
];

// Caption limits are each network's published maximum; tags is the most hashtags it accepts (null = no set limit)
export const PLATFORMS = [
  { id: 'INSTAGRAM', label: 'Instagram', color: '#C13584', limit: 2200, tags: 30 },
  { id: 'TIKTOK', label: 'TikTok', color: '#111827', limit: 4000, tags: null },
  { id: 'YOUTUBE', label: 'YouTube', color: '#DC2626', limit: 5000, tags: 15 },
  { id: 'FACEBOOK', label: 'Facebook', color: '#1877F2', limit: null, tags: null },
  { id: 'X', label: 'X', color: '#374151', limit: 280, tags: null },
  { id: 'LINKEDIN', label: 'LinkedIn', color: '#0A66C2', limit: 3000, tags: null },
  { id: 'WHATSAPP', label: 'WhatsApp', color: '#16A34A', limit: 700, tags: null },
  { id: 'BLOG', label: 'Blog', color: '#B45309', limit: null, tags: null },
  { id: 'PODCAST', label: 'Podcast', color: '#7C3AED', limit: null, tags: null },
  { id: 'OTHER', label: 'Other', color: '#64748B', limit: null, tags: null },
];
export const FORMATS = [
  { id: 'POST', label: 'Post' }, { id: 'REEL', label: 'Reel' }, { id: 'VIDEO', label: 'Video' }, { id: 'SHORT', label: 'Short' },
  { id: 'STORY', label: 'Story' }, { id: 'CAROUSEL', label: 'Carousel' }, { id: 'THREAD', label: 'Thread' }, { id: 'ARTICLE', label: 'Article' },
  { id: 'LIVE', label: 'Live' }, { id: 'EPISODE', label: 'Episode' }, { id: 'OTHER', label: 'Other' },
];
export const PILLAR_IDEAS = ['Behind the scenes', 'How-to', 'Customer stories', 'Offers', 'Day in my life', 'Tips', 'Questions & answers', 'Faith', 'Study with me'];
export const STAT_KEYS = ['views', 'likes', 'comments', 'shares', 'saves'];

export const platformOf = (id) => PLATFORMS.find((p) => p.id === id) ?? PLATFORMS.at(-1);
export const formatOf = (id) => FORMATS.find((f) => f.id === id) ?? FORMATS.at(-1);
export const stageOf = (id) => STAGES.find((s) => s.id === id) ?? STAGES[0];

/** Items in each stage, in order: planned ones by day (undated last), then newest. */
export function byStage(items) {
  const out = Object.fromEntries(STAGES.map((s) => [s.id, []]));
  for (const it of items) (out[it.stage] ?? out.IDEA).push(it);
  for (const s of STAGES) out[s.id].sort(s.id === 'POSTED' ? byPostedDesc : byDate);
  return out;
}
const byDate = (a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || (a.time ?? '').localeCompare(b.time ?? '') || b.id - a.id;
const byPostedDesc = (a, b) => (b.postedOn ?? b.date ?? '').localeCompare(a.postedOn ?? a.date ?? '') || b.id - a.id;

/** Not posted, with a day before today. */
export const isLate = (it, today) => it.stage !== 'POSTED' && !!it.date && it.date < today;

/** What is coming up: late ones first, then the next `days` days, not yet posted. */
export function upcoming(items, today, days = 7) {
  const end = addDaysKey(today, days - 1);
  const late = items.filter((it) => isLate(it, today)).sort(byDate);
  const soon = items.filter((it) => it.stage !== 'POSTED' && it.date && it.date >= today && it.date <= end).sort(byDate);
  return { late, soon };
}

/** Items planned (or posted) on a day. */
export const onDay = (items, key) => items.filter((it) => (it.stage === 'POSTED' ? (it.postedOn ?? it.date) : it.date) === key).sort(byDate);

/** Hashtags in a string, as written: ['#jollof', '#accra']. */
export const parseTags = (text) => String(text ?? '').match(/#[\p{L}\p{N}_]+/gu) ?? [];

/** How a caption fits its platform: { length, limit, over, tags, tagLimit, tagsOver }. Hashtags count towards the length. */
export function captionCheck(platform, caption, hashtags) {
  const p = platformOf(platform);
  const text = [caption, hashtags].filter((x) => String(x ?? '').trim()).join('\n\n');
  const length = [...text].length;
  const tags = new Set([...parseTags(caption), ...parseTags(hashtags)].map((t) => t.toLowerCase())).size;
  return { length, limit: p.limit, over: p.limit !== null && length > p.limit, tags, tagLimit: p.tags, tagsOver: p.tags !== null && tags > p.tags };
}

/** Likes, comments, shares and saves per view, as a percentage with one decimal (null without views). */
export function engagement(it) {
  if (!it.views) return null;
  const acts = (it.likes ?? 0) + (it.comments ?? 0) + (it.shares ?? 0) + (it.saves ?? 0);
  return Math.round((acts / it.views) * 1000) / 10;
}

/**
 * How posted items did between two days (inclusive): { count, totals, byPlatform, byPillar, top }.
 * top: up to 5 with the most views (then engagement).
 */
export function results(items, from, to) {
  const posted = items.filter((it) => it.stage === 'POSTED' && (it.postedOn ?? it.date ?? '') >= from && (it.postedOn ?? it.date ?? '') <= to);
  const totals = Object.fromEntries(STAT_KEYS.map((k) => [k, posted.reduce((s, it) => s + (it[k] ?? 0), 0)]));
  const group = (key) => {
    const m = new Map();
    for (const it of posted) {
      const k = it[key] ?? 'None';
      const g = m.get(k) ?? { key: k, count: 0, views: 0 };
      g.count += 1; g.views += it.views ?? 0;
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.count - a.count || b.views - a.views || String(a.key).localeCompare(String(b.key)));
  };
  const top = [...posted].filter((it) => it.views).sort((a, b) => b.views - a.views || (engagement(b) ?? 0) - (engagement(a) ?? 0)).slice(0, 5);
  return { count: posted.length, totals, byPlatform: group('platform'), byPillar: group('pillar'), top };
}

/** Posts per week for the last n weeks up to the week holding `today` (Monday-first), oldest first: [{ monday, count }]. */
export function weeklyRhythm(items, today, n = 8) {
  const thisMonday = mondayOf(today);
  const weeks = Array.from({ length: n }, (_, i) => ({ monday: addDaysKey(thisMonday, -7 * (n - 1 - i)), count: 0 }));
  for (const it of items) {
    if (it.stage !== 'POSTED') continue;
    const m = mondayOf(it.postedOn ?? it.date ?? '');
    const w = weeks.find((x) => x.monday === m);
    if (w) w.count += 1;
  }
  return weeks;
}

/** Fields for a copy of an item made for another platform: back to Writing, same words, no date or results. */
export function repurpose(it, platform) {
  const fits = { INSTAGRAM: 'REEL', TIKTOK: 'VIDEO', YOUTUBE: 'SHORT', X: 'THREAD', LINKEDIN: 'POST', FACEBOOK: 'POST', BLOG: 'ARTICLE', PODCAST: 'EPISODE', WHATSAPP: 'STORY' };
  return {
    title: it.title, stage: 'SCRIPT', platform, format: fits[platform] ?? it.format, pillar: it.pillar, script: it.script,
    caption: it.caption, hashtags: it.hashtags, notes: it.notes, goalId: it.goalId,
  };
}

/** Pillars the user has used (most used first), then the suggestions. */
export function pillarChoices(items) {
  const count = new Map();
  for (const it of items) if (it.pillar) count.set(it.pillar, (count.get(it.pillar) ?? 0) + 1);
  const mine = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  const seen = new Set(mine.map((p) => p.toLowerCase()));
  return [...mine, ...PILLAR_IDEAS.filter((p) => !seen.has(p.toLowerCase()))];
}

/** "1.2K", "3.4M": short numbers for results. */
export function shortNumber(n) {
  if (n === null || n === undefined) return '—';
  if (n < 1000) return String(n);
  if (n < 1e6) return `${Math.round(n / 100) / 10}K`.replace('.0K', 'K');
  return `${Math.round(n / 1e5) / 10}M`.replace('.0M', 'M');
}

// ---- small date helpers on 'YYYY-MM-DD' keys
const parse = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDaysKey = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
export const mondayOf = (k) => (/^\d{4}-\d{2}-\d{2}$/.test(k) ? addDaysKey(k, -((parse(k).getDay() + 6) % 7)) : '');
