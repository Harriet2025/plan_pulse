import { useState } from 'react';
import { Check, Lightbulb, PenLine, X } from 'lucide-react';
import * as api from '../../api';
import { useApp } from '../../context/AppContext';
import { FORMATS, PLATFORMS, formatOf, platformOf } from '../../lib/content';
import { cn } from '../../lib/utils';
import Dialog, { labelCls } from '../projects/Dialog';

// Drafting with AI in the content planner. The words come from Claude through the content-ai Edge Function
// (supabase/functions/content-ai): the API key stays on the server, and nothing is saved until the person picks a
// draft. If the key isn't set up yet, these say so instead of failing.

const NOT_ON = 'AI drafting isn\u2019t switched on yet. It needs an Anthropic API key saved in Supabase (see docs/content.md).';
const brief = (platform, format) => {
  const p = platformOf(platform);
  return { platform: p.label, limit: p.limit, tags: p.tags, format: formatOf(format).label };
};
/** Hook and script together, the way the script box holds them. */
export const scriptOf = (d) => [d.hook && `Hook: ${d.hook}`, d.script].filter(Boolean).join('\n\n');

function DraftCard({ d, action, done, onUse }) {
  return (
    <article className="rounded-2xl border border-oat bg-ivory p-3" aria-label={d.title}>
      <h4 className="text-sm font-extrabold text-charcoal">{d.title}</h4>
      {d.hook && <p className="mt-1 text-xs font-semibold text-rust-dark">{d.hook}</p>}
      {d.script && <p className="mt-1.5 whitespace-pre-line text-xs text-charcoal">{d.script}</p>}
      {d.caption && <p className="mt-2 whitespace-pre-line border-t border-oat pt-2 text-xs text-muted">{d.caption}</p>}
      {d.hashtags && <p className="mt-1 text-xs font-semibold text-muted">{d.hashtags}</p>}
      <button type="button" onClick={onUse} disabled={done}
        className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-rust px-3 py-1.5 text-xs font-extrabold text-white hover:bg-rust-strong disabled:bg-success disabled:opacity-100">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />{done ? 'Added' : action}
      </button>
    </article>
  );
}

/** "Ideas with AI": describe what to post about and get a few ideas to add to the Ideas column. */
export function AiIdeas({ platform: startPlatform = 'INSTAGRAM', onClose }) {
  const { createContent } = useApp();
  const [f, setF] = useState({ topic: '', platform: startPlatform, format: 'REEL', audience: '', tone: '', count: '3' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [list, setList] = useState(null);
  const [added, setAdded] = useState(new Set());
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const ask = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!f.topic.trim()) { setError('Say what the posts should be about.'); return; }
    setBusy(true); setError('');
    try {
      const r = await api.contentAi({ mode: 'ideas', topic: f.topic, audience: f.audience, tone: f.tone, count: Number(f.count), ...brief(f.platform, f.format) });
      setList(r.ideas ?? []); setAdded(new Set());
    } catch (err) { setError(err.notConfigured ? NOT_ON : err.message); }
    setBusy(false);
  };
  const add = async (d, i) => {
    const ok = await createContent({ title: d.title.slice(0, 200), stage: 'IDEA', platform: f.platform, format: f.format, script: scriptOf(d), caption: d.caption, hashtags: d.hashtags }, 'Idea saved.');
    if (ok) setAdded((s) => new Set(s).add(i));
  };

  return (
    <Dialog title="Ideas with AI" onClose={onClose} onSubmit={ask} wide>
      <p className="mt-1 text-xs text-muted">Describe what you want to post about. Claude suggests ideas with a hook, script, caption and hashtags. Add the ones you like; nothing is saved until you do.</p>
      <label className={cn(labelCls, 'mt-3')}>What about?
        <textarea className="field mt-1 min-h-[64px] text-sm" value={f.topic} onChange={set('topic')} maxLength={500} autoFocus
          placeholder="My small catering business: busy Christmas orders, behind the scenes in the kitchen" />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className={labelCls}>Platform
          <select className="field mt-1 !py-1.5" value={f.platform} onChange={set('platform')}>{PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        </label>
        <label className={labelCls}>Format
          <select className="field mt-1 !py-1.5" value={f.format} onChange={set('format')}>{FORMATS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        </label>
        <label className={labelCls}>How many
          <select className="field mt-1 !py-1.5" value={f.count} onChange={set('count')}>{['1', '2', '3', '4', '5'].map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </label>
        <label className={labelCls}>Tone (optional)
          <input className="field mt-1 !py-1.5" value={f.tone} onChange={set('tone')} maxLength={60} placeholder="Warm, funny" />
        </label>
      </div>
      <label className={cn(labelCls, 'mt-3')}>Who it's for (optional)
        <input className="field mt-1 !py-1.5" value={f.audience} onChange={set('audience')} maxLength={120} placeholder="Working mums in Accra" />
      </label>
      {error && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{error}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-60">
          <Lightbulb className="h-4 w-4" aria-hidden="true" />{busy ? 'Thinking…' : list ? 'Get new ideas' : 'Get ideas'}
        </button>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">Close</button>
      </div>
      {list && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2" aria-live="polite">
          {!list.length && <p className="text-sm text-muted">No ideas came back. Try describing it differently.</p>}
          {list.map((d, i) => <DraftCard key={`${i}-${d.title}`} d={d} action="Add to Ideas" done={added.has(i)} onUse={() => add(d, i)} />)}
        </div>
      )}
    </Dialog>
  );
}

/** "Draft with AI" in the post editor: one finished draft of what is there so far, shown before anything changes. */
export function AiDraft({ f, onUse }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(null);
  const ask = async () => {
    if (busy) return;
    if (!f.title.trim() && !f.notes.trim() && !f.script.trim() && !f.caption.trim()) { setError('Give the post a title or some notes first.'); return; }
    setBusy(true); setError('');
    try {
      const r = await api.contentAi({ mode: 'draft', title: f.title, topic: f.notes, script: f.script, caption: f.caption, pillar: f.pillar, ...brief(f.platform, f.format) });
      setDraft(r.ideas?.[0] ?? null);
      if (!r.ideas?.length) setError('No draft came back. Try again.');
    } catch (err) { setError(err.notConfigured ? NOT_ON : err.message); }
    setBusy(false);
  };
  return (
    <div className="mt-3">
      <button type="button" onClick={ask} disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-lg border border-oat bg-ivory px-3 py-1.5 text-xs font-bold text-charcoal hover:border-rust disabled:opacity-60">
        <PenLine className="h-3.5 w-3.5 text-rust-dark" aria-hidden="true" />{busy ? 'Writing…' : draft ? 'Try another draft' : 'Draft with AI'}
      </button>
      <span className="ml-2 text-[11px] text-muted">Writes the script, caption and hashtags from your title and notes.</span>
      {error && <p className="mt-2 text-xs font-semibold text-danger" role="alert">{error}</p>}
      {draft && (
        <div className="relative mt-2">
          <button type="button" onClick={() => setDraft(null)} aria-label="Discard the draft" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-oat/60 hover:text-charcoal"><X className="h-4 w-4" aria-hidden="true" /></button>
          <DraftCard d={draft} action="Use this draft" done={false} onUse={() => { onUse(draft); setDraft(null); }} />
        </div>
      )}
    </div>
  );
}
