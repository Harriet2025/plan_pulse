import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChartNoAxesColumn, ChevronLeft, ChevronRight, Clapperboard, Lightbulb, Plus, SquareKanban } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PLATFORMS, STAGES, addDaysKey, byStage, engagement, formatOf, isLate, onDay, platformOf, results, shortNumber, upcoming, weeklyRhythm,
} from '../../lib/content';
import { monthWeeks } from '../../lib/calendar';
import { cn, localDate } from '../../lib/utils';
import { InfoTip, cardShadow, heroStyle } from '../ui';
import ContentSheet from './ContentSheet';
import { AiIdeas } from './ContentAi';

// The content planner (supabase/content.sql): ideas, scripts and posts moving from an idea to posted, on a board and
// a calendar, with how each post did. Daylo never connects to the social networks.

const TAB_KEY = 'auragoal.content.tab';
const TABS = [
  { id: 'board', label: 'Board', icon: SquareKanban },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'results', label: 'Results', icon: ChartNoAxesColumn },
];
const read = (k, ok, d) => { try { const v = localStorage.getItem(k); return ok.includes(v) ? v : d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } };
const tabCls = (on) => cn('inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-bold transition-colors sm:px-3 sm:text-sm', on ? 'bg-soft text-charcoal shadow-sm' : 'text-muted hover:text-charcoal');
const card = 'rounded-3xl border border-oat bg-soft p-5';
const shortDay = (k) => new Date(`${k}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export default function ContentView() {
  const { content, now, contentFocus, consumeContentFocus, createContent } = useApp();
  const today = localDate(now);
  const [tab, setTab] = useState(() => read(TAB_KEY, TABS.map((t) => t.id), 'board'));
  const [sheet, setSheet] = useState(null);   // { item } | { start }
  const [platform, setPlatform] = useState('all');
  const [idea, setIdea] = useState('');
  const [aiOpen, setAiOpen] = useState(false);

  // Opened from the Calendar or the Dashboard
  useEffect(() => {
    if (!contentFocus || !content) return;
    const it = content.find((c) => c.id === contentFocus.id);
    if (it) setSheet({ item: it });
    consumeContentFocus();
  }, [contentFocus, content, consumeContentFocus]);

  if (content === null) {
    return (
      <div className={cn(card, 'mx-auto max-w-xl text-center')} style={cardShadow}>
        <Clapperboard className="mx-auto h-8 w-8 text-rust" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-extrabold text-charcoal">The content planner isn't ready yet</h2>
        <p className="mt-1 text-sm text-muted">Daylo couldn't load it just now. Check your connection and reload the page.</p>
      </div>
    );
  }

  const shown = platform === 'all' ? content : content.filter((c) => c.platform === platform);
  const used = PLATFORMS.filter((p) => content.some((c) => c.platform === p.id));
  const { late, soon } = upcoming(content, today);
  const ready = content.filter((c) => c.stage === 'READY').length;
  const ideas = content.filter((c) => c.stage === 'IDEA').length;
  const go = (t) => { setTab(t); keep(TAB_KEY, t); };
  const addIdea = async (e) => {
    e.preventDefault();
    const title = idea.trim();
    if (!title) return;
    if (await createContent({ title, stage: 'IDEA', platform: platform === 'all' ? 'INSTAGRAM' : platform }, 'Idea saved.')) setIdea('');
  };

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-5">
      <section className="relative overflow-hidden rounded-3xl p-5 text-white md:p-6" style={heroStyle} aria-label="Content">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-white/70">Content</p>
            <h2 className="mt-1 flex items-center gap-1.5 font-display text-2xl font-extrabold">
              {!content.length ? 'Plan what you post' : soon.length ? `${soon.length} to post this week` : 'Nothing planned this week'}
              <InfoTip tone="light" label="What is the content planner?" text="Plan posts from idea to posted: write the script and caption, give each post a day, and note how it did." />
            </h2>
            <p className="mt-1 max-w-xl text-sm text-white/80">
              {!content.length
                ? 'Start with an idea below.'
                : [`${ideas} idea${ideas === 1 ? '' : 's'} waiting`, `${ready} ready to post`, late.length ? `${late.length} past its day` : null].filter(Boolean).join(' · ') + '.'}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" onClick={() => setSheet({ start: { stage: 'SCRIPT', date: today, platform: platform === 'all' ? 'INSTAGRAM' : platform } })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-soft px-4 py-2.5 text-sm font-extrabold text-rust-dark hover:bg-panel">
              <Plus className="h-4 w-4" aria-hidden="true" />Plan a post
            </button>
            <button type="button" onClick={() => setAiOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-white/25">
              <Lightbulb className="h-4 w-4" aria-hidden="true" />Ideas with AI
            </button>
          </div>
        </div>
        <form onSubmit={addIdea} className="mt-4 flex max-w-xl gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">New idea</span>
            <Lightbulb className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" aria-hidden="true" />
            <input value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={200} placeholder="Jot down an idea and press Enter"
              className="w-full rounded-xl border border-white/20 bg-white/10 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-white/60 focus:border-white/60 focus:outline-none" />
          </label>
          <button type="submit" disabled={!idea.trim()} className="shrink-0 rounded-xl bg-white/15 px-4 text-sm font-extrabold text-white hover:bg-white/25 disabled:opacity-50">Save idea</button>
        </form>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-oat bg-panel p-1 sm:flex sm:w-max" role="group" aria-label="Show">
          {TABS.map((t) => <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => go(t.id)} className={tabCls(tab === t.id)}><t.icon className="hidden h-4 w-4 sm:block" aria-hidden="true" />{t.label}</button>)}
        </div>
        {used.length > 1 && (
          <div className="flex flex-wrap gap-1" role="group" aria-label="Platform">
            {[{ id: 'all', label: 'All' }, ...used].map((p) => (
              <button key={p.id} type="button" aria-pressed={platform === p.id} onClick={() => setPlatform(p.id)}
                className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold', platform === p.id ? 'border-rust bg-rust/10 text-rust-dark' : 'border-oat bg-soft text-muted hover:text-charcoal')}>
                {p.color && <span className="h-2 w-2 rounded-full" style={{ background: p.color }} aria-hidden="true" />}{p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'board' && <Board items={shown} today={today} open={(item) => setSheet({ item })} />}
      {tab === 'calendar' && <MonthPlan items={shown} today={today} open={(item) => setSheet({ item })} add={(date) => setSheet({ start: { stage: 'SCRIPT', date, platform: platform === 'all' ? 'INSTAGRAM' : platform } })} />}
      {tab === 'results' && <Results items={shown} today={today} open={(item) => setSheet({ item })} />}

      {aiOpen && <AiIdeas platform={platform === 'all' ? 'INSTAGRAM' : platform} onClose={() => setAiOpen(false)} />}
      {sheet && <ContentSheet key={sheet.item?.id ?? 'new'} item={sheet.item} start={sheet.start} onClose={() => setSheet(null)} />}
    </div>
  );
}

function ItemCard({ it, today, open, draggable = false }) {
  const p = platformOf(it.platform);
  const late = isLate(it, today);
  const eng = engagement(it);
  return (
    <button type="button" onClick={() => open(it)} draggable={draggable}
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(it.id)); e.dataTransfer.effectAllowed = 'move'; }}
      className="block w-full rounded-2xl border border-oat bg-soft p-3 text-left transition-colors hover:border-rust" style={cardShadow}>
      <span className="flex items-center gap-1.5 text-[11px] font-bold text-muted">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden="true" />{p.label} · {formatOf(it.format).label}
      </span>
      <span className="mt-1 block break-words text-sm font-bold leading-snug text-charcoal">{it.title}</span>
      <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
        {it.stage === 'POSTED'
          ? <span>{it.views != null ? `${shortNumber(it.views)} views${eng !== null ? ` · ${eng}%` : ''}` : 'Add results'}</span>
          : it.date ? <span className={cn(late && 'font-bold text-danger')}>{late ? `Was due ${shortDay(it.date)}` : `${shortDay(it.date)}${it.time ? ` · ${it.time}` : ''}`}</span> : <span>No day yet</span>}
        {it.pillar && <span className="rounded-full bg-oat/70 px-1.5 py-0.5 text-[10px] font-semibold text-charcoal">{it.pillar}</span>}
      </span>
    </button>
  );
}

// ---- Board: drag a card to another column, or open it and tap where it is

function Board({ items, today, open }) {
  const { updateContent, content } = useApp();
  const cols = byStage(items);
  const [over, setOver] = useState(null);
  const [allPosted, setAllPosted] = useState(false);
  const drop = async (e, stage) => {
    e.preventDefault();
    setOver(null);
    const id = Number(e.dataTransfer.getData('text/plain'));
    const it = content.find((c) => c.id === id);
    if (it && it.stage !== stage) await updateContent(id, { stage }, stage === 'POSTED' ? 'Posted! Add how it did when the numbers come in.' : `Moved to ${STAGES.find((s) => s.id === stage).label}.`);
  };
  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid min-w-[1000px] grid-cols-5 gap-3">
        {STAGES.map((s) => {
          const list = s.id === 'POSTED' && !allPosted ? cols[s.id].slice(0, 8) : cols[s.id];
          return (
            <section key={s.id} aria-labelledby={`cs-${s.id}`} onDragOver={(e) => { e.preventDefault(); setOver(s.id); }} onDragLeave={() => setOver(null)} onDrop={(e) => drop(e, s.id)}
              className={cn('flex min-h-[200px] flex-col rounded-3xl border bg-panel/60 p-2.5 transition-colors', over === s.id ? 'border-rust bg-rust/5' : 'border-oat')}>
              <h3 id={`cs-${s.id}`} className="flex items-center justify-between px-1 pb-2 text-xs font-extrabold uppercase tracking-wider text-muted">
                {s.label}<span className="rounded-full bg-oat px-2 py-0.5 text-[11px] tabular-nums text-charcoal">{cols[s.id].length}</span>
              </h3>
              <ul className="grid gap-2">{list.map((it) => <li key={it.id}><ItemCard it={it} today={today} open={open} draggable /></li>)}</ul>
              {!cols[s.id].length && <p className="px-1 py-6 text-center text-xs text-faint">{s.id === 'IDEA' ? 'Ideas you jot down land here.' : 'Drag a card here.'}</p>}
              {s.id === 'POSTED' && cols.POSTED.length > 8 && (
                <button type="button" onClick={() => setAllPosted((a) => !a)} className="mt-2 text-xs font-bold text-muted hover:text-charcoal">{allPosted ? 'Show fewer' : `Show all ${cols.POSTED.length}`}</button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

// ---- Calendar: a month of posts; click a day to plan one there

function MonthPlan({ items, today, open, add }) {
  const [anchor, setAnchor] = useState(() => { const [y, m] = today.split('-').map(Number); return { y, m: m - 1 }; });
  const weeks = monthWeeks(anchor.y, anchor.m);
  const shift = (n) => setAnchor(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const title = new Date(anchor.y, anchor.m, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const undated = items.filter((c) => !c.date && c.stage !== 'POSTED' && c.stage !== 'IDEA');
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
      <section className={card} style={cardShadow} aria-labelledby="cmonthH">
        <div className="flex items-center justify-between gap-2">
          <h3 id="cmonthH" className="text-base font-extrabold text-charcoal">{title}</h3>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-oat/60 hover:text-charcoal"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" onClick={() => { const [y, m] = today.split('-').map(Number); setAnchor({ y, m: m - 1 }); }} className="rounded-lg px-2 py-1 text-xs font-bold text-rust-dark hover:bg-rust/10">Today</button>
            <button type="button" onClick={() => shift(1)} aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-oat/60 hover:text-charcoal"><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-7 text-center text-[11px] font-bold uppercase tracking-wider text-muted" aria-hidden="true">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="py-1">{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-oat bg-oat">
          {weeks.flat().map((d) => {
            const key = localDate(d);
            const inMonth = d.getMonth() === anchor.m;
            const list = onDay(items, key);
            return (
              <div key={key} className={cn('flex min-h-[88px] min-w-0 flex-col gap-1 p-1 sm:min-h-[104px] sm:p-1.5', inMonth ? 'bg-soft' : 'bg-panel/70')}>
                <button type="button" onClick={() => add(key)} aria-label={`Plan a post on ${shortDay(key)}`}
                  className={cn('group flex items-center justify-between rounded-md px-1 text-left text-xs font-bold', key === today ? 'text-rust-dark' : inMonth ? 'text-charcoal' : 'text-faint')}>
                  <span className={cn(key === today && 'grid h-5 w-5 place-items-center rounded-full bg-rust text-white')}>{d.getDate()}</span>
                  <Plus className="h-3 w-3 opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60" aria-hidden="true" />
                </button>
                {list.slice(0, 3).map((it) => {
                  const p = platformOf(it.platform);
                  return (
                    <button key={it.id} type="button" onClick={() => open(it)} title={it.title}
                      className={cn('truncate rounded-md border-l-[3px] px-1 py-0.5 text-left text-[11px] font-semibold', it.stage === 'POSTED' ? 'text-muted line-through decoration-1' : isLate(it, today) ? 'text-danger' : 'text-charcoal')}
                      style={{ borderLeftColor: p.color, background: `${p.color}18` }}>
                      {it.time && <span className="mr-1 tabular-nums">{it.time}</span>}{it.title}
                    </button>
                  );
                })}
                {list.length > 3 && <span className="px-1 text-[10px] font-semibold text-muted">+{list.length - 3} more</span>}
              </div>
            );
          })}
        </div>
      </section>
      <aside className={card} style={cardShadow} aria-labelledby="undatedH">
        <h3 id="undatedH" className="text-sm font-extrabold text-charcoal">Needs a day</h3>
        <p className="mt-0.5 text-xs text-muted">Being written or made, with no day yet.</p>
        {!undated.length ? <p className="mt-3 text-sm text-muted">Everything in progress has a day.</p> : (
          <ul className="mt-2 grid gap-2">{undated.map((it) => <li key={it.id}><ItemCard it={it} today={today} open={open} /></li>)}</ul>
        )}
      </aside>
    </div>
  );
}

// ---- Results: how posted content did, typed in from each app's insights

const PERIODS = [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last year']];

function Results({ items, today, open }) {
  const [days, setDays] = useState('30');
  const from = addDaysKey(today, -(Number(days) - 1));
  const r = useMemo(() => results(items, from, today), [items, from, today]);
  const rhythm = weeklyRhythm(items, today, 8);
  const peak = Math.max(1, ...rhythm.map((w) => w.count));
  const missing = items.filter((c) => c.stage === 'POSTED' && c.views == null).slice(0, 6);
  const acts = r.totals.likes + r.totals.comments + r.totals.shares + r.totals.saves;
  const avg = r.totals.views ? Math.round((acts / r.totals.views) * 1000) / 10 : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Period">
        {PERIODS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={days === id} onClick={() => setDays(id)}
            className={cn('rounded-full border px-3 py-1 text-xs font-bold', days === id ? 'border-rust bg-rust/10 text-rust-dark' : 'border-oat bg-soft text-muted hover:text-charcoal')}>{label}</button>
        ))}
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[['Posted', r.count], ['Views', shortNumber(r.totals.views)], ['Engagement', avg === null ? '—' : `${avg}%`], ['Shares & saves', shortNumber(r.totals.shares + r.totals.saves)]].map(([label, v]) => (
          <div key={label} className="min-w-0 rounded-2xl border border-oat bg-soft p-3 sm:p-4" style={cardShadow}>
            <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</dt>
            <dd className="mt-0.5 truncate text-xl font-extrabold tabular-nums text-charcoal sm:text-2xl">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <section className={card} style={cardShadow} aria-labelledby="rhythmH">
          <h3 id="rhythmH" className="text-sm font-extrabold text-charcoal">Posts each week</h3>
          <p className="mt-0.5 text-xs text-muted">Showing up often matters more than one big post.</p>
          <ol className="mt-3 grid h-36 grid-cols-8 items-end gap-1 sm:gap-2">
            {rhythm.map((w) => (
              <li key={w.monday} className="flex h-full flex-col items-center justify-end gap-1" aria-label={`Week of ${shortDay(w.monday)}: ${w.count} posted`}>
                <span className="text-[11px] font-bold tabular-nums text-charcoal" aria-hidden="true">{w.count || ''}</span>
                <span className="w-full max-w-[22px] rounded-t bg-rust" style={{ height: `${Math.max(w.count ? 6 : 2, (w.count / peak) * 85)}%`, opacity: w.count ? 1 : 0.25 }} aria-hidden="true" />
                <span className="whitespace-nowrap text-[10px] text-muted" aria-hidden="true">{Number(w.monday.slice(8))}/{Number(w.monday.slice(5, 7))}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className={card} style={cardShadow} aria-labelledby="topH">
          <h3 id="topH" className="text-sm font-extrabold text-charcoal">Did best</h3>
          {!r.top.length ? <p className="mt-2 text-sm text-muted">Once you add views to posted content, the best ones show here.</p> : (
            <ol className="-mx-2 mt-2 grid grid-cols-[minmax(0,1fr)]">
              {r.top.map((it, i) => (
                <li key={it.id}>
                  <button type="button" onClick={() => open(it)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-panel">
                    <span className="w-5 text-sm font-extrabold tabular-nums text-muted">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-charcoal">{it.title}</span>
                      <span className="block truncate text-xs text-muted">{platformOf(it.platform).label}{it.pillar ? ` · ${it.pillar}` : ''}</span>
                    </span>
                    <span className="shrink-0 text-right text-xs tabular-nums text-muted"><span className="block text-sm font-extrabold text-charcoal">{shortNumber(it.views)}</span>{engagement(it) !== null && `${engagement(it)}%`}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        {[['By platform', r.byPlatform, (k) => platformOf(k).label, (k) => platformOf(k).color], ['By theme', r.byPillar, (k) => (k === 'None' ? 'No theme' : k), () => '#64748B']].map(([title, list, name, color]) => (
          <section key={title} className={card} style={cardShadow} aria-label={title}>
            <h3 className="text-sm font-extrabold text-charcoal">{title}</h3>
            {!list.length ? <p className="mt-2 text-sm text-muted">Nothing posted in this period.</p> : (
              <ul className="mt-2 grid gap-1.5">
                {list.map((g) => (
                  <li key={g.key} className="flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color(g.key) }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-charcoal">{name(g.key)}</span>
                    <span className="text-xs tabular-nums text-muted">{g.count} post{g.count === 1 ? '' : 's'}</span>
                    <span className="w-16 text-right font-semibold tabular-nums text-charcoal">{shortNumber(g.views)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      {missing.length > 0 && (
        <section className={card} style={cardShadow} aria-labelledby="missingH">
          <h3 id="missingH" className="text-sm font-extrabold text-charcoal">Add how these did</h3>
          <p className="mt-0.5 text-xs text-muted">Posted, but no numbers yet. Open one and type the views from the app's insights.</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{missing.map((it) => <li key={it.id}><ItemCard it={it} today={today} open={open} /></li>)}</ul>
        </section>
      )}
    </div>
  );
}
