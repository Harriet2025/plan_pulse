import { useState } from 'react';
import { Copy, Repeat2, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FORMATS, PLATFORMS, STAGES, STAT_KEYS, captionCheck, engagement, pillarChoices, platformOf, repurpose } from '../../lib/content';
import { cn } from '../../lib/utils';
import { TwoTapButton } from '../ui';
import Dialog, { labelCls } from '../projects/Dialog';
import { AiDraft, scriptOf } from './ContentAi';

const STAT_LABELS = { views: 'Views', likes: 'Likes', comments: 'Comments', shares: 'Shares', saves: 'Saves' };
const num = (v) => (String(v ?? '').trim() === '' ? null : Number(String(v).replace(/[,\s]/g, '')));
const words = (t) => (String(t ?? '').trim().match(/\S+/g) ?? []).length;

/**
 * One piece of content: new (start = { stage, date, platform }) or existing (item). Everything is saved with Save,
 * except the stage buttons on an existing item, which move it at once.
 */
export default function ContentSheet({ item, start = {}, onClose }) {
  const { content, goals, createContent, updateContent, deleteContent, toast } = useApp();
  const live = item ? (content ?? []).find((c) => c.id === item.id) ?? item : null;
  const [f, setF] = useState(() => ({
    title: live?.title ?? start.title ?? '', stage: live?.stage ?? start.stage ?? 'IDEA', platform: live?.platform ?? start.platform ?? 'INSTAGRAM',
    format: live?.format ?? start.format ?? 'POST', date: live?.date ?? start.date ?? '', time: live?.time ?? '', pillar: live?.pillar ?? '',
    script: live?.script ?? '', caption: live?.caption ?? '', hashtags: live?.hashtags ?? '', notes: live?.notes ?? '', link: live?.link ?? '',
    goalId: live?.goalId ? String(live.goalId) : '', postedOn: live?.postedOn ?? '',
    ...Object.fromEntries(STAT_KEYS.map((k) => [k, live?.[k] == null ? '' : String(live[k])])),
  }));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [again, setAgain] = useState(false);   // the repurpose menu
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const fits = captionCheck(f.platform, f.caption, f.hashtags);
  const linkable = goals.filter((g) => g.status === 'ACTIVE' || String(g.id) === f.goalId);
  const pillars = pillarChoices(content ?? []);
  const problem = !f.title.trim() ? 'Give it a title.' : f.time && !f.date ? 'Choose a day for the time.' : f.link.trim() && !/^https?:\/\//i.test(f.link.trim()) ? 'The link should start with https://'
    : f.stage === 'POSTED' && STAT_KEYS.some((k) => { const n = num(f[k]); return n !== null && !(Number.isInteger(n) && n >= 0); }) ? 'Results must be whole numbers, 0 or more.' : '';
  const eng = engagement(Object.fromEntries(STAT_KEYS.map((k) => [k, num(f[k])])));
  const spoken = Math.max(1, Math.round((words(f.script) / 150) * 60));   // about 150 words a minute out loud

  const fields = () => {
    const out = { ...f, goalId: f.goalId || null };
    if (f.stage !== 'POSTED') { delete out.postedOn; for (const k of STAT_KEYS) delete out[k]; delete out.link; } else for (const k of STAT_KEYS) out[k] = num(f[k]);
    return out;
  };
  const save = async (e) => {
    e.preventDefault();
    setTried(true);
    if (problem || busy) return;
    setBusy(true);
    const ok = live ? await updateContent(live.id, fields()) : await createContent(fields(), f.stage === 'IDEA' ? 'Idea saved.' : 'Added to your plan.');
    setBusy(false);
    if (ok) onClose();
  };
  const moveTo = async (stage) => {
    setF((x) => ({ ...x, stage }));
    if (live) await updateContent(live.id, { stage }, stage === 'POSTED' ? 'Posted! Add how it did when the numbers come in.' : `Moved to ${STAGES.find((s) => s.id === stage).label}.`);
  };
  const copyCaption = async () => {
    const text = [f.caption, f.hashtags].filter((x) => x.trim()).join('\n\n');
    try { await navigator.clipboard.writeText(text); toast('Caption copied.'); } catch { toast('Copying is blocked here. Select the caption and copy it.'); }
  };
  const makeCopy = async (platform) => {
    setAgain(false);
    if (await createContent(repurpose({ ...(live ?? {}), ...f, goalId: f.goalId || null }, platform), `Copy made for ${platformOf(platform).label}, in Writing.`)) onClose();
  };

  return (
    <Dialog title={live ? 'Content' : 'New content'} onClose={onClose} onSubmit={save} wide>
      <label className={cn(labelCls, 'mt-3')}>Title
        <input className="field mt-1" value={f.title} onChange={set('title')} maxLength={200} placeholder="How I cook jollof for 20 people" autoFocus={!live} />
      </label>

      <fieldset className="mt-3">
        <legend className={labelCls}>Where it is</legend>
        <div className="mt-1 grid grid-cols-5 gap-1 rounded-xl border border-oat bg-ivory p-1">
          {STAGES.map((s) => (
            <button key={s.id} type="button" aria-pressed={f.stage === s.id} onClick={() => moveTo(s.id)}
              className={cn('min-h-[36px] rounded-lg px-1 text-xs font-bold transition-colors', f.stage === s.id ? (s.id === 'POSTED' ? 'bg-success text-white' : 'bg-rust text-white') : 'text-charcoal hover:bg-panel')}>
              {s.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className={labelCls}>Platform
          <select className="field mt-1 !py-1.5" value={f.platform} onChange={set('platform')}>{PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        </label>
        <label className={labelCls}>Format
          <select className="field mt-1 !py-1.5" value={f.format} onChange={set('format')}>{FORMATS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        </label>
        <label className={labelCls}>Post on
          <input type="date" className="field mt-1 !py-1.5" value={f.date} onChange={set('date')} />
        </label>
        <label className={labelCls}>At (optional)
          <input type="time" className="field mt-1 !py-1.5" value={f.time} onChange={set('time')} disabled={!f.date} />
        </label>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className={labelCls}>Theme (pillar)
          <input className="field mt-1 !py-1.5" value={f.pillar} onChange={set('pillar')} maxLength={40} list="contentPillars" placeholder="Behind the scenes" />
          <datalist id="contentPillars">{pillars.map((p) => <option key={p} value={p} />)}</datalist>
        </label>
        <label className={labelCls}>Part of a goal or project (optional)
          <select className="field mt-1 !py-1.5" value={f.goalId} onChange={set('goalId')}>
            <option value="">Not tied to one</option>
            {linkable.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </label>
      </div>

      <AiDraft f={f} onUse={(d) => setF((x) => ({ ...x, title: x.title.trim() ? x.title : d.title.slice(0, 200), script: scriptOf(d), caption: d.caption, hashtags: d.hashtags }))} />

      <label className={cn(labelCls, 'mt-3')}>Script or outline
        <textarea className="field mt-1 min-h-[110px] text-sm" value={f.script} onChange={set('script')} maxLength={20000}
          placeholder={'Hook: the first 3 seconds\nPoint 1…\nCall to action: order on WhatsApp'} />
        {words(f.script) > 0 && <span className="mt-1 block font-normal">{words(f.script)} words · about {spoken < 60 ? `${spoken} seconds` : `${Math.round(spoken / 6) / 10} minutes`} out loud</span>}
      </label>

      <label className={cn(labelCls, 'mt-3')}>Caption
        <textarea className="field mt-1 min-h-[80px] text-sm" value={f.caption} onChange={set('caption')} maxLength={5000} />
      </label>
      <label className={cn(labelCls, 'mt-2')}>Hashtags
        <input className="field mt-1 !py-1.5 text-sm" value={f.hashtags} onChange={set('hashtags')} maxLength={1000} placeholder="#accra #ghanafood" />
      </label>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted" aria-live="polite">
        <span className={cn(fits.over && 'font-bold text-danger')}>{fits.length}{fits.limit ? ` / ${fits.limit.toLocaleString('en')}` : ''} characters{fits.over ? `: too long for ${platformOf(f.platform).label}` : ''}</span>
        {fits.tags > 0 && <span className={cn(fits.tagsOver && 'font-bold text-danger')}>{fits.tags} hashtag{fits.tags === 1 ? '' : 's'}{fits.tagLimit ? ` / ${fits.tagLimit}` : ''}</span>}
        {(f.caption.trim() || f.hashtags.trim()) && (
          <button type="button" onClick={copyCaption} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold text-rust-dark hover:bg-rust/10"><Copy className="h-3 w-3" aria-hidden="true" />Copy caption</button>
        )}
      </p>

      <label className={cn(labelCls, 'mt-3')}>Notes
        <textarea className="field mt-1 min-h-[60px] text-sm" value={f.notes} onChange={set('notes')} maxLength={5000} placeholder="Shots to get, props, who to tag…" />
      </label>

      {f.stage === 'POSTED' && (
        <fieldset className="mt-4 rounded-2xl border border-oat bg-ivory p-3">
          <legend className="px-1 text-xs font-extrabold text-charcoal">How it did</legend>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <label className={labelCls}>Link to the post
              <input className="field mt-1 !py-1.5 text-sm" type="url" value={f.link} onChange={set('link')} maxLength={500} placeholder="https://" />
            </label>
            <label className={labelCls}>Posted on
              <input type="date" className="field mt-1 !py-1.5" value={f.postedOn} onChange={set('postedOn')} />
            </label>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {STAT_KEYS.map((k) => (
              <label key={k} className={labelCls}>{STAT_LABELS[k]}
                <input className="field mt-1 !py-1.5 text-sm tabular-nums" inputMode="numeric" value={f[k]} onChange={set(k)} placeholder="0" />
              </label>
            ))}
          </div>
          {eng !== null && Number.isFinite(eng) && (
            <p className="mt-2 text-xs text-muted">Engagement: <span className="font-bold text-charcoal">{eng}%</span> of views liked, commented, shared or saved.</p>
          )}
          <p className="mt-1 text-[11px] text-muted">Type the numbers from the app's insights. Daylo never connects to your accounts.</p>
        </fieldset>
      )}

      {tried && problem && <p className="mt-3 text-xs font-semibold text-danger" role="alert">{problem}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="rounded-lg bg-rust px-4 py-2 text-sm font-extrabold text-white hover:bg-rust-strong disabled:opacity-50">{live ? 'Save' : 'Add'}</button>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">Cancel</button>
        {f.title.trim() && (
          <div className="relative">
            <button type="button" onClick={() => setAgain((a) => !a)} aria-expanded={again} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-muted hover:bg-oat/60 hover:text-charcoal">
              <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />Repurpose
            </button>
            {again && (
              <div className="absolute bottom-full left-0 z-10 mb-1 w-48 rounded-xl border border-oat bg-soft p-1 shadow-lg" role="group" aria-label="Make a copy for">
                <p className="px-2 py-1 text-[11px] font-semibold text-muted">Make a copy for…</p>
                {PLATFORMS.filter((p) => p.id !== f.platform).map((p) => (
                  <button key={p.id} type="button" onClick={() => makeCopy(p.id)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-charcoal hover:bg-panel">
                    <span className="h-2 w-2 rounded-full" style={{ background: p.color }} aria-hidden="true" />{p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {live && (
          <TwoTapButton icon={Trash2} label="Delete" confirmText="Tap again to delete" onConfirm={async () => { if (await deleteContent(live.id)) onClose(); }}
            className="ml-auto rounded-lg px-2.5 py-2 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger">Delete</TwoTapButton>
        )}
      </div>
    </Dialog>
  );
}
