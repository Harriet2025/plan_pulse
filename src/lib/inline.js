// Inline formatting inside a block's text (docs/pages-phase-1.md, section 4). A small, strict markup:
//   **bold**  *italic*  __underline__  ~~strike~~  `code`  [label](https://…)  [[page:12]] [[goal:3]] [[day:2026-11-11]]
// parse() turns text into tokens that InlineText draws as React elements (never as HTML), and toggleMark() / setLink()
// edit the markup for the toolbar and the keyboard shortcuts. Pure functions, tested in inline.test.js.

const MARKS = { '**': 'b', '__': 'u', '~~': 's', '*': 'i' };
export const MARK_OF = { b: '**', i: '*', u: '__', s: '~~', code: '`' };
const MENTION = /^\[\[(page|goal|task|plan|day):([0-9]{1,18}|\d{4}-\d{2}-\d{2})\]\]/;
const LINK = /^\[([^\]\n]{1,300})\]\(([^()\s]{1,2000})\)/;

/** A link target that is safe to open: http(s) or mailto only. A bare "example.com" becomes https. Otherwise null. */
export function safeUrl(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(s) ? `https://${s}` : null;
  if (!withScheme) return null;
  try {
    const u = new URL(withScheme);
    return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.href : null;
  } catch { return null; }
}

/** Where the closing `mark` is, searching from `from`; a single * never matches part of **. */
function closing(text, mark, from) {
  for (let j = from; j <= text.length - mark.length; j++) {
    if (text.startsWith(mark, j)) {
      if (mark.length === 2 && text[j + 2] === mark[0]) continue;   // "***": the bold closes on the last two
      if (mark === '*' && (text[j + 1] === '*' || text[j - 1] === '*')) { if (text[j + 1] === '*') j += 1; continue; }
      return j;
    }
  }
  return -1;
}

/**
 * Text → tokens: { t: 'text', v } | { t: 'b' | 'i' | 'u' | 's', c: [tokens] } | { t: 'code', v } |
 * { t: 'link', href, c } | { t: 'mention', kind, ref }. Unclosed or empty marks stay as plain text.
 */
export function parse(text, depth = 0) {
  const s = String(text ?? '');
  const out = [];
  let buf = '';
  const flush = () => { if (buf) { out.push({ t: 'text', v: buf }); buf = ''; } };
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    if (s[i] === '`') {
      const j = s.indexOf('`', i + 1);
      if (j > i + 1) { flush(); out.push({ t: 'code', v: s.slice(i + 1, j) }); i = j + 1; continue; }
    }
    if (rest.startsWith('[[')) {
      const m = MENTION.exec(rest);
      if (m) { flush(); out.push({ t: 'mention', kind: m[1], ref: m[2] }); i += m[0].length; continue; }
    }
    if (s[i] === '[') {
      const m = LINK.exec(rest);
      const href = m && safeUrl(m[2]);
      if (href) { flush(); out.push({ t: 'link', href, c: depth < 4 ? parse(m[1], depth + 1) : [{ t: 'text', v: m[1] }] }); i += m[0].length; continue; }
    }
    const mark = ['**', '__', '~~', '*'].find((mk) => rest.startsWith(mk));
    if (mark && depth < 4) {
      const j = closing(s, mark, i + mark.length);
      const inner = j > 0 ? s.slice(i + mark.length, j) : '';
      if (inner.trim() && inner === inner.trim()) {
        flush(); out.push({ t: MARKS[mark], c: parse(inner, depth + 1) }); i = j + mark.length; continue;
      }
    }
    buf += s[i];
    i += 1;
  }
  flush();
  return out;
}

/** The readable text, without marks (for labels, previews and plain exports). */
export function plain(text) {
  const walk = (toks) => toks.map((k) => (k.t === 'text' || k.t === 'code' ? k.v : k.t === 'mention' ? `${k.kind} ${k.ref}` : walk(k.c))).join('');
  return walk(parse(text));
}

/**
 * Adds or removes a mark around the selection [start, end). Returns { text, start, end } with the selection kept on
 * the same words. With nothing selected it inserts a pair of marks and puts the cursor between them.
 */
export function toggleMark(text, start, end, kind) {
  const mk = MARK_OF[kind];
  let a = Math.min(start, end), z = Math.max(start, end);
  // Marks must hug the words: leave spaces at the edges of the selection outside
  while (a < z && /\s/.test(text[a])) a += 1;
  while (z > a && /\s/.test(text[z - 1])) z -= 1;
  const n = mk.length;
  if (a === z) return { text: text.slice(0, a) + mk + mk + text.slice(a), start: a + n, end: a + n };
  // Already wrapped just outside the selection: unwrap
  if (text.slice(a - n, a) === mk && text.slice(z, z + n) === mk && !(kind === 'i' && (text[a - n - 1] === '*' || text[z + n] === '*'))) {
    return { text: text.slice(0, a - n) + text.slice(a, z) + text.slice(z + n), start: a - n, end: z - n };
  }
  const sel = text.slice(a, z);
  // The selection includes its own marks: unwrap
  if (sel.length > 2 * n && sel.startsWith(mk) && sel.endsWith(mk) && !(kind === 'i' && (sel.startsWith('**') || sel.endsWith('**')))) {
    return { text: text.slice(0, a) + sel.slice(n, -n) + text.slice(z), start: a, end: z - 2 * n };
  }
  return { text: text.slice(0, a) + mk + sel + mk + text.slice(z), start: a + n, end: z + n };
}

/** Turns the selection into a link to `url` (the URL itself is the label when nothing is selected). */
export function setLink(text, start, end, url) {
  const href = safeUrl(url);
  if (!href) return null;
  const a = Math.min(start, end), z = Math.max(start, end);
  const label = (text.slice(a, z).trim() || url.trim()).replace(/[[\]\n]/g, ' ');
  const piece = `[${label}](${href})`;
  return { text: text.slice(0, a) + piece + text.slice(z), start: a + piece.length, end: a + piece.length };
}
