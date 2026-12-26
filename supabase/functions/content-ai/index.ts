// Content ideas, scripts, captions and hashtags drafted by Claude for the content planner.
//
// The browser sends its Supabase session and a short brief. This function checks the person is signed in, limits how
// often they can ask, calls the Claude API with the key kept as the Edge Function secret ANTHROPIC_API_KEY (never in
// the browser), and returns drafts as JSON. Nothing is saved here: the person picks a draft and the app saves it.
// Without the secret it answers { configured: false } so the app can say AI isn't switched on yet.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const KEY = Deno.env.get('ANTHROPIC_API_KEY') ?? '';
const MODEL = 'claude-opus-5-6';
const PER_HOUR = 20;   // drafts one person can ask for in an hour

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const clip = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);

const SYSTEM = `You help a creator in Ghana and West Africa plan social media content in Daylo, a personal planner.
Write in plain, warm, natural English that sounds like a real person, not marketing copy. Keep local context when it fits.
Respect each platform's caption limit and hashtag limit given in the brief. Hashtags start with # and have no spaces.
Never invent facts, prices, statistics, testimonials or people's names. If the brief is thin, keep the drafts general.`;

const IDEA = {
  type: 'object', additionalProperties: false,
  required: ['title', 'hook', 'script', 'caption', 'hashtags'],
  properties: {
    title: { type: 'string', description: 'A short working title, at most 80 characters' },
    hook: { type: 'string', description: 'The opening line or first three seconds' },
    script: { type: 'string', description: 'What to say or show, as short lines; empty for a simple photo post' },
    caption: { type: 'string', description: 'The caption without hashtags' },
    hashtags: { type: 'string', description: 'Hashtags separated by spaces' },
  },
};
const SCHEMA = { type: 'object', additionalProperties: false, required: ['ideas'], properties: { ideas: { type: 'array', items: IDEA } } };

type Brief = { mode: string; topic: string; platform: string; limit: number | null; tags: number | null; format: string; pillar: string; audience: string; tone: string; title: string; script: string; caption: string; count: number };

function prompt(b: Brief): string {
  const where = `Platform: ${b.platform}. Format: ${b.format}.${b.limit ? ` Caption limit: ${b.limit} characters including hashtags.` : ''}${b.tags ? ` At most ${b.tags} hashtags.` : ''}`;
  const about = [b.pillar && `Content theme: ${b.pillar}.`, b.audience && `Audience: ${b.audience}.`, b.tone && `Tone: ${b.tone}.`].filter(Boolean).join(' ');
  if (b.mode === 'ideas') {
    return `${where} ${about}\nGive ${b.count} different post ideas about: ${b.topic || 'anything that suits this theme'}.\nFor each, write the title, hook, a short script, the caption and hashtags.`;
  }
  return `${where} ${about}\nWrite one finished draft for this post. Keep what the creator already wrote where it is good, and improve it.\n`
    + `Title: ${b.title || '(none)'}\nNotes or topic: ${b.topic || '(none)'}\nTheir script so far:\n${b.script || '(empty)'}\nTheir caption so far:\n${b.caption || '(empty)'}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405);
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
    const uid = auth.user?.id;
    if (!uid) return reply({ error: 'Please sign in to continue.' }, 401);

    const input = await req.json().catch(() => ({}));
    if (input.type === 'status') return reply({ configured: !!KEY });
    if (!KEY) return reply({ configured: false, error: 'AI drafting is not switched on yet.' }, 503);

    const b: Brief = {
      mode: input.mode === 'draft' ? 'draft' : 'ideas',
      topic: clip(input.topic, 500), platform: clip(input.platform, 30) || 'Instagram', format: clip(input.format, 30) || 'Post',
      limit: Number(input.limit) > 0 ? Math.min(10000, Number(input.limit)) : null, tags: Number(input.tags) > 0 ? Math.min(60, Number(input.tags)) : null,
      pillar: clip(input.pillar, 60), audience: clip(input.audience, 120), tone: clip(input.tone, 60),
      title: clip(input.title, 200), script: clip(input.script, 6000), caption: clip(input.caption, 5000),
      count: Math.max(1, Math.min(5, Number(input.count) || 3)),
    };
    if (b.mode === 'ideas' && !b.topic && !b.pillar) return reply({ error: 'Say what the posts should be about.' }, 400);
    if (b.mode === 'draft' && !b.topic && !b.title && !b.script && !b.caption) return reply({ error: 'Give the post a title or some notes first.' }, 400);

    // Rate limit: count this person's asks in the last hour (content_ai_log, supabase/content_ai.sql)
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count, error: countErr } = await db.from('content_ai_log').select('id', { count: 'exact', head: true }).eq('user_id', uid).gte('created_at', since);
    if (countErr) throw countErr;
    if ((count ?? 0) >= PER_HOUR) return reply({ error: `You've asked ${PER_HOUR} times this hour. Try again a little later.` }, 429);

    const client = new Anthropic({ apiKey: KEY });
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt(b) }],
    } as any);

    await db.from('content_ai_log').insert({ user_id: uid, mode: b.mode, input_tokens: msg.usage?.input_tokens ?? 0, output_tokens: msg.usage?.output_tokens ?? 0 });

    if (msg.stop_reason === 'refusal') return reply({ error: 'Claude could not help with that brief. Try wording it differently.' }, 422);
    if (msg.stop_reason !== 'end_turn') return reply({ error: 'The draft came back incomplete. Please try again.' }, 502);
    const text = [...msg.content].reverse().find((c: any) => c.type === 'text') as any;
    let ideas: unknown[] = [];
    try { ideas = JSON.parse(text?.text ?? '{}').ideas ?? []; } catch { return reply({ error: 'The draft came back incomplete. Please try again.' }, 502); }
    const clean = ideas.slice(0, 5).map((x: any) => ({
      title: clip(x?.title, 200), hook: clip(x?.hook, 400), script: clip(x?.script, 6000), caption: clip(x?.caption, 5000), hashtags: clip(x?.hashtags, 1000),
    }));
    return reply({ configured: true, ideas: clean });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return reply({ error: 'The AI key is not valid. Check ANTHROPIC_API_KEY in Supabase.' }, 502);
    if (e instanceof Anthropic.RateLimitError) return reply({ error: 'AI is busy right now. Try again in a minute.' }, 429);
    if (e instanceof Anthropic.APIError) return reply({ error: 'AI could not answer just now. Try again shortly.' }, 502);
    console.error(e);
    return reply({ error: 'Something went wrong. Try again.' }, 500);
  }
});
