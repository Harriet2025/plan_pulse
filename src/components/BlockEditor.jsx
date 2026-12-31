import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, Bold, Check, CheckSquare, ChevronRight, Code2, Copy, GripVertical, Heading1, Heading2, Heading3,
  IndentDecrease, IndentIncrease, Italic, Lightbulb, LineChart, Link2, List, ListCollapse, ListOrdered, Minus, Pilcrow,
  Pin, PinOff, Plus, Quote, Strikethrough, Trash2, Underline,
} from 'lucide-react';
import ProgressLog from './ProgressLog';
import InlineText from './editor/InlineText';
import { safeUrl, setLink, toggleMark } from '../lib/inline';
import { markdownToBlocks } from '../lib/markdown';
import { cn } from '../lib/utils';

// A small page editor made of blocks: text, headings, to-dos, bullets, quotes, callouts and dividers.
//   * Type "/" in an empty block for the list of block types (arrow keys and Enter, or tap one).
//   * Shortcuts at the start of a block: "# " heading, "- " bullet, "[] " to-do, "> " quote, "---" divider.
//   * Enter starts a new block (a list keeps going; Enter on an empty list item ends the list), Backspace at the
//     start joins a block to the one above, and the handle on the left changes, moves or deletes a block.
// Blocks: [{ id, type, text, done }]. The editor only reports changes (onChange); saving is up to the page.
//
// `rich` (Pages) adds, on the same block format (docs/pages-phase-1.md, section 4):
//   * inline formatting: **bold**, *italic*, __underline__, ~~strike~~, `code` and links, drawn when you leave a
//     block; a toolbar on a selection, and Ctrl/⌘ + B, I, U, E (code), Shift+X (strike), K (link);
//   * big, medium and small headings, numbered lists, toggles and code blocks, and "# ", "## ", "### ", "1. ",
//     ">> " (toggle) and "```" (code) as shortcuts;
//   * nesting with Tab / Shift+Tab (`indent` 0–3), dragging a block (with what is nested under it) by its handle,
//     Alt+Shift+↑/↓ to move it, and pasting Markdown as blocks;
//   * mode="document": the same blocks as one continuous sheet with a formatting bar, and no handles.
// Goal pages leave `rich` off and work exactly as before.

export const BLOCK_TYPES = [
  { type: 'p', label: 'Text', hint: 'Plain writing', icon: Pilcrow },
  { type: 'h', label: 'Heading', hint: 'A section title', icon: Heading2 },
  { type: 'todo', label: 'To-do', hint: 'A box to tick', icon: CheckSquare },
  { type: 'bullet', label: 'Bulleted list', hint: 'A simple list', icon: List },
  { type: 'quote', label: 'Quote', hint: 'Words worth keeping', icon: Quote },
  { type: 'callout', label: 'Callout', hint: 'Make something stand out', icon: Lightbulb },
  { type: 'log', label: 'Progress log', hint: 'Track a number over time, with a chart', icon: LineChart },
  { type: 'divider', label: 'Divider', hint: 'A line between sections', icon: Minus },
];
/** The fuller set Pages offers. Every goal-page type is in it, so any page can hold any goal-page block. */
export const RICH_TYPES = [
  { type: 'p', label: 'Text', hint: 'Plain writing', icon: Pilcrow },
  { type: 'h1', label: 'Big heading', hint: 'The start of a part', icon: Heading1 },
  { type: 'h', label: 'Heading', hint: 'A section title', icon: Heading2 },
  { type: 'h3', label: 'Small heading', hint: 'A label for a group', icon: Heading3 },
  { type: 'todo', label: 'To-do', hint: 'A box to tick', icon: CheckSquare },
  { type: 'bullet', label: 'Bulleted list', hint: 'A simple list', icon: List },
  { type: 'numbered', label: 'Numbered list', hint: 'Steps in order', icon: ListOrdered },
  { type: 'toggle', label: 'Toggle', hint: 'Fold details away under a line', icon: ListCollapse },
  { type: 'quote', label: 'Quote', hint: 'Words worth keeping', icon: Quote },
  { type: 'callout', label: 'Callout', hint: 'Make something stand out', icon: Lightbulb },
  { type: 'code', label: 'Code', hint: 'Code or text kept exactly', icon: Code2 },
  { type: 'log', label: 'Progress log', hint: 'Track a number over time, with a chart', icon: LineChart },
  { type: 'divider', label: 'Divider', hint: 'A line between sections', icon: Minus },
];
const MAX_BLOCKS = 300;
const MAX_INDENT = 3;
const newId = () => Math.random().toString(36).slice(2, 10);
export const newBlock = (type = 'p', text = '') => ({ id: newId(), type, text, ...(type === 'todo' ? { done: false } : {}) });
const SHORTCUTS = [[/^#\s$/, 'h'], [/^[-*]\s$/, 'bullet'], [/^\[\]\s$/, 'todo'], [/^>\s$/, 'quote'], [/^---$/, 'divider']];
const RICH_SHORTCUTS = [
  [/^#\s$/, 'h1'], [/^##\s$/, 'h'], [/^###\s$/, 'h3'], [/^[-*]\s$/, 'bullet'], [/^1[.)]\s$/, 'numbered'], [/^\[\]\s$/, 'todo'],
  [/^>\s$/, 'quote'], [/^>>\s$/, 'toggle'], [/^```$/, 'code'], [/^---$/, 'divider'],
];
const LISTS = new Set(['todo', 'bullet', 'numbered']);
const indentOf = (b) => Math.max(0, Math.min(MAX_INDENT, b?.indent ?? 0));
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? '⌘' : 'Ctrl';

/** A text area that grows with its text. */
function AutoText({ value, onChange, onKeyDown, onFocus, onBlur, onSelect, onPaste, className, placeholder, setRef, readOnly, label, spellCheck }) {
  const ref = useRef(null);
  const fit = () => { const el = ref.current; if (el) { el.style.height = '0px'; el.style.height = `${el.scrollHeight}px`; } };
  useLayoutEffect(fit, [value]);
  useEffect(() => { window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, []);
  return (
    <textarea ref={(n) => { ref.current = n; setRef?.(n); }} rows={1} value={value} readOnly={readOnly} aria-label={label} placeholder={placeholder} maxLength={4000}
      onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} onFocus={onFocus} onBlur={onBlur} onSelect={onSelect} onPaste={onPaste} spellCheck={spellCheck}
      className={cn('block w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-faint', className)} />
  );
}

/** A small menu that closes on a click outside or Escape. */
function Popover({ onClose, className, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const down = (e) => { if (!ref.current?.contains(e.target)) onClose(); };
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [onClose]);
  return <div ref={ref} className={cn('absolute z-30 w-64 rounded-xl border border-oat bg-soft p-1.5 shadow-xl', className)}>{children}</div>;
}

const MARK_BUTTONS = [
  ['b', Bold, 'Bold', 'B'], ['i', Italic, 'Italic', 'I'], ['u', Underline, 'Underline', 'U'],
  ['s', Strikethrough, 'Strikethrough', 'Shift+X'], ['code', Code2, 'Inline code', 'E'],
];

/** Bold, italic, underline, strike, code and link. Buttons never take the focus away from the text. */
function FormatButtons({ onMark, onLink, dark }) {
  const cls = dark ? 'text-white/85 hover:bg-white/15 hover:text-white' : 'text-charcoal hover:bg-panel';
  return (
    <>
      {MARK_BUTTONS.map(([kind, Icon, name, key]) => (
        <button key={kind} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onMark(kind)} aria-label={name} title={`${name} (${MOD}+${key})`}
          className={cn('grid h-8 w-8 place-items-center rounded-lg', cls)}><Icon className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /></button>
      ))}
      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onLink} aria-label="Link" title={`Link (${MOD}+K)`}
        className={cn('grid h-8 w-8 place-items-center rounded-lg', cls)}><Link2 className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /></button>
    </>
  );
}

/** Asks for the address of a link. */
function LinkBox({ onDone, onCancel }) {
  const [url, setUrl] = useState('');
  const [bad, setBad] = useState(false);
  const submit = (e) => { e.preventDefault(); if (!safeUrl(url)) { setBad(true); return; } onDone(url); };
  return (
    <form onSubmit={submit} className="flex items-center gap-1.5 p-1">
      <label htmlFor="blkLink" className="sr-only">Link address</label>
      <input id="blkLink" autoFocus value={url} onChange={(e) => { setUrl(e.target.value); setBad(false); }} placeholder="Paste or type a link"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onCancel(); } }} aria-invalid={bad}
        className={cn('h-8 w-56 rounded-lg border bg-soft px-2 text-sm text-charcoal outline-none focus:border-rust', bad ? 'border-danger' : 'border-oat')} />
      <button type="submit" className="h-8 rounded-lg bg-rust px-3 text-sm font-bold text-white hover:bg-rust-strong">Add</button>
      {bad && <span className="text-xs text-danger" role="alert">Use a web or email address</span>}
    </form>
  );
}

/**
 * others: { [blockId]: name } for blocks someone else is editing right now (shown with their name).
 * onFocusBlock(id | null): which block you are in, for the other person to see.
 */
export default function BlockEditor({ blocks, onChange, readOnly = false, label = 'Notes', placeholder = 'Write anything. Type / for headings, to-dos, lists and more.', others = {}, onFocusBlock, rich = false, mode = 'blocks' }) {
  const virtualId = useRef(newId());   // while the page is empty, one empty block to type into
  const shown = blocks.length ? blocks : [{ id: virtualId.current, type: 'p', text: '' }];
  // Always edit the newest list, even if two keys arrive before the page draws again
  const latest = useRef(shown);
  latest.current = shown;
  const list = shown;
  const refs = useRef(new Map());
  const [focusReq, setFocusReq] = useState(null);    // { id, pos: number | 'end' } or { id, start, end }
  const [slash, setSlash] = useState(null);          // { id, query, index }
  const [menu, setMenu] = useState(null);            // the block whose options are open
  // Rich only
  const [active, setActive] = useState(null);        // the block being typed in (the others show their formatting)
  const lastActive = useRef(null);
  if (active) lastActive.current = active;
  const [sel, setSel] = useState(null);              // { id, start, end } in the active block
  const [linkFor, setLinkFor] = useState(null);      // { id, start, end } while asking for a link
  const [drag, setDrag] = useState(null);            // the block being dragged
  const [dropAt, setDropAt] = useState(null);        // { id, after }
  const doc = rich && mode === 'document';
  const types = rich ? RICH_TYPES : BLOCK_TYPES;

  // Moves the cursor before the browser handles the next key, so fast typing after Enter lands in the new block
  useLayoutEffect(() => {
    if (!focusReq) return;
    const el = refs.current.get(focusReq.id);
    if (el) {
      el.focus();
      if ('start' in focusReq) el.setSelectionRange(Math.min(focusReq.start, el.value.length), Math.min(focusReq.end, el.value.length));
      else { const p = focusReq.pos === 'end' ? el.value.length : Math.min(focusReq.pos, el.value.length); el.setSelectionRange(p, p); }
    }
    setFocusReq(null);
  }, [focusReq, blocks]);
  const focusBlock = (id, pos) => { if (rich) setActive(id); setFocusReq(typeof pos === 'object' && pos ? { id, ...pos } : { id, pos }); };

  const commit = (next) => { const v = next.slice(0, MAX_BLOCKS); latest.current = v; onChange(v); };
  const replace = (id, patch) => commit(latest.current.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const insertAfter = (idx, block) => { const next = [...latest.current]; next.splice(idx + 1, 0, block); commit(next); return block; };
  const remove = (idx) => { const next = latest.current.filter((_, i) => i !== idx); commit(next); };
  const move = (idx, by) => { const j = idx + by; if (j < 0 || j >= latest.current.length) return; const next = [...latest.current]; [next[idx], next[j]] = [next[j], next[idx]]; commit(next); };

  // ---- Rich: what is folded away, list numbers, moving a block with what is nested under it
  const hidden = new Set();
  const numbers = {};
  if (rich) {
    let cut = null;
    const count = [];
    for (const b of list) {
      const k = indentOf(b);
      if (cut !== null && k > cut) { hidden.add(b.id); continue; }
      cut = null;
      if (b.type === 'toggle' && !b.open) cut = k;
      count.length = k + 1;
      if (b.type === 'numbered') { count[k] = (count[k] ?? 0) + 1; numbers[b.id] = count[k]; } else count[k] = 0;
    }
  }
  const groupEnd = (arr, from) => { const k = indentOf(arr[from]); let end = from + 1; while (end < arr.length && indentOf(arr[end]) > k) end += 1; return end; };
  const moveGroup = (fromId, targetId, after) => {
    const L = latest.current;
    const from = L.findIndex((x) => x.id === fromId);
    if (from < 0 || fromId === targetId) return;
    const end = groupEnd(L, from);
    const group = L.slice(from, end);
    if (group.some((g) => g.id === targetId)) return;
    const rest = [...L.slice(0, from), ...L.slice(end)];
    let at = rest.findIndex((x) => x.id === targetId);
    if (at < 0) return;
    if (after) at = groupEnd(rest, at);
    rest.splice(at, 0, ...group);
    commit(rest);
  };
  const setIndent = (b, idx, by) => {
    const L = latest.current;
    const prev = L.slice(0, idx).reverse().find((x) => !hidden.has(x.id));
    const max = Math.min(MAX_INDENT, prev ? indentOf(prev) + 1 : 0);
    const next = Math.max(0, Math.min(max, indentOf(b) + by));
    if (next === indentOf(b)) return false;
    replace(b.id, { indent: next || undefined });
    return true;
  };

  const setType = (b, idx, type) => {
    const list = latest.current;
    setSlash(null); setMenu(null);
    if (type === 'divider') {
      const next = list.map((x) => (x.id === b.id ? { id: x.id, type: 'divider', text: '' } : x));
      const after = newBlock('p');
      next.splice(idx + 1, 0, after);
      commit(next);
      focusBlock(after.id, 0);
      return;
    }
    if (type === 'log') {
      const after = newBlock('p');
      const next = latest.current.map((x) => (x.id === b.id ? { id: x.id, type: 'log', text: b.text.startsWith('/') ? '' : b.text, unit: '', target: '', entries: [], ...(x.pinned ? { pinned: true } : {}) } : x));
      next.splice(idx + 1, 0, after);
      commit(next);
      return;
    }
    replace(b.id, { type, text: b.text.startsWith('/') ? '' : b.text, ...(type === 'todo' ? { done: !!b.done } : {}), ...(type === 'toggle' ? { open: true } : {}) });
    focusBlock(b.id, 'end');
  };

  const onText = (b, idx, text) => {
    const hit = b.type === 'p' && (rich ? RICH_SHORTCUTS : SHORTCUTS).find(([re]) => re.test(text));
    if (hit) { setType({ ...b, text: '' }, idx, hit[1]); return; }
    if (text.startsWith('/') && !/\s/.test(text) && text.length <= 20) setSlash({ id: b.id, query: text.slice(1).toLowerCase(), index: 0 });
    else if (slash?.id === b.id) setSlash(null);
    replace(b.id, { text });
  };

  const matches = slash ? types.filter((t) => t.label.toLowerCase().includes(slash.query) || t.type.startsWith(slash.query)) : [];

  // ---- Rich: formatting
  const applyMark = (id, kind) => {
    const el = refs.current.get(id);
    const b = latest.current.find((x) => x.id === id);
    if (!el || !b || b.type === 'code') return;
    const r = toggleMark(b.text, el.selectionStart, el.selectionEnd, kind);
    replace(id, { text: r.text });
    focusBlock(id, { start: r.start, end: r.end });
    setSel({ id, start: r.start, end: r.end });
  };
  const askLink = (id) => {
    const el = refs.current.get(id);
    const b = latest.current.find((x) => x.id === id);
    if (!el || !b || b.type === 'code') return;
    setLinkFor({ id, start: el.selectionStart, end: el.selectionEnd });
  };
  const addLink = (url) => {
    const { id, start, end } = linkFor;
    const b = latest.current.find((x) => x.id === id);
    setLinkFor(null);
    const r = b && setLink(b.text, start, end, url);
    if (!r) return;
    replace(id, { text: r.text });
    focusBlock(id, r.start);
  };

  const onPaste = (e, b, idx) => {
    if (!rich || b.type === 'code' || readOnly) return;
    const txt = e.clipboardData?.getData('text/plain') ?? '';
    const el = e.currentTarget;
    const start = el.selectionStart, end = el.selectionEnd;
    if (!txt.includes('\n')) {
      // A web address pasted over selected words links them
      if (start !== end && /^(https?:\/\/|mailto:)\S+$/i.test(txt.trim())) {
        const r = setLink(b.text, start, end, txt.trim());
        if (r) { e.preventDefault(); replace(b.id, { text: r.text }); focusBlock(b.id, r.start); }
      }
      return;
    }
    const pasted = markdownToBlocks(txt);
    if (!pasted.length) return;
    e.preventDefault();
    const L = latest.current;
    const before = b.text.slice(0, start), after = b.text.slice(end);
    const arr = [...L];
    let at = idx;
    if (!before.trim() && b.type === 'p') { arr.splice(idx, 1, { ...pasted[0], id: b.id }); pasted.shift(); }
    else arr[idx] = { ...b, text: before };
    arr.splice(at + 1, 0, ...pasted);
    at += pasted.length;
    if (after) { arr.splice(at + 1, 0, newBlock(b.type === 'p' ? 'p' : b.type, after)); }
    commit(arr);
    const last = arr[Math.min(at, MAX_BLOCKS - 1)];
    if (last && last.type !== 'divider' && last.type !== 'log') focusBlock(last.id, 'end');
  };

  const onKey = (e, b, idx) => {
    const list = latest.current;
    const el = e.currentTarget;
    if (slash?.id === b.id && matches.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSlash({ ...slash, index: (slash.index + 1) % matches.length }); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSlash({ ...slash, index: (slash.index - 1 + matches.length) % matches.length }); return; }
      if (e.key === 'Enter') { e.preventDefault(); setType(b, idx, matches[slash.index].type); return; }
      if (e.key === 'Escape') { e.preventDefault(); setSlash(null); return; }
    }
    const atStart = el.selectionStart === 0 && el.selectionEnd === 0;
    const atEnd = el.selectionStart === el.value.length;

    if (rich) {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && !e.altKey && b.type !== 'code') {
        const kind = !e.shiftKey && { b: 'b', i: 'i', u: 'u', e: 'code' }[k] || (e.shiftKey && k === 'x' ? 's' : null);
        if (kind) { e.preventDefault(); applyMark(b.id, kind); return; }
        if (k === 'k' && !e.shiftKey) { e.preventDefault(); askLink(b.id); return; }
      }
      if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        // Down jumps over everything nested under this block; up goes above the block before it
        const target = e.key === 'ArrowDown'
          ? list.slice(groupEnd(list, idx)).find((x) => !hidden.has(x.id))
          : list.slice(0, idx).reverse().find((x) => !hidden.has(x.id));
        if (target) moveGroup(b.id, target.id, e.key === 'ArrowDown');
        focusBlock(b.id, { start: el.selectionStart, end: el.selectionEnd });
        return;
      }
      if (e.key === 'Tab') {
        if (b.type === 'code') {
          e.preventDefault();
          const s = el.selectionStart;
          replace(b.id, { text: `${b.text.slice(0, s)}  ${b.text.slice(el.selectionEnd)}` });
          focusBlock(b.id, s + 2);
          return;
        }
        // Only kept here when it changes something, so Tab can still move on through the page
        if (setIndent(b, idx, e.shiftKey ? -1 : 1)) { e.preventDefault(); focusBlock(b.id, { start: el.selectionStart, end: el.selectionEnd }); }
        return;
      }
      if (b.type === 'code' && e.key === 'Enter') {
        // Code keeps its line breaks; Ctrl+Enter, or Enter on an empty last line, leaves the block
        const leave = mod || (atEnd && b.text.endsWith('\n'));
        if (!leave) return;
        e.preventDefault();
        if (!mod) replace(b.id, { text: b.text.slice(0, -1) });
        const nb = insertAfter(idx, { ...newBlock('p'), ...(indentOf(b) ? { indent: indentOf(b) } : {}) });
        focusBlock(nb.id, 0);
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey && (LISTS.has(b.type) || b.type === 'toggle') && !b.text && indentOf(b) > 0) {
        e.preventDefault(); setIndent(b, idx, -1); return;   // an empty nested item steps out a level first
      }
      if (e.key === 'Enter' && !e.shiftKey && b.type === 'numbered' && !b.text) { e.preventDefault(); replace(b.id, { type: 'p' }); return; }
      if (e.key === 'Enter' && !e.shiftKey && (b.type === 'numbered' || b.type === 'toggle' || indentOf(b) > 0)) {
        e.preventDefault();
        if (list.length >= MAX_BLOCKS) return;
        const cut = el.selectionStart;
        const keep = b.text.slice(0, cut), rest = b.text.slice(el.selectionEnd);
        const into = b.type === 'toggle';   // Enter on a toggle starts the first line inside it
        const next = { ...newBlock(into ? 'p' : LISTS.has(b.type) ? b.type : 'p', rest) };
        const ind = into ? Math.min(MAX_INDENT, indentOf(b) + 1) : indentOf(b);
        if (ind) next.indent = ind;
        const arr = list.map((x) => (x.id === b.id ? { ...x, text: keep, ...(into ? { open: true } : {}) } : x));
        arr.splice(idx + 1, 0, next);
        commit(arr);
        focusBlock(next.id, 0);
        return;
      }
      if (e.key === 'Backspace' && atStart && indentOf(b) > 0) { e.preventDefault(); setIndent(b, idx, -1); return; }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if ((b.type === 'todo' || b.type === 'bullet') && !b.text) { replace(b.id, { type: 'p' }); return; }
      if (list.length >= MAX_BLOCKS) return;
      const cut = el.selectionStart;
      const keep = b.text.slice(0, cut), rest = b.text.slice(el.selectionEnd);
      const next = newBlock(b.type === 'todo' || b.type === 'bullet' ? b.type : 'p', rest);
      const arr = list.map((x) => (x.id === b.id ? { ...x, text: keep } : x));
      arr.splice(idx + 1, 0, next);
      commit(arr);
      focusBlock(next.id, 0);
      return;
    }
    if (e.key === 'Backspace' && atStart) {
      if (b.type !== 'p') { e.preventDefault(); replace(b.id, { type: 'p' }); return; }
      if (idx === 0) return;
      e.preventDefault();
      const prev = rich ? list.slice(0, idx).reverse().find((x) => !hidden.has(x.id)) : list[idx - 1];
      if (!prev) return;
      const pi = list.indexOf(prev);
      if (prev.type === 'divider') { remove(pi); focusBlock(b.id, 0); return; }
      const pos = prev.text.length;
      commit(list.filter((_, i) => i !== idx).map((x) => (x.id === prev.id ? { ...x, text: x.text + b.text } : x)));
      focusBlock(prev.id, pos);
      return;
    }
    const skip = (x) => x.type === 'divider' || (rich && (hidden.has(x.id) || x.type === 'log'));
    if (e.key === 'ArrowUp' && atStart && idx > 0) { const t = list.slice(0, idx).reverse().find((x) => !skip(x)); if (t) { e.preventDefault(); focusBlock(t.id, 'end'); } }
    if (e.key === 'ArrowDown' && atEnd && idx < list.length - 1) { const t = list.slice(idx + 1).find((x) => !skip(x)); if (t) { e.preventDefault(); focusBlock(t.id, 0); } }
  };

  const textFor = (b, idx, className, ph) => {
    const name = `${label}: ${types.find((t) => t.type === b.type)?.label ?? 'Text'}`;
    // Rich: a block you are not typing in shows its formatting; focusing it (click, tap or Tab) opens it for typing
    if (rich && b.type !== 'code' && b.text && (readOnly || active !== b.id) && focusReq?.id !== b.id) {
      return (
        <div data-blocktext="" tabIndex={readOnly ? undefined : 0} role={readOnly ? undefined : 'textbox'} aria-multiline={readOnly ? undefined : true} aria-label={name}
          onFocus={readOnly ? undefined : () => focusBlock(b.id, 'end')}
          className={cn('whitespace-pre-wrap break-words outline-none', !readOnly && 'cursor-text', className)}>
          <InlineText text={b.text} />
        </div>
      );
    }
    return (
      <AutoText value={b.text} readOnly={readOnly} label={name}
        setRef={(n) => (n ? refs.current.set(b.id, n) : refs.current.delete(b.id))}
        placeholder={b.hint || ph} className={className} onChange={(t) => onText(b, idx, t)} onKeyDown={(e) => onKey(e, b, idx)}
        onFocus={() => { if (rich) setActive(b.id); onFocusBlock?.(b.id); }}
        onBlur={() => { if (rich) { setActive((a) => (a === b.id ? null : a)); setSel((s) => (s?.id === b.id ? null : s)); } onFocusBlock?.(null); }}
        onSelect={rich ? (e) => setSel({ id: b.id, start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd }) : undefined}
        onPaste={rich ? (e) => onPaste(e, b, idx) : undefined}
        spellCheck={b.type === 'code' ? false : undefined} />
    );
  };

  const docTarget = lastActive.current && list.some((x) => x.id === lastActive.current) ? lastActive.current : null;
  const docBlock = docTarget ? list.find((x) => x.id === docTarget) : null;

  return (
    <div className={cn('grid gap-0.5', doc ? 'pl-0' : 'pl-7')} role="group" aria-label={label}>
      {doc && !readOnly && (
        <div className="sticky top-0 z-20 -mx-1 mb-3 flex flex-wrap items-center gap-0.5 rounded-xl border border-oat bg-soft/95 p-1 shadow-sm backdrop-blur" role="toolbar" aria-label="Formatting">
          <label htmlFor="docType" className="sr-only">Block type</label>
          <select id="docType" value={docBlock && types.some((t) => t.type === docBlock.type) ? docBlock.type : 'p'} disabled={!docBlock || docBlock.type === 'divider' || docBlock.type === 'log'}
            onChange={(e) => { const i = list.findIndex((x) => x.id === docTarget); if (i >= 0) setType(list[i], i, e.target.value); }}
            className="h-8 rounded-lg border border-oat bg-soft px-2 text-sm font-semibold text-charcoal outline-none focus:border-rust disabled:opacity-50">
            {types.filter((t) => t.type !== 'log' && t.type !== 'divider').map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
          </select>
          <span className="mx-1 h-5 w-px bg-oat" aria-hidden="true" />
          <FormatButtons onMark={(k) => docTarget && applyMark(docTarget, k)} onLink={() => docTarget && askLink(docTarget)} />
          <span className="mx-1 h-5 w-px bg-oat" aria-hidden="true" />
          {[[IndentDecrease, 'Outdent', -1], [IndentIncrease, 'Indent', 1]].map(([Icon, name, by]) => (
            <button key={name} type="button" onMouseDown={(e) => e.preventDefault()} aria-label={name} title={`${name} (${by < 0 ? 'Shift+' : ''}Tab)`}
              onClick={() => { const i = list.findIndex((x) => x.id === docTarget); if (i >= 0) setIndent(list[i], i, by); }}
              className="grid h-8 w-8 place-items-center rounded-lg text-charcoal hover:bg-panel"><Icon className="h-4 w-4" aria-hidden="true" /></button>
          ))}
          {linkFor && <div className="basis-full border-t border-oat pt-1"><LinkBox onDone={addLink} onCancel={() => { const f = linkFor; setLinkFor(null); focusBlock(f.id, { start: f.start, end: f.end }); }} /></div>}
        </div>
      )}
      {list.map((b, idx) => {
        if (hidden.has(b.id)) return null;
        const first = idx === 0 && list.length === 1 && !b.text;
        const ind = rich ? indentOf(b) : 0;
        let body;
        if (b.type === 'divider') body = <div className="py-3"><hr className="border-oat" /></div>;
        else if (b.type === 'log') body = <ProgressLog block={b} readOnly={readOnly} onChange={(patch) => replace(b.id, patch)} />;
        else if (b.type === 'h') body = textFor(b, idx, 'pt-3 pb-1 text-lg font-bold leading-snug text-charcoal md:text-xl', 'Heading');
        else if (rich && b.type === 'h1') {
          body = (
            <div className="pt-4">
              <span className="mb-1.5 block h-1 w-8 rounded-full bg-rust" aria-hidden="true" />
              {textFor(b, idx, 'pb-1 font-display text-[1.65rem] font-extrabold leading-tight tracking-tight text-charcoal md:text-[1.85rem]', 'Big heading')}
            </div>
          );
        } else if (rich && b.type === 'h3') body = textFor(b, idx, 'pt-2 text-[13px] font-bold uppercase leading-6 tracking-[0.12em] text-rust-dark', 'Small heading');
        else if (b.type === 'todo') {
          body = (
            <div className="flex items-start gap-2.5">
              <button type="button" disabled={readOnly} onClick={() => replace(b.id, { done: !b.done })} aria-pressed={!!b.done} aria-label={b.done ? 'Mark not done' : 'Mark done'}
                className={cn('mt-[.3rem] grid h-[1.05rem] w-[1.05rem] shrink-0 place-items-center rounded-[4px] border-[1.5px] transition-colors', b.done ? 'border-rust bg-rust text-white' : 'border-charcoal/35 hover:border-rust')}>
                {b.done && <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />}
              </button>
              {textFor(b, idx, cn('text-[15px] leading-7', b.done ? 'text-muted line-through' : 'text-charcoal'), 'To-do')}
            </div>
          );
        } else if (b.type === 'bullet') {
          body = rich ? (
            <div className="flex items-start gap-2.5">
              <span className={cn('mt-[.68rem] h-[6px] w-[6px] shrink-0 rotate-45 rounded-[1px]', ind % 2 ? 'border-[1.5px] border-rust-dark' : 'bg-rust-dark')} aria-hidden="true" />
              {textFor(b, idx, 'text-[15px] leading-7 text-charcoal', 'List item')}
            </div>
          ) : <div className="flex items-start gap-2.5"><span className="mt-[.72rem] h-[5px] w-[5px] shrink-0 rounded-full bg-charcoal" aria-hidden="true" />{textFor(b, idx, 'text-[15px] leading-7 text-charcoal', 'List item')}</div>;
        } else if (rich && b.type === 'numbered') {
          body = (
            <div className="flex items-start gap-2">
              <span className="min-w-[1.35rem] shrink-0 text-right text-[15px] font-bold leading-7 tabular-nums text-rust-dark" aria-hidden="true">{numbers[b.id] ?? 1}.</span>
              {textFor(b, idx, 'text-[15px] leading-7 text-charcoal', 'List item')}
            </div>
          );
        } else if (rich && b.type === 'toggle') {
          const inside = (() => { let n = 0; for (let j = idx + 1; j < list.length && indentOf(list[j]) > ind; j++) n += 1; return n; })();
          body = (
            <div className="flex items-start gap-1.5">
              <button type="button" onClick={() => replace(b.id, { open: !b.open })} aria-expanded={!!b.open} aria-label={b.open ? 'Fold away what is inside' : 'Show what is inside'}
                className="mt-[.3rem] grid h-5 w-5 shrink-0 place-items-center rounded-md border border-oat text-rust-dark hover:border-rust hover:bg-panel">
                <ChevronRight className={cn('h-3.5 w-3.5 transition-transform', b.open && 'rotate-90')} aria-hidden="true" />
              </button>
              <div className="min-w-0 flex-1">{textFor(b, idx, 'text-[15px] font-semibold leading-7 text-charcoal', 'Toggle')}</div>
              {!b.open && inside > 0 && <span className="mt-1 shrink-0 rounded-md bg-panel px-1.5 py-0.5 text-[11px] font-semibold text-muted">{inside} inside</span>}
            </div>
          );
        } else if (rich && b.type === 'code') {
          body = (
            <div className="my-1 overflow-hidden rounded-xl border border-oat bg-deep">
              <div className="flex items-center justify-between px-3 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55">
                <span>{b.lang || 'Code'}</span>
                <button type="button" onClick={() => navigator.clipboard?.writeText(b.text).catch(() => {})} aria-label="Copy the code"
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 normal-case tracking-normal text-white/70 hover:bg-white/10 hover:text-white">
                  <Copy className="h-3 w-3" aria-hidden="true" />Copy
                </button>
              </div>
              {textFor(b, idx, 'px-3 pb-3 pt-1 font-mono text-[13px] leading-6 text-white/90 placeholder:text-white/35', 'Code')}
            </div>
          );
        } else if (b.type === 'quote') {
          body = <div className={cn('border-l-[3px] pl-3.5', rich ? 'border-rust/60' : 'border-charcoal/60')}>{textFor(b, idx, 'text-[15px] italic leading-7 text-charcoal', 'Quote')}</div>;
        } else if (b.type === 'callout') {
          body = (
            <div className="my-1 flex items-start gap-2.5 rounded-lg border border-oat bg-panel px-3 py-2">
              <Lightbulb className="mt-[.35rem] h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              {textFor(b, idx, 'text-[15px] leading-7 text-charcoal', 'Something to remember')}
            </div>
          );
        } else body = textFor(b, idx, 'text-[15px] leading-7 text-charcoal', first ? placeholder : (readOnly ? '' : "Type '/' for options"));

        const showBar = rich && !doc && !readOnly && b.type !== 'code' && ((sel?.id === b.id && active === b.id && sel.start !== sel.end) || linkFor?.id === b.id);
        return (
          <div key={b.id} id={`blk-${b.id}`} data-block-id={b.id}
            style={ind ? { paddingLeft: `${ind * 1.6}rem` } : undefined}
            onDragOver={drag ? (e) => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); const after = e.clientY > r.top + r.height / 2; if (dropAt?.id !== b.id || dropAt.after !== after) setDropAt({ id: b.id, after }); } : undefined}
            onDrop={drag ? (e) => { e.preventDefault(); if (dropAt) moveGroup(drag, dropAt.id, dropAt.after); setDrag(null); setDropAt(null); } : undefined}
            className={cn('group relative flex scroll-mt-24 items-start rounded-md pl-0 transition-shadow', doc ? '' : '-ml-7', b.pinned && 'pr-6', others[b.id] && 'bg-rust/[.04] shadow-[inset_-3px_0_0_rgb(var(--rust)/.55)]', drag === b.id && 'opacity-40')}>
            {dropAt?.id === b.id && drag !== b.id && <span className={cn('pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded-full bg-rust', dropAt.after ? '-bottom-px' : '-top-px')} aria-hidden="true" />}
            {others[b.id] && (
              <span className="pointer-events-none absolute -top-2.5 right-1 z-10 rounded-md bg-rust px-1.5 py-px text-[10px] font-bold text-white">{others[b.id]} is editing</span>
            )}
            {b.pinned && <Pin className="pointer-events-none absolute right-1 top-2 h-3.5 w-3.5 rotate-45 text-rust-dark" aria-label="Pinned" />}
            {doc ? null : !readOnly ? (
              <button type="button" onClick={() => setMenu(menu === b.id ? null : b.id)} aria-label="Block options" aria-expanded={menu === b.id}
                draggable={rich || undefined}
                onDragStart={rich ? (e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', b.id); setDrag(b.id); setMenu(null); } : undefined}
                onDragEnd={rich ? () => { setDrag(null); setDropAt(null); } : undefined}
                title={rich ? 'Drag to move, or click for options' : undefined}
                className={cn('mt-[.35rem] grid h-6 w-6 shrink-0 place-items-center rounded text-faint opacity-0 transition-opacity hover:bg-panel hover:text-charcoal focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-60', rich && 'cursor-grab active:cursor-grabbing')}>
                <GripVertical className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : <span className="w-6 shrink-0" />}
            <div className={cn('min-w-0 flex-1', doc ? '' : 'ml-1')}>{body}</div>

            {showBar && (
              <div className="absolute -top-11 left-7 z-30 flex items-center gap-0.5 rounded-xl bg-deep p-1 shadow-lg" role="toolbar" aria-label="Formatting">
                {linkFor?.id === b.id
                  ? <div className="rounded-lg bg-soft"><LinkBox onDone={addLink} onCancel={() => { const f = linkFor; setLinkFor(null); focusBlock(f.id, { start: f.start, end: f.end }); }} /></div>
                  : <FormatButtons dark onMark={(k) => applyMark(b.id, k)} onLink={() => askLink(b.id)} />}
              </div>
            )}

            {menu === b.id && (
              <Popover onClose={() => setMenu(null)} className="left-0 top-8">
                <p className="px-2 pb-1 pt-0.5 text-[11px] font-bold uppercase tracking-wider text-muted">Turn into</p>
                <div className={cn(rich && 'max-h-64 overflow-y-auto')}>
                  {types.filter((t) => t.type !== b.type).map((t) => (
                    <button key={t.type} type="button" onClick={() => setType(b, idx, t.type)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-charcoal hover:bg-panel">
                      <t.icon className="h-4 w-4 text-muted" aria-hidden="true" />{t.label}
                    </button>
                  ))}
                </div>
                <div className="my-1 border-t border-oat" />
                {b.type !== 'divider' && (
                  <button type="button" disabled={!b.pinned && !b.text.trim() && b.type !== 'log'} onClick={() => { replace(b.id, { pinned: !b.pinned }); setMenu(null); }}
                    title={!b.pinned && !b.text.trim() ? 'Write something first' : undefined}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-charcoal hover:bg-panel disabled:opacity-40">
                    {b.pinned ? <PinOff className="h-4 w-4 text-muted" aria-hidden="true" /> : <Pin className="h-4 w-4 text-muted" aria-hidden="true" />}{b.pinned ? 'Unpin' : 'Pin to top'}
                  </button>
                )}
                {rich && (
                  <>
                    <button type="button" onClick={() => { setIndent(b, idx, 1); setMenu(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-charcoal hover:bg-panel"><IndentIncrease className="h-4 w-4 text-muted" aria-hidden="true" />Indent</button>
                    <button type="button" disabled={!ind} onClick={() => { setIndent(b, idx, -1); setMenu(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-charcoal hover:bg-panel disabled:opacity-40"><IndentDecrease className="h-4 w-4 text-muted" aria-hidden="true" />Outdent</button>
                  </>
                )}
                <button type="button" disabled={idx === 0} onClick={() => { move(idx, -1); setMenu(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-charcoal hover:bg-panel disabled:opacity-40"><ArrowUp className="h-4 w-4 text-muted" aria-hidden="true" />Move up</button>
                <button type="button" disabled={idx === list.length - 1} onClick={() => { move(idx, 1); setMenu(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-charcoal hover:bg-panel disabled:opacity-40"><ArrowDown className="h-4 w-4 text-muted" aria-hidden="true" />Move down</button>
                <button type="button" onClick={() => { remove(idx); setMenu(null); }} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-danger hover:bg-danger/10"><Trash2 className="h-4 w-4" aria-hidden="true" />Delete</button>
              </Popover>
            )}
            {slash?.id === b.id && matches.length > 0 && (
              <Popover onClose={() => setSlash(null)} className={cn('top-full mt-1', doc ? 'left-0' : 'left-7')}>
                <p className="px-2 pb-1 pt-0.5 text-[11px] font-bold uppercase tracking-wider text-muted">Blocks</p>
                <div role="listbox" aria-label="Block types" className={cn(rich && 'max-h-72 overflow-y-auto')}>
                  {matches.map((t, i) => (
                    <button key={t.type} type="button" role="option" aria-selected={i === slash.index} onMouseDown={(e) => e.preventDefault()} onClick={() => setType(b, idx, t.type)}
                      className={cn('flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left', i === slash.index ? 'bg-panel' : 'hover:bg-panel')}>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-oat bg-soft"><t.icon className="h-4 w-4 text-charcoal" aria-hidden="true" /></span>
                      <span className="min-w-0"><span className="block text-sm font-semibold text-charcoal">{t.label}</span><span className="block text-xs text-muted">{t.hint}</span></span>
                    </button>
                  ))}
                </div>
              </Popover>
            )}
          </div>
        );
      })}
      {!readOnly && list.length < MAX_BLOCKS && (
        <button type="button" onClick={() => { const nb = insertAfter(list.length - 1, newBlock('p')); focusBlock(nb.id, 0); }}
          className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-1 text-sm text-faint hover:bg-panel hover:text-charcoal">
          <Plus className="h-4 w-4" aria-hidden="true" />Add a block
        </button>
      )}
    </div>
  );
}
