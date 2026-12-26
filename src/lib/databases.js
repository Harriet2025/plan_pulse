// Your own databases (supabase/databases.sql): tables people design themselves. A database has properties (columns)
// and rows; each row keeps its cells as { propertyId: value }. Values are read through coerce(), so changing a
// property's type never has to rewrite the rows: an old value is read the new way, and the next edit saves it so.
//
// Stored values by type:
//   text, url  'words'           number  12.5            select  'optionId'      multi  ['optionId', ...]
//   date       'YYYY-MM-DD'      checkbox true / false   rating  1..5

export const PROP_TYPES = [
  { id: 'text', label: 'Text' },
  { id: 'number', label: 'Number' },
  { id: 'select', label: 'Choice' },
  { id: 'multi', label: 'Tags' },
  { id: 'date', label: 'Date' },
  { id: 'checkbox', label: 'Tick box' },
  { id: 'url', label: 'Link' },
  { id: 'rating', label: 'Rating' },
];
export const typeOf = (id) => PROP_TYPES.find((t) => t.id === id) ?? PROP_TYPES[0];

export const COLORS = [
  { id: 'gray', hex: '#78716C' }, { id: 'brown', hex: '#A16207' }, { id: 'orange', hex: '#EA580C' },
  { id: 'yellow', hex: '#CA8A04' }, { id: 'green', hex: '#16A34A' }, { id: 'blue', hex: '#2563EB' },
  { id: 'purple', hex: '#9333EA' }, { id: 'pink', hex: '#DB2777' }, { id: 'red', hex: '#DC2626' },
];
export const colorHex = (id) => (COLORS.find((c) => c.id === id) ?? COLORS[0]).hex;

export const LIMITS = { databases: 50, properties: 30, rows: 5000, options: 50, name: 80, title: 200 };

export const newId = (p = 'p') => `${p}${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

/** A property. options: names (strings) or { name, color }. */
export function makeProp(name, type = 'text', options = []) {
  const prop = { id: newId('p'), name, type };
  if (type === 'select' || type === 'multi') {
    prop.options = options.map((o, i) => ({ id: newId('o'), name: typeof o === 'string' ? o : o.name, color: (typeof o === 'string' ? null : o.color) ?? COLORS[(i + 1) % COLORS.length].id }));
  }
  return prop;
}
export const makeOption = (prop, name) => ({ id: newId('o'), name, color: COLORS[((prop.options?.length ?? 0) + 1) % COLORS.length].id });

// ---- Reading values ----------------------------------------------------------

const optionFor = (prop, v) => {
  if (v === null || v === undefined || v === '') return null;
  const s = String(v);
  const opts = prop.options ?? [];
  return opts.find((o) => o.id === s) ?? opts.find((o) => o.name.toLowerCase() === s.trim().toLowerCase()) ?? null;
};
const TRUE = new Set(['true', 'yes', 'y', '1', 'done', 'x', '✓', '✔']);

/** A cell's value read as the property's current type (null when empty). */
export function coerce(prop, v) {
  if (v === undefined || v === null || v === '') return prop.type === 'checkbox' ? false : prop.type === 'multi' ? [] : null;
  switch (prop.type) {
    case 'number': {
      const n = typeof v === 'number' ? v : Number(String(Array.isArray(v) ? v[0] : v).replace(/[,\s]/g, ''));
      return Number.isFinite(n) ? n : null;
    }
    case 'rating': {
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n > 0 ? Math.min(5, n) : null;
    }
    case 'checkbox': return v === true || TRUE.has(String(v).trim().toLowerCase());
    case 'date': {
      const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v));
      return m ? m[1] : null;
    }
    case 'select': {
      const o = optionFor(prop, Array.isArray(v) ? v[0] : v);
      return o ? o.id : null;
    }
    case 'multi': {
      const list = Array.isArray(v) ? v : String(v).split(',');
      return [...new Set(list.map((x) => optionFor(prop, x)?.id).filter(Boolean))];
    }
    default: {   // text, url
      if (Array.isArray(v)) return v.map((x) => optionFor(prop, x)?.name ?? String(x)).join(', ');
      if (typeof v === 'boolean') return v ? 'Yes' : '';
      const o = (prop.options ?? []).find((x) => x.id === v);   // was a choice before
      return o ? o.name : String(v);
    }
  }
}

/** A cell as plain words: for search, sorting text and CSV. */
export function cellText(prop, v) {
  const c = coerce(prop, v);
  switch (prop.type) {
    case 'checkbox': return c ? 'Yes' : '';
    case 'select': return c ? optionFor(prop, c).name : '';
    case 'multi': return c.map((id) => optionFor(prop, id).name).join(', ');
    case 'number': case 'rating': return c === null ? '' : String(c);
    default: return c ?? '';
  }
}

/** A value typed or picked in the app, ready to save (undefined when it isn't valid). */
export function toValue(prop, raw) {
  if (raw === '' || raw === null || raw === undefined) return prop.type === 'checkbox' ? false : prop.type === 'multi' ? [] : null;
  if (prop.type === 'number') {
    const n = Number(String(raw).replace(/[,\s]/g, ''));
    return Number.isFinite(n) ? n : undefined;
  }
  if (prop.type === 'url') {
    const s = String(raw).trim();
    if (!s) return null;
    return /^https?:\/\//i.test(s) ? s : /^[\w-]+(\.[\w-]+)+/.test(s) ? `https://${s}` : undefined;
  }
  if (prop.type === 'text') return String(raw).slice(0, 2000);
  return coerce(prop, raw);
}

// ---- Changing a property's type -----------------------------------------------

/** The property as a new type. Text becoming a choice gets an option for each different value already in it. */
export function retype(prop, type, rows = []) {
  const next = { ...prop, type };
  if ((type === 'select' || type === 'multi') && !(prop.options?.length)) {
    const names = [];
    for (const r of rows) {
      const raw = r.cells?.[prop.id];
      const parts = type === 'multi' ? String(cellText(prop, raw)).split(',') : [cellText(prop, raw)];
      for (const p of parts) {
        const n = p.trim().slice(0, 60);
        if (n && !names.some((x) => x.toLowerCase() === n.toLowerCase())) names.push(n);
        if (names.length >= LIMITS.options) break;
      }
    }
    next.options = names.map((n, i) => ({ id: newId('o'), name: n, color: COLORS[(i + 1) % COLORS.length].id }));
  }
  return next;
}

// ---- Search, filter, sort, group ------------------------------------------------

/**
 * filter: { prop, value }. Choice: an option id (or '' for empty). Tags: an option id. Tick box: 'yes' | 'no'.
 * Date: 'past' | 'week' | 'empty' (today is a 'YYYY-MM-DD' key). Text, link: words it contains. Number, rating: at least.
 */
export function filterRows(rows, props, { query = '', filter = null, today = null } = {}) {
  const q = query.trim().toLowerCase();
  const prop = filter?.prop ? props.find((p) => p.id === filter.prop) : null;
  return rows.filter((r) => {
    if (q) {
      const hay = [r.title, r.notes, ...props.map((p) => cellText(p, r.cells?.[p.id]))].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (prop && filter.value !== undefined && filter.value !== null && filter.value !== 'any') {
      const v = coerce(prop, r.cells?.[prop.id]);
      switch (prop.type) {
        case 'select': return filter.value === '' ? v === null : v === filter.value;
        case 'multi': return filter.value === '' ? !v.length : v.includes(filter.value);
        case 'checkbox': return filter.value === 'yes' ? v : !v;
        case 'date': {
          if (filter.value === 'empty') return !v;
          if (!v || !today) return false;
          if (filter.value === 'past') return v < today;
          const end = new Date(`${today}T12:00:00`); end.setDate(end.getDate() + 7);
          return v >= today && v <= end.toISOString().slice(0, 10);
        }
        case 'number': case 'rating': return v !== null && v >= Number(filter.value);
        default: return String(v ?? '').toLowerCase().includes(String(filter.value).toLowerCase());
      }
    }
    return true;
  });
}

/** sort: { prop: 'title' | propertyId, dir: 'asc' | 'desc' }. Empty values always go last. Without a sort: the row order. */
export function sortRows(rows, props, sort) {
  const byPos = (a, b) => (a.position - b.position) || (a.id - b.id);
  if (!sort?.prop) return [...rows].sort(byPos);
  const dir = sort.dir === 'desc' ? -1 : 1;
  const prop = sort.prop === 'title' ? { id: 'title', type: 'text' } : props.find((p) => p.id === sort.prop);
  if (!prop) return [...rows].sort(byPos);
  const key = (r) => {
    if (prop.id === 'title') return r.title?.trim() ? r.title.toLowerCase() : null;
    const v = coerce(prop, r.cells?.[prop.id]);
    if (prop.type === 'select') return v ? prop.options.findIndex((o) => o.id === v) : null;
    if (prop.type === 'multi') return v.length ? v.map((id) => optionFor(prop, id).name).join(', ').toLowerCase() : null;
    if (prop.type === 'checkbox') return v ? 1 : 0;
    if (typeof v === 'string') return v.trim() ? v.toLowerCase() : null;
    return v;
  };
  return [...rows].sort((a, b) => {
    const x = key(a); const y = key(b);
    if (x === null && y === null) return byPos(a, b);
    if (x === null) return 1;
    if (y === null) return -1;
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
    return c * dir || byPos(a, b);
  });
}

/** Columns for the board: one per choice (in order), then "No <name>". A tick box gives Done and Not done. */
export function groupRows(rows, prop) {
  if (!prop) return [];
  if (prop.type === 'checkbox') {
    return [
      { id: 'no', name: 'Not done', color: 'gray', rows: rows.filter((r) => !coerce(prop, r.cells?.[prop.id])) },
      { id: 'yes', name: 'Done', color: 'green', rows: rows.filter((r) => coerce(prop, r.cells?.[prop.id])) },
    ];
  }
  const cols = (prop.options ?? []).map((o) => ({ id: o.id, name: o.name, color: o.color, rows: [] }));
  const none = { id: '', name: `No ${prop.name.toLowerCase()}`, color: 'gray', rows: [] };
  for (const r of rows) {
    const v = coerce(prop, r.cells?.[prop.id]);
    const first = Array.isArray(v) ? v[0] : v;
    (cols.find((c) => c.id === first) ?? none).rows.push(r);
  }
  return none.rows.length ? [...cols, none] : cols;
}
export const groupable = (props) => props.filter((p) => p.type === 'select' || p.type === 'checkbox');

/** The total line under a number or rating column, or under a tick box: { label } or null. */
export function columnSummary(rows, prop) {
  if (prop.type === 'number') {
    const vals = rows.map((r) => coerce(prop, r.cells?.[prop.id])).filter((v) => v !== null);
    if (!vals.length) return null;
    const sum = vals.reduce((a, b) => a + b, 0);
    return { label: `Sum ${Number(sum.toFixed(2)).toLocaleString('en')}` };
  }
  if (prop.type === 'rating') {
    const vals = rows.map((r) => coerce(prop, r.cells?.[prop.id])).filter((v) => v !== null);
    return vals.length ? { label: `Avg ${(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)}` } : null;
  }
  if (prop.type === 'checkbox' && rows.length) {
    const done = rows.filter((r) => coerce(prop, r.cells?.[prop.id])).length;
    return { label: `${done} of ${rows.length}` };
  }
  return null;
}

// ---- CSV -------------------------------------------------------------------------

const safe = (s) => {
  let t = String(s ?? '');
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;   // a spreadsheet must not read it as a formula
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
export function toCsv(db, rows) {
  const props = db.properties ?? [];
  const head = ['Name', ...props.map((p) => p.name), 'Notes'];
  const lines = rows.map((r) => [r.title, ...props.map((p) => cellText(p, r.cells?.[p.id])), r.notes ?? ''].map(safe).join(','));
  return [head.map(safe).join(','), ...lines].join('\r\n');
}

/** Reads CSV text into rows of strings. Handles quotes, commas and line breaks inside quotes, and a leading BOM. */
export function parseCsv(text) {
  const s = String(text ?? '').replace(/^\uFEFF/, '');
  const out = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); out.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); out.push(row); }
  return out.filter((r) => r.some((c) => c.trim() !== ''));
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DMY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const toIso = (s) => {
  const t = s.trim();
  if (ISO.test(t)) return t;
  const m = DMY.exec(t);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
};

/**
 * A spreadsheet's CSV as a new database: the first column becomes each row's name, the rest become properties whose
 * type is guessed from what is in them. Returns { properties, rows: [{ title, cells, notes }], skipped }.
 */
export function fromCsv(text) {
  const all = parseCsv(text);
  if (all.length < 1) throw new Error('That file is empty.');
  const [head, ...body] = all;
  const rows = body.slice(0, LIMITS.rows);
  const notesCol = head.findIndex((h, i) => i > 0 && h.trim().toLowerCase() === 'notes');
  const cols = head.map((h, i) => ({ i, name: (h.trim() || `Column ${i + 1}`).slice(0, 60) }))
    .filter((c) => c.i > 0 && c.i !== notesCol).slice(0, LIMITS.properties);
  const properties = cols.map(({ i, name }) => {
    const vals = rows.map((r) => (r[i] ?? '').trim()).filter(Boolean);
    const distinct = [...new Set(vals.map((v) => v.toLowerCase()))];
    let type = 'text';
    if (vals.length && vals.every((v) => /^-?[\d,]*\.?\d+$/.test(v.replace(/\s/g, ''))) && !vals.some((v) => /^0\d/.test(v))) type = 'number';   // 024... is a phone number
    else if (vals.length && vals.every((v) => toIso(v))) type = 'date';
    else if (vals.length && vals.every((v) => /^(yes|no|true|false|y|n|done|x|✓)$/i.test(v))) type = 'checkbox';
    else if (vals.length && vals.every((v) => /^https?:\/\//i.test(v))) type = 'url';
    else if (vals.length >= 3 && distinct.length <= 12 && distinct.length < vals.length && vals.every((v) => v.length <= 40)) type = 'select';
    const names = [];
    if (type === 'select') for (const v of vals) if (!names.some((n) => n.toLowerCase() === v.toLowerCase())) names.push(v);
    return { col: i, prop: makeProp(name, type, names) };
  });
  return {
    properties: properties.map((p) => p.prop),
    rows: rows.map((r) => {
      const cells = {};
      for (const { col, prop } of properties) {
        const raw = (r[col] ?? '').trim();
        if (!raw) continue;
        const v = prop.type === 'date' ? toIso(raw) : prop.type === 'checkbox' ? /^(yes|true|y|done|x|✓)$/i.test(raw) : toValue(prop, raw);
        if (v !== undefined && v !== null) cells[prop.id] = v;
      }
      return { title: (r[0] ?? '').trim().slice(0, LIMITS.title), cells, notes: notesCol > 0 ? (r[notesCol] ?? '').trim().slice(0, 20000) : '' };
    }),
    skipped: Math.max(0, body.length - LIMITS.rows),
  };
}

// ---- Templates ------------------------------------------------------------------------

const T = (id, name, icon, description, build, view = 'table') => ({ id, name, icon, description, build, view });
/** Each template's build() makes fresh property ids; groupBy is the first choice property. */
export const TEMPLATES = [
  T('reading', 'Reading list', '📚', 'Books to read, reading now and finished, with ratings.', () => [
    makeProp('Author'), makeProp('Status', 'select', [{ name: 'To read', color: 'gray' }, { name: 'Reading', color: 'blue' }, { name: 'Finished', color: 'green' }]),
    makeProp('Rating', 'rating'), makeProp('Finished on', 'date'), makeProp('Genre', 'multi', ['Faith', 'Business', 'Novel', 'Self-help']),
  ], 'board'),
  T('jobs', 'Job applications', '💼', 'Where you applied, when, and what came back.', () => [
    makeProp('Company'), makeProp('Stage', 'select', [{ name: 'To apply', color: 'gray' }, { name: 'Applied', color: 'blue' }, { name: 'Interview', color: 'yellow' }, { name: 'Offer', color: 'green' }, { name: 'No', color: 'red' }]),
    makeProp('Applied on', 'date'), makeProp('Salary', 'number'), makeProp('Link', 'url'), makeProp('Follow up', 'checkbox'),
  ], 'board'),
  T('clients', 'Client list', '🤝', 'Customers, what they bought and when to call back.', () => [
    makeProp('Phone'), makeProp('Status', 'select', [{ name: 'Lead', color: 'gray' }, { name: 'Customer', color: 'green' }, { name: 'Repeat', color: 'purple' }]),
    makeProp('Spent', 'number'), makeProp('Call back on', 'date'), makeProp('Area'),
  ]),
  T('recipes', 'Recipes', '🍲', 'Dishes you cook, how long they take and what goes in.', () => [
    makeProp('Type', 'select', ['Breakfast', 'Main', 'Soup', 'Snack', 'Drink']), makeProp('Minutes', 'number'),
    makeProp('Serves', 'number'), makeProp('Tried it', 'checkbox'), makeProp('Rating', 'rating'),
  ]),
  T('courses', 'Course tracker', '🎓', 'Courses, deadlines, scores and what is done.', () => [
    makeProp('Code'), makeProp('Status', 'select', [{ name: 'Not started', color: 'gray' }, { name: 'In progress', color: 'blue' }, { name: 'Done', color: 'green' }]),
    makeProp('Deadline', 'date'), makeProp('Score', 'number'), makeProp('Credits', 'number'),
  ], 'board'),
  T('stock', 'Inventory', '📦', 'What you have in stock, what it costs and when to reorder.', () => [
    makeProp('Category', 'select', ['Food', 'Packaging', 'Cleaning', 'Other']), makeProp('In stock', 'number'),
    makeProp('Cost each', 'number'), makeProp('Reorder', 'checkbox'), makeProp('Supplier'),
  ]),
];
export const BLANK = T('blank', 'Untitled database', '🗂️', 'Start with a name column and add your own.', () => [makeProp('Notes')]);

/** The fields to create a database from a template. */
export function fromTemplate(t) {
  const properties = t.build();
  const group = properties.find((p) => p.type === 'select');
  return { name: t.name, icon: t.icon, description: t.description, properties, views: { view: group ? t.view : 'table', groupBy: group?.id ?? null } };
}
