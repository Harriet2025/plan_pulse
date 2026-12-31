import { useEffect, useRef, useState } from 'react';
import { Diamond } from 'lucide-react';
import * as api from '../../api';
import { useApp } from '../../context/AppContext';
import { dueText, milestonesOf, projectStats } from '../../lib/projects';
import BlockEditor from '../BlockEditor';
import { Bar, cardShadow } from '../ui';

// The project page: a ready-made document every project starts with. The facts at the top (area, finish date,
// progress, next milestone) fill themselves in from the project; the parts below are headings with a prompt in each
// empty line, so you only type your answers. It is the project's goal page (goal_pages), so it is the same page the
// project's notes have always used: anything written before is kept and shown instead of the template.

const id = () => Math.random().toString(36).slice(2, 10);
const h = (text) => ({ id: id(), type: 'h', text });
const p = (hint) => ({ id: id(), type: 'p', text: '', hint });
const todo = (hint) => ({ id: id(), type: 'todo', text: '', done: false, hint });
const bullet = (hint) => ({ id: id(), type: 'bullet', text: '', hint });

export function projectTemplate() {
  return [
    h('The brief'), p('What is this project, in two or three sentences?'),
    h('Why it matters'), p('What changes for you (or for others) when it is done?'),
    h('What done looks like'), todo('One thing that must be true at the end'), todo('Another one'),
    h('People'), bullet('Who is involved, and what they do'),
    h('Budget and resources'), bullet('Money, tools or materials you need'),
    h('Links and files'), bullet('Paste a link to a document, folder or site'),
    h('Risks'), bullet('What could get in the way, and what you will do about it'),
    { id: id(), type: 'divider', text: '' },
    h('Notes and updates'), p('Write updates here as the project moves'),
  ];
}

export default function ProjectDoc({ project, today }) {
  const { categories, toast } = useApp();
  const [blocks, setBlocks] = useState(null);
  const [state, setState] = useState('idle');   // idle | dirty | saving | saved | error
  const latest = useRef(null);
  latest.current = blocks;

  useEffect(() => {
    let alive = true;
    api.getGoalPage(project.id)
      .then((pg) => alive && setBlocks(Array.isArray(pg.blocks) && pg.blocks.length ? pg.blocks : projectTemplate()))
      .catch((e) => { if (!alive) return; setBlocks(projectTemplate()); if (!e.notReady) toast(e.message); });
    return () => { alive = false; };
  }, [project.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Saves after a short pause in typing; the template is only stored once something is written in it
  useEffect(() => {
    if (state !== 'dirty') return undefined;
    const t = setTimeout(async () => {
      setState('saving');
      try { await api.saveGoalPage(project.id, { blocks: latest.current }); setState((s) => (s === 'saving' ? 'saved' : s)); }
      catch { setState('error'); }
    }, 900);
    return () => clearTimeout(t);
  }, [state, blocks, project.id]);
  const stateRef = useRef(state);
  stateRef.current = state;
  useEffect(() => () => { if (stateRef.current === 'dirty' && latest.current) api.saveGoalPage(project.id, { blocks: latest.current }).catch(() => {}); }, [project.id]);

  const s = projectStats(project, today);
  const cat = categories.find((c) => c.id === project.category_id);
  const next = milestonesOf(project).find((m) => !m.done);
  const facts = [
    ['Area', cat ? <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: cat.color }} aria-hidden="true" />{cat.name}</span> : 'None'],
    ['Finish by', project.due_date ? dueText(project.due_date, today) : 'No date'],
    ['Progress', <span className="flex items-center gap-2"><Bar pct={s.pct} height="h-1.5" className="w-20" label={`${s.pct}% done`} /><span className="tabular-nums">{s.done}/{s.total}</span></span>],
    ['Next milestone', next ? <span className="inline-flex min-w-0 items-center gap-1"><Diamond className="h-3 w-3 shrink-0 text-[#7C3AED]" aria-hidden="true" /><span className="truncate">{next.text}</span></span> : 'None yet'],
  ];
  const saveText = { saving: 'Saving…', saved: 'Saved', error: 'Not saved: check your connection', dirty: 'Editing…' }[state];

  return (
    <article className="mx-auto w-full max-w-3xl rounded-3xl border border-oat bg-soft px-5 py-6 md:px-12 md:py-10" style={cardShadow} aria-label={`Project page: ${project.title}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Project page</p>
      <h2 className="mt-1 break-words font-display text-3xl font-extrabold leading-tight text-charcoal">{project.title}</h2>
      {project.quote && <p className="mt-2 text-[15px] italic text-muted">{project.quote}</p>}
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-oat py-4 text-sm md:grid-cols-4">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-faint">{k}</dt>
            <dd className="mt-0.5 min-w-0 font-semibold text-charcoal">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 h-4 text-right text-[11px] text-muted" aria-live="polite">{saveText}</p>
      {blocks ? <BlockEditor blocks={blocks} onChange={(b) => { setBlocks(b); setState('dirty'); }} label={`Project page for ${project.title}`} />
        : <p className="text-sm text-muted">Loading…</p>}
    </article>
  );
}
