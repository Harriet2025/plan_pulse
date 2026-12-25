// Markdown in and out of the block format: pasting notes from elsewhere, and exporting a page as a .md file.
// Daylo's inline markup is already Markdown, except underline: Daylo writes __underline__, which Markdown reads as
// bold, so exports write <u>…</u> and imports turn <u>…</u> back into __…__ and Markdown's __bold__ into **bold**.

const id = () => Math.random().toString(36).slice(2, 10);
const MAX = 300;

/** A page's blocks → Markdown text. `title` becomes the top heading when given. */
export function blocksToMarkdown(blocks, title = '') {
  const lines = [];
  if (title.trim()) lines.push(`# ${title.trim()}`, '');
  const counters = [];
  let prevList = false;
  const out = (s, list = false) => {
    if (!list && lines.length && lines[lines.length - 1] !== '') lines.push('');
    if (list && !prevList && lines.length && lines[lines.length - 1] !== '') lines.push('');
    lines.push(s);
    prevList = list;
  };
  for (const b of blocks ?? []) {
    const pad = '  '.repeat(Math.max(0, Math.min(3, b.indent ?? 0)));
    const text = String(b.text ?? '').replace(/__([^_\n]+?)__/g, '<u>$1</u>');
    if (b.type !== 'numbered') counters[b.indent ?? 0] = 0;
    switch (b.type) {
      case 'h1': out(`# ${text}`); break;
      case 'h': out(`## ${text}`); break;
      case 'h3': out(`### ${text}`); break;
      case 'todo': out(`${pad}- [${b.done ? 'x' : ' '}] ${text}`, true); break;
      case 'bullet': case 'toggle': out(`${pad}- ${text}`, true); break;
      case 'numbered': {
        const k = b.indent ?? 0;
        counters[k] = (counters[k] ?? 0) + 1;
        counters.length = k + 1;
        out(`${pad}${counters[k]}. ${text}`, true);
        break;
      }
      case 'quote': out(text.split('\n').map((l) => `> ${l}`).join('\n')); break;
      case 'callout': out(`> 💡 ${text}`); break;
      case 'divider': out('---'); break;
      case 'code': out(`\`\`\`${b.lang ?? ''}\n${b.text ?? ''}\n\`\`\``); break;
      case 'log': out(`📈 ${text || 'Progress log'} (${(b.entries ?? []).length} entries${b.unit ? `, in ${b.unit}` : ''})`); break;
      default: out(`${pad}${text}`);
    }
  }
  return `${lines.join('\n').trim()}\n`;
}

const inlineIn = (s) => s
  .replace(/__([^_\n]+?)__/g, '**$1**')        // Markdown's other bold
  .replace(/<u>(.+?)<\/u>/gi, '__$1__')         // underline from a Daylo export
  .replace(/(^|[^\w*])_([^_\n]+?)_(?!\w)/g, '$1*$2*');   // Markdown's other italic

/** Markdown text → blocks (at most 300). Plain lines become text blocks; blank lines separate them. */
export function markdownToBlocks(md) {
  const blocks = [];
  const lines = String(md ?? '').replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length && blocks.length < MAX; i++) {
    const raw = lines[i];
    const fence = /^\s*```\s*([\w+-]{0,20})\s*$/.exec(raw);
    if (fence) {
      const body = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) { body.push(lines[i]); i += 1; }
      blocks.push({ id: id(), type: 'code', text: body.join('\n').slice(0, 4000), ...(fence[1] ? { lang: fence[1] } : {}) });
      continue;
    }
    if (!raw.trim()) continue;
    const lead = /^[ \t]*/.exec(raw)[0].replace(/\t/g, '  ').length;
    const indent = Math.min(3, Math.floor(lead / 2));
    const line = raw.trim();
    const withIndent = (b) => (indent ? { ...b, indent } : b);
    let m;
    if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) {
      const n = m[1].length;
      blocks.push({ id: id(), type: n === 1 ? 'h1' : n === 2 ? 'h' : 'h3', text: inlineIn(m[2]) });
    } else if (/^([-*_])(\s*\1){2,}$/.test(line)) {
      blocks.push({ id: id(), type: 'divider', text: '' });
    } else if ((m = /^[-*+]\s+\[([ xX])\]\s*(.*)$/.exec(line))) {
      blocks.push(withIndent({ id: id(), type: 'todo', text: inlineIn(m[2]), done: m[1].toLowerCase() === 'x' }));
    } else if ((m = /^[-*+]\s+(.*)$/.exec(line))) {
      blocks.push(withIndent({ id: id(), type: 'bullet', text: inlineIn(m[1]) }));
    } else if ((m = /^\d{1,9}[.)]\s+(.*)$/.exec(line))) {
      blocks.push(withIndent({ id: id(), type: 'numbered', text: inlineIn(m[1]) }));
    } else if ((m = /^>\s?(.*)$/.exec(line))) {
      const callout = /^💡\s*(.*)$/.exec(m[1]);
      blocks.push({ id: id(), type: callout ? 'callout' : 'quote', text: inlineIn(callout ? callout[1] : m[1]) });
    } else {
      blocks.push(withIndent({ id: id(), type: 'p', text: inlineIn(line) }));
    }
  }
  return blocks.map((b) => ({ ...b, text: String(b.text).slice(0, 4000) }));
}
