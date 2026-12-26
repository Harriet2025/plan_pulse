import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowUpDown, Database, Download, FileSpreadsheet, Filter, Maximize2, Plus, Search, SquareKanban, Table2, Trash2,
} from 'lucide-react';
import * as api from '../../api';
import { useApp } from '../../context/AppContext';
import {
  BLANK, LIMITS, TEMPLATES, cellText, coerce, columnSummary, filterRows, fromCsv, fromTemplate, groupRows, groupable, makeProp, sortRows, toCsv, typeOf,
} from '../../lib/databases';
import { cn, localDate } from '../../lib/utils';
import { TwoTapButton, cardShadow, heroStyle } from '../ui';
import { CellEditor, Chip, PropertyDialog, RowDialog } from './DbFields';

// Your own databases (supabase/databases.sql): a home with your databases and templates, and each database as a
// table or a board. The list lives in AppContext; a database's rows are loaded when it is opened.

const card = 'rounded-3xl border border-oat bg-soft p-5';
const tabCls = (on) => cn('inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-bold transition-colors', on ? 'bg-soft text-charcoal shadow-sm' : 'text-muted hover:text-charcoal');
const toolCls = 'inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-oat bg-soft px-2.5 text-xs font-bold text-charcoal hover:border-rust disabled:opacity-50';
/** The last character typed in the icon box (an emoji can be several code points). */
const lastSymbol = (s) => {
  const t = String(s ?? '').trim();
  if (!t) return null;
  try { return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t)].pop().segment.slice(0, 16); } catch { return [...t].pop(); }
};

export default function DatabasesView() {
  const { dbs, dbFocus, consumeDbFocus } = useApp();
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    if (!dbFocus) return;
    setOpenId(dbFocus.id);
    consumeDbFocus();
  }, [dbFocus, consumeDbFocus]);

  if (dbs === null) {
    return (
      <div className={cn(card, 'mx-auto max-w-xl text-center')} style={cardShadow}>
        <Database className="mx-auto h-8 w-8 text-rust" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-extrabold text-charcoal">Databases aren't ready yet</h2>
        <p className="mt-1 text-sm text-muted">Daylo couldn't load them just now. Check your connection and reload the page.</p>
      </div>
    );
  }
  const db = openId ? dbs.find((d) => d.id === openId) : null;
  if (db) return <DbScreen key={db.id} db={db} back={() => setOpenId(null)} />;
  return <DbHome open={setOpenId} />;
}

// ---- Home: your databases, templates, bring in a spreadsheet ---------------------------------------------

function DbHome({ open }) {
  const { dbs, createDb, toast } = useApp();
  const file = useRef(null);
  const [busy, setBusy] = useState(false);
  const full = dbs.length >= LIMITS.databases;

  const make = async (fields, rows) => {
    if (full) { toast(`You can have up to ${LIMITS.databases} databases. Delete one you no longer use first.`); return; }
    setBusy(true);
    const db = await createDb(fields, rows);
    setBusy(false);
    if (db) open(db.id);
  };
  const importCsv = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast('That file is over 5 MB. Split it into smaller files first.'); return; }
    try {
      const { properties, rows, skipped } = fromCsv(await f.text());
      if (!rows.length) { toast('That file has headings but no rows.'); return; }
      await make({ name: f.name.replace(/\.csv$/i, '').slice(0, LIMITS.name) || 'Imported', icon: '📄', properties, views: { view: 'table' } }, rows);
      if (skipped) toast(`Brought in the first ${LIMITS.rows} rows; ${skipped} more were left out.`);
    } catch (err) {
      toast(err.message || 'Daylo couldn\u2019t read that file.');
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-5">
      <section className="relative overflow-hidden rounded-3xl p-5 text-white md:p-6" style={heroStyle} aria-label="Databases">
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-white/70">Databases</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold">{dbs.length ? 'Your databases' : 'Track anything, your way'}</h2>
        <p className="mt-1 max-w-xl text-sm text-white/80">
          Make a table for whatever Daylo doesn't have a section for: books, clients, job applications, stock, recipes.
          Choose the columns, then see it as a table or a board.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => make(fromTemplate(BLANK))}
            className="inline-flex items-center gap-1.5 rounded-xl bg-soft px-4 py-2.5 text-sm font-extrabold text-rust-dark hover:bg-panel disabled:opacity-60">
            <Plus className="h-4 w-4" aria-hidden="true" />New database
          </button>
          <button type="button" disabled={busy} onClick={() => file.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-white/25 disabled:opacity-60">
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />Bring in a spreadsheet (CSV)
          </button>
          <input ref={file} type="file" accept=".csv,text/csv" onChange={importCsv} className="hidden" aria-label="Spreadsheet file" />
        </div>
      </section>

      {dbs.length > 0 && (
        <section aria-labelledby="myDbsH">
          <h3 id="myDbsH" className="text-sm font-extrabold text-charcoal">Yours <span className="font-bold text-muted">· {dbs.length}</span></h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dbs.map((d) => (
              <li key={d.id} className="min-w-0">
                <button type="button" onClick={() => open(d.id)} className="flex h-full w-full items-start gap-3 rounded-2xl border border-oat bg-soft p-4 text-left transition-colors hover:border-rust" style={cardShadow}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-panel text-xl" aria-hidden="true">{d.icon || '🗂️'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-charcoal">{d.name}</span>
                    <span className="mt-0.5 block text-xs text-muted">{d.rowCount} row{d.rowCount === 1 ? '' : 's'} · {d.properties.length} column{d.properties.length === 1 ? '' : 's'} · {d.views?.view === 'board' ? 'Board' : 'Table'}</span>
                    {d.description && <span className="mt-1 line-clamp-2 block text-xs text-muted">{d.description}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="tplH">
        <h3 id="tplH" className="text-sm font-extrabold text-charcoal">Start from a template</h3>
        <p className="mt-0.5 text-xs text-muted">Each one is only a start: rename, add or remove any column afterwards.</p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TEMPLATES.map((t) => {
            const props = t.build();
            return (
              <li key={t.id} className="min-w-0">
                <button type="button" disabled={busy} onClick={() => make(fromTemplate(t))} aria-label={`Use the ${t.name} template`}
                  className="flex h-full w-full flex-col rounded-2xl border border-dashed border-oat bg-ivory p-4 text-left transition-colors hover:border-rust hover:bg-soft disabled:opacity-60">
                  <span className="flex items-center gap-2 text-sm font-extrabold text-charcoal"><span className="text-lg" aria-hidden="true">{t.icon}</span>{t.name}</span>
                  <span className="mt-1 text-xs text-muted">{t.description}</span>
                  <span className="mt-2 flex flex-wrap gap-1">
                    {props.map((p) => <span key={p.id} className="rounded-full bg-oat/60 px-2 py-0.5 text-[10px] font-semibold text-charcoal">{p.name}</span>)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

// ---- One database ------------------------------------------------------------------------------------

function DbScreen({ db, back }) {
  const { updateDb, deleteDb, countDbRows, toast, now } = useApp();
  const today = localDate(now);
  const [rows, setRows] = useState(null);
  const [query, setQuery] = useState('');
  const [rowOpen, setRowOpen] = useState(null);     // a row
  const [propOpen, setPropOpen] = useState(null);   // { prop, isNew }
  const [focusRow, setFocusRow] = useState(null);   // id of a new row whose name to focus
  const views = db.views ?? {};
  const props = db.properties;
  const view = views.view === 'board' ? 'board' : 'table';

  const load = async () => {
    try { setRows(await api.getDbRows(db.id)); } catch (e) { toast(e.message); setRows((r) => r ?? []); }
  };
  useEffect(() => { load(); }, [db.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (rows) countDbRows(db.id, rows.length); }, [rows?.length]);   // eslint-disable-line react-hooks/exhaustive-deps

  const setViews = (patch) => updateDb(db.id, { views: { ...views, ...patch } });
  const filterProp = views.filter?.prop ? props.find((p) => p.id === views.filter.prop) : null;
  const shown = useMemo(() => (rows ? sortRows(filterRows(rows, props, { query, filter: filterProp ? views.filter : null, today }), props, views.sort) : []),
    [rows, props, query, views.filter, views.sort, today, filterProp]);
  const groupProp = props.find((p) => p.id === views.groupBy && (p.type === 'select' || p.type === 'checkbox')) ?? groupable(props)[0] ?? null;

  // ---- rows
  const saveRow = async (row, patch) => {
    setRows((list) => list.map((r) => (r.id === row.id ? { ...r, ...patch } : r)));
    try { await api.updateDbRow(row.id, patch); return true; } catch (e) { toast(e.message); load(); return false; }
  };
  const saveCell = (row, propId, v) => saveRow(row, { cells: { ...row.cells, [propId]: v } });
  const addRow = async (cells = {}, title = '') => {
    if (rows.length >= LIMITS.rows) { toast(`A database can hold up to ${LIMITS.rows} rows.`); return null; }
    try {
      const position = rows.reduce((m, r) => Math.max(m, r.position), 0) + 1;
      const r = await api.createDbRow(db.id, { title, cells, position });
      setRows((list) => [...list, r]);
      return r;
    } catch (e) { toast(e.message); return null; }
  };
  const newRow = async (cells = {}) => {
    if (view === 'board') { const r = await addRow(cells); if (r) setRowOpen(r); return; }
    const r = await addRow(cells);
    if (r) setFocusRow(r.id);
  };
  const deleteRow = async (row) => {
    try { await api.deleteDbRow(row.id); setRows((list) => list.filter((r) => r.id !== row.id)); toast('Row deleted.'); return true; } catch (e) { toast(e.message); return false; }
  };

  // ---- properties
  const saveProp = async (prop, hide) => {
    const exists = props.some((p) => p.id === prop.id);
    if (!exists && props.length >= LIMITS.properties) { toast(`A database can have up to ${LIMITS.properties} columns.`); return false; }
    if (props.some((p) => p.id !== prop.id && p.name.toLowerCase() === prop.name.toLowerCase())) { toast(`There is already a column called ${prop.name}.`); return false; }
    const next = exists ? props.map((p) => (p.id === prop.id ? prop : p)) : [...props, prop];
    const hidden = new Set(views.hidden ?? []);
    if (hide) hidden.add(prop.id); else hidden.delete(prop.id);
    const nextViews = { ...views, hidden: [...hidden] };
    if (nextViews.filter?.prop === prop.id) nextViews.filter = null;   // its values may mean something else now
    return updateDb(db.id, { properties: next, views: nextViews }, exists ? 'Column saved.' : 'Column added.');
  };
  const deleteProp = async (prop) => {
    const v = { ...views, hidden: (views.hidden ?? []).filter((id) => id !== prop.id) };
    if (v.sort?.prop === prop.id) v.sort = null;
    if (v.filter?.prop === prop.id) v.filter = null;
    if (v.groupBy === prop.id) v.groupBy = null;
    return updateDb(db.id, { properties: props.filter((p) => p.id !== prop.id), views: v }, 'Column deleted.');
  };

  const download = () => {
    const blob = new Blob([`\ufeff${toCsv(db, shown)}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `${db.name.replace(/[^\w\- ]+/g, '').trim() || 'database'}.csv` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={back} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-bold text-muted hover:bg-panel hover:text-charcoal">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />All databases
        </button>
        <TwoTapButton onConfirm={async () => { if (await deleteDb(db.id)) back(); }} icon={Trash2} label="Delete database"
          confirmText={`Tap again to delete ${db.name} and its ${rows?.length ?? db.rowCount} rows`}
          className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-muted hover:text-danger">Delete database</TwoTapButton>
      </div>

      <header className="flex items-start gap-3">
        <input value={db.icon ?? ''} onChange={(e) => updateDb(db.id, { icon: lastSymbol(e.target.value) })} aria-label="Icon (an emoji)"
          className="h-12 w-12 shrink-0 rounded-xl border border-transparent bg-panel text-center text-2xl hover:border-oat focus:border-rust focus:outline-none" maxLength={8} />
        <div className="min-w-0 flex-1">
          <NameInput db={db} save={(name) => updateDb(db.id, { name })} toast={toast} />
          <DescInput db={db} save={(description) => updateDb(db.id, { description })} />
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl border border-oat bg-panel p-1" role="group" aria-label="Show as">
          <button type="button" aria-pressed={view === 'table'} onClick={() => setViews({ view: 'table' })} className={tabCls(view === 'table')}><Table2 className="h-4 w-4" aria-hidden="true" />Table</button>
          <button type="button" aria-pressed={view === 'board'} onClick={() => {
            if (!groupable(props).length) { toast('A board needs a Choice or Tick box column to group by. Add one with + Column.'); return; }
            setViews({ view: 'board', groupBy: groupProp?.id ?? null });
          }} className={tabCls(view === 'board')}><SquareKanban className="h-4 w-4" aria-hidden="true" />Board</button>
        </div>
        <label className="relative min-w-[160px] flex-1 sm:max-w-xs">
          <span className="sr-only">Search this database</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="field !py-1.5 !pl-8" />
        </label>
        <FilterControl props={props} filter={views.filter} setFilter={(filter) => setViews({ filter })} />
        <label className={toolCls}>
          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">Sort by</span>
          <select value={views.sort?.prop ? `${views.sort.prop}:${views.sort.dir}` : ''} onChange={(e) => {
            const [prop, dir] = e.target.value.split(':');
            setViews({ sort: prop ? { prop, dir } : null });
          }} className="cursor-pointer bg-transparent text-xs font-bold focus:outline-none" aria-label="Sort by">
            <option value="">Your order</option>
            {[{ id: 'title', name: 'Name', type: 'text' }, ...props.filter((p) => p.type !== 'url')].map((p) => (
              <optgroup key={p.id} label={p.name}>
                <option value={`${p.id}:asc`}>{p.name}: {p.type === 'number' || p.type === 'rating' ? 'low to high' : p.type === 'date' ? 'earliest first' : p.type === 'checkbox' ? 'not done first' : p.type === 'select' ? 'in choice order' : 'A to Z'}</option>
                <option value={`${p.id}:desc`}>{p.name}: {p.type === 'number' || p.type === 'rating' ? 'high to low' : p.type === 'date' ? 'latest first' : p.type === 'checkbox' ? 'done first' : p.type === 'select' ? 'reversed' : 'Z to A'}</option>
              </optgroup>
            ))}
          </select>
        </label>
        {view === 'board' && groupable(props).length > 1 && (
          <label className={toolCls}>
            <span>Group by</span>
            <select value={groupProp?.id ?? ''} onChange={(e) => setViews({ groupBy: e.target.value })} className="cursor-pointer bg-transparent text-xs font-bold focus:outline-none" aria-label="Group by">
              {groupable(props).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
        <span className="flex-1" />
        <button type="button" onClick={download} disabled={!shown.length} className={toolCls}><Download className="h-3.5 w-3.5" aria-hidden="true" />CSV</button>
        <button type="button" onClick={() => setPropOpen({ prop: makeProp(`Column ${props.length + 1}`), isNew: true })} disabled={props.length >= LIMITS.properties} className={toolCls}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />Column
        </button>
        <button type="button" onClick={() => newRow()} disabled={!rows}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-rust px-3 text-xs font-extrabold text-white hover:bg-rust-strong disabled:opacity-60">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />New row
        </button>
      </div>

      {rows === null ? <p className="py-10 text-center text-sm text-muted">Loading…</p>
        : view === 'board' && groupProp
          ? <Board db={db} rows={shown} prop={groupProp} open={setRowOpen} move={(row, v) => saveCell(row, groupProp.id, v)} add={(v) => newRow({ [groupProp.id]: v })} />
          : <Table db={db} rows={shown} all={rows} query={query} saveRow={saveRow} saveCell={saveCell} open={setRowOpen} editProp={(p) => setPropOpen({ prop: p })}
            addProp={() => setPropOpen({ prop: makeProp(`Column ${props.length + 1}`), isNew: true })} newRow={() => newRow()} focusRow={focusRow} focused={() => setFocusRow(null)} toast={toast} />}

      {rowOpen && (
        <RowDialog key={rowOpen.id} db={db} row={rows.find((r) => r.id === rowOpen.id) ?? rowOpen} toast={toast} onClose={() => setRowOpen(null)}
          onSave={(f) => saveRow(rowOpen, f).then((ok) => { if (ok) toast('Saved.'); return ok; })}
          onDelete={() => deleteRow(rowOpen)}
          onDuplicate={async (f) => { const r = await addRow(f.cells, f.title ? `${f.title} (copy)`.slice(0, LIMITS.title) : ''); if (r && f.notes) await saveRow(r, { notes: f.notes }); if (r) toast('Duplicated.'); return !!r; }} />
      )}
      {propOpen && (
        <PropertyDialog key={propOpen.prop.id} db={db} prop={propOpen.prop} rows={rows ?? []} isNew={!!propOpen.isNew} onClose={() => setPropOpen(null)}
          onSave={saveProp} onDelete={() => deleteProp(propOpen.prop)} />
      )}
    </div>
  );
}

function NameInput({ db, save, toast }) {
  const [v, setV] = useState(db.name);
  useEffect(() => setV(db.name), [db.name]);
  const commit = () => {
    const n = v.trim();
    if (!n) { toast('Give the database a name.'); setV(db.name); return; }
    if (n !== db.name) save(n);
  };
  return (
    <input value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} maxLength={LIMITS.name}
      aria-label="Database name" className="w-full rounded-lg border border-transparent bg-transparent px-1 font-display text-2xl font-extrabold text-charcoal hover:border-oat focus:border-rust focus:outline-none" />
  );
}
function DescInput({ db, save }) {
  const [v, setV] = useState(db.description ?? '');
  useEffect(() => setV(db.description ?? ''), [db.description]);
  return (
    <input value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v.trim() !== (db.description ?? '')) save(v.trim()); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      maxLength={500} placeholder="Add a description" aria-label="Description"
      className="mt-0.5 w-full rounded-lg border border-transparent bg-transparent px-1 text-sm text-muted placeholder:text-faint hover:border-oat focus:border-rust focus:outline-none" />
  );
}

/** One filter at a time: a column, then what to keep. */
function FilterControl({ props, filter, setFilter }) {
  const prop = filter?.prop ? props.find((p) => p.id === filter.prop) : null;
  const usable = props.filter((p) => p.type !== 'url');
  const values = !prop ? [] : prop.type === 'select' || prop.type === 'multi'
    ? [...prop.options.map((o) => ({ v: o.id, l: o.name })), { v: '', l: `No ${prop.name.toLowerCase()}` }]
    : prop.type === 'checkbox' ? [{ v: 'yes', l: 'Ticked' }, { v: 'no', l: 'Not ticked' }]
      : prop.type === 'date' ? [{ v: 'past', l: 'Before today' }, { v: 'week', l: 'Next 7 days' }, { v: 'empty', l: 'No date' }]
        : prop.type === 'rating' ? [1, 2, 3, 4, 5].map((n) => ({ v: String(n), l: `${n}+ stars` }))
          : null;
  return (
    <span className={cn(toolCls, prop && 'border-rust bg-rust/10 text-rust-dark')}>
      <Filter className="h-3.5 w-3.5" aria-hidden="true" />
      <select value={prop?.id ?? ''} onChange={(e) => {
        const p = props.find((x) => x.id === e.target.value);
        setFilter(p ? { prop: p.id, value: p.type === 'checkbox' ? 'yes' : p.type === 'date' ? 'week' : (p.type === 'select' || p.type === 'multi') ? (p.options[0]?.id ?? '') : p.type === 'rating' ? '4' : '' } : null);
      }} className="max-w-[9rem] cursor-pointer bg-transparent text-xs font-bold focus:outline-none" aria-label="Filter by">
        <option value="">Filter</option>
        {usable.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {prop && values && (
        <select value={filter.value ?? ''} onChange={(e) => setFilter({ ...filter, value: e.target.value })} className="max-w-[9rem] cursor-pointer bg-transparent text-xs font-bold focus:outline-none" aria-label={`Show ${prop.name}`}>
          {values.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}
        </select>
      )}
      {prop && !values && (
        <input value={filter.value ?? ''} onChange={(e) => setFilter({ ...filter, value: e.target.value })} placeholder={prop.type === 'number' ? 'at least' : 'contains'}
          inputMode={prop.type === 'number' ? 'decimal' : undefined} aria-label={`${prop.name} ${prop.type === 'number' ? 'at least' : 'contains'}`}
          className="w-20 rounded border border-oat bg-soft px-1.5 py-0.5 text-xs font-semibold focus:border-rust focus:outline-none" />
      )}
    </span>
  );
}

// ---- Table -------------------------------------------------------------------------------------------

function Table({ db, rows, all, query, saveRow, saveCell, open, editProp, addProp, newRow, focusRow, focused, toast }) {
  const hidden = new Set(db.views?.hidden ?? []);
  const cols = db.properties.filter((p) => !hidden.has(p.id));
  const width = (p) => (p.type === 'checkbox' ? 'w-24' : p.type === 'rating' ? 'w-36' : p.type === 'number' ? 'w-32' : p.type === 'date' ? 'w-40' : 'min-w-[11rem]');
  const summaries = cols.map((p) => columnSummary(rows, p));
  return (
    <div className="relative overflow-x-auto rounded-2xl border border-oat bg-soft" style={cardShadow}>
      <table className="w-full min-w-max border-collapse text-sm">
        <thead>
          <tr className="border-b border-oat bg-panel/60 text-left">
            <th scope="col" className="sticky left-0 z-10 min-w-[10rem] bg-panel px-3 py-2 sm:min-w-[14rem] text-[11px] font-bold uppercase tracking-wide text-muted">Name</th>
            {cols.map((p) => (
              <th key={p.id} scope="col" className={cn('px-1 py-1', width(p))}>
                <button type="button" onClick={() => editProp(p)} title={`${typeOf(p.type).label} · click to edit`}
                  className="flex w-full items-center gap-1 rounded-md px-2 py-1 text-left text-[11px] font-bold uppercase tracking-wide text-muted hover:bg-oat/60 hover:text-charcoal">
                  <span className="truncate">{p.name}</span><span className="sr-only">({typeOf(p.type).label}), edit column</span>
                </button>
              </th>
            ))}
            <th scope="col" className="w-12 px-1 py-1">
              <button type="button" onClick={addProp} aria-label="Add a column" disabled={db.properties.length >= LIMITS.properties}
                className="grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-oat/60 hover:text-charcoal disabled:opacity-40"><Plus className="h-4 w-4" aria-hidden="true" /></button>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="group border-b border-oat/70 last:border-b-0 hover:bg-panel/40">
              <td className="sticky left-0 z-10 bg-soft px-1 py-0.5 group-hover:bg-panel">
                <span className="flex items-center gap-0.5">
                  <TitleCell row={r} save={(title) => saveRow(r, { title })} autoFocus={focusRow === r.id} focused={focused} />
                  <button type="button" onClick={() => open(r)} aria-label={`Open ${r.title || 'untitled row'}`} title="Open"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-faint opacity-60 hover:bg-oat/60 hover:text-charcoal group-hover:opacity-100">
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              </td>
              {cols.map((p) => (
                <td key={p.id} className="px-1 py-0.5 align-middle">
                  <CellEditor prop={p} value={r.cells?.[p.id]} onCommit={(v) => saveCell(r, p.id, v)} compact toast={toast} />
                </td>
              ))}
              <td />
            </tr>
          ))}
          {!rows.length && (
            <tr><td colSpan={cols.length + 2} className="px-4 py-8 text-center text-sm text-muted">
              {all.length ? (query ? `Nothing matches \u201c${query}\u201d.` : 'No rows match this filter.') : 'No rows yet. Add the first one.'}
            </td></tr>
          )}
        </tbody>
        <tfoot>
          <tr className="border-t border-oat">
            <td className="sticky left-0 z-10 bg-soft px-1 py-1">
              <button type="button" onClick={newRow} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] font-semibold text-muted hover:bg-panel hover:text-charcoal">
                <Plus className="h-4 w-4" aria-hidden="true" />New row
              </button>
              <span className="ml-1 text-[11px] text-faint">{rows.length}{rows.length !== all.length ? ` of ${all.length}` : ''}</span>
            </td>
            {cols.map((p, i) => <td key={p.id} className={cn('px-3 py-1 text-[11px] font-semibold text-muted', (p.type === 'number') && 'text-right')}>{summaries[i]?.label ?? ''}</td>)}
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function TitleCell({ row, save, autoFocus, focused }) {
  const [v, setV] = useState(row.title);
  const ref = useRef(null);
  useEffect(() => setV(row.title), [row.title]);
  useEffect(() => { if (autoFocus) { ref.current?.focus(); focused(); } }, [autoFocus]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input ref={ref} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v.trim() !== row.title) save(v.trim()); }}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setV(row.title); e.currentTarget.blur(); } }}
      maxLength={LIMITS.title} placeholder="Untitled" aria-label="Name"
      className="w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 py-1 font-semibold text-charcoal placeholder:font-normal placeholder:text-faint hover:border-oat focus:border-rust focus:bg-soft focus:outline-none" />
  );
}

// ---- Board -------------------------------------------------------------------------------------------

function Board({ db, rows, prop, open, move, add }) {
  const cols = groupRows(rows, prop);
  const [over, setOver] = useState(null);
  const shownProps = db.properties.filter((p) => p.id !== prop.id && !(db.views?.hidden ?? []).includes(p.id)).slice(0, 3);
  const valueFor = (colId) => (prop.type === 'checkbox' ? colId === 'yes' : colId || null);
  const drop = (colId) => (e) => {
    e.preventDefault(); setOver(null);
    const id = Number(e.dataTransfer.getData('text/plain'));
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    const v = valueFor(colId);
    if (prop.type === 'multi') return;
    if ((coerce(prop, row.cells?.[prop.id]) ?? null) !== v) move(row, v);
  };
  return (
    <div className="relative overflow-x-auto pb-2">
      <div className="flex items-start gap-3" style={{ minWidth: `${Math.max(cols.length, 1) * 260}px` }}>
        {cols.map((c) => (
          <section key={c.id || 'none'} aria-label={`${c.name}, ${c.rows.length}`}
            onDragOver={(e) => { e.preventDefault(); setOver(c.id); }} onDragLeave={() => setOver((o) => (o === c.id ? null : o))} onDrop={drop(c.id)}
            className={cn('flex w-[260px] shrink-0 flex-col rounded-2xl border bg-panel/60 p-2', over === c.id ? 'border-rust' : 'border-oat')}>
            <h3 className="flex items-center gap-2 px-1.5 py-1 text-xs font-extrabold text-charcoal">
              <Chip option={{ name: c.name, color: c.color }} /><span className="tabular-nums text-muted">{c.rows.length}</span>
            </h3>
            <ul className="mt-1 grid gap-2">
              {c.rows.map((r) => (
                <li key={r.id}>
                  <button type="button" draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(r.id)); e.dataTransfer.effectAllowed = 'move'; }}
                    onClick={() => open(r)} className="block w-full rounded-xl border border-oat bg-soft p-3 text-left transition-colors hover:border-rust" style={cardShadow}>
                    <span className="block break-words text-sm font-bold text-charcoal">{r.title || <span className="font-normal text-faint">Untitled</span>}</span>
                    {shownProps.map((p) => {
                      const v = r.cells?.[p.id];
                      if (p.type === 'select') { const id = coerce(p, v); return id ? <span key={p.id} className="mt-1.5 flex"><Chip option={p.options.find((o) => o.id === id)} /></span> : null; }
                      if (p.type === 'multi') { const ids = coerce(p, v); return ids.length ? <span key={p.id} className="mt-1.5 flex flex-wrap gap-1">{ids.map((id) => <Chip key={id} option={p.options.find((o) => o.id === id)} />)}</span> : null; }
                      if (p.type === 'rating') { const n = coerce(p, v); return n ? <span key={p.id} className="mt-1 block text-xs text-warning" aria-label={`${n} stars`}>{'★'.repeat(n)}<span className="text-faint">{'★'.repeat(5 - n)}</span></span> : null; }
                      if (p.type === 'date') { const d = coerce(p, v); return d ? <span key={p.id} className="mt-1 block text-xs text-muted">{p.name}: {new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span> : null; }
                      const t = cellText(p, v);
                      return t ? <span key={p.id} className="mt-1 block truncate text-xs text-muted">{p.type === 'checkbox' ? `✓ ${p.name}` : p.type === 'number' ? `${p.name}: ${Number(t).toLocaleString('en')}` : t}</span> : null;
                    })}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => add(valueFor(c.id))} className="mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-muted hover:bg-soft hover:text-charcoal">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />Add<span className="sr-only"> to {c.name}</span>
            </button>
          </section>
        ))}
      </div>
    </div>
  );
}

