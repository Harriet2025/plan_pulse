import { CalendarDays, FileText, Flag, ListChecks, Repeat } from 'lucide-react';
import { parse } from '../../lib/inline';

// Draws a block's text with its formatting. Everything is a React element: user text is never treated as HTML, and
// links are only http(s) or mailto (lib/inline.js), opened in a new tab without access to this one.

const MENTION_ICON = { page: FileText, goal: Flag, task: ListChecks, plan: Repeat, day: CalendarDays };
const MENTION_WORD = { page: 'Page', goal: 'Goal', task: 'Step', plan: 'Plan' };
const dayLabel = (ref) => { const d = new Date(`${ref}T12:00:00`); return Number.isNaN(d.getTime()) ? ref : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };

function render(tokens, key = 'k') {
  return tokens.map((k, i) => {
    const id = `${key}.${i}`;
    switch (k.t) {
      case 'text': return k.v;
      case 'b': return <strong key={id} className="font-bold">{render(k.c, id)}</strong>;
      case 'i': return <em key={id}>{render(k.c, id)}</em>;
      case 'u': return <span key={id} className="underline decoration-1 underline-offset-[3px]">{render(k.c, id)}</span>;
      case 's': return <s key={id} className="text-muted">{render(k.c, id)}</s>;
      case 'code': return <code key={id} className="rounded-[5px] bg-rust/10 px-1 py-px font-mono text-[0.88em] text-rust-dark">{k.v}</code>;
      case 'link':
        return (
          <a key={id} href={k.href} target="_blank" rel="noopener noreferrer nofollow" onMouseDown={(e) => e.preventDefault()} onClick={(e) => e.stopPropagation()} title={k.href}
            className="font-medium text-rust-dark underline decoration-rust/40 decoration-2 underline-offset-[3px] hover:decoration-rust">{render(k.c, id)}</a>
        );
      case 'mention': {
        const Icon = MENTION_ICON[k.kind];
        return (
          <span key={id} className="mx-0.5 inline-flex items-baseline gap-1 rounded-md border border-oat bg-panel px-1.5 text-[0.9em] font-semibold text-charcoal">
            <Icon className="h-3 w-3 shrink-0 self-center text-rust-dark" aria-hidden="true" />{k.kind === 'day' ? dayLabel(k.ref) : `${MENTION_WORD[k.kind]} ${k.ref}`}
          </span>
        );
      }
      default: return null;
    }
  });
}

/** A block's text, formatted. */
export default function InlineText({ text }) {
  return <>{render(parse(text))}</>;
}
