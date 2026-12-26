import { describe, expect, it } from 'vitest';
import {
  TEMPLATES, cellText, coerce, columnSummary, filterRows, fromCsv, fromTemplate, groupRows, makeProp, parseCsv, retype, sortRows, toCsv, toValue,
} from './databases';

const status = makeProp('Status', 'select', ['To read', 'Reading', 'Finished']);
const [TO_READ, READING, DONE] = status.options.map((o) => o.id);
const pages = makeProp('Pages', 'number');
const tags = makeProp('Genre', 'multi', ['Faith', 'Business']);
const due = makeProp('Due', 'date');
const tick = makeProp('Owned', 'checkbox');
const stars = makeProp('Rating', 'rating');
const props = [status, pages, tags, due, tick, stars];
const row = (id, title, cells, position = id) => ({ id, title, cells, notes: '', position });
const rows = [
  row(1, 'Atomic Habits', { [status.id]: DONE, [pages.id]: 320, [tags.id]: [tags.options[1].id], [due.id]: '2026-11-01', [tick.id]: true, [stars.id]: 5 }),
  row(2, 'Purpose Driven Life', { [status.id]: READING, [pages.id]: 334, [tags.id]: [tags.options[0].id], [due.id]: '2026-11-14', [stars.id]: 4 }),
  row(3, 'Things Fall Apart', { [status.id]: TO_READ }),
  row(4, '', {}),
];

describe('reading values', () => {
  it('reads each type and tolerates old values after a type change', () => {
    expect(coerce(pages, '1,200')).toBe(1200);
    expect(coerce(pages, 'abc')).toBeNull();
    expect(coerce(stars, 9)).toBe(5);
    expect(coerce(tick, 'Yes')).toBe(true);
    expect(coerce(tick, undefined)).toBe(false);
    expect(coerce(due, '2026-11-14T00:00:00Z')).toBe('2026-11-14');
    expect(coerce(status, 'reading')).toBe(READING);                    // by name, any case
    expect(coerce(tags, 'Faith, Business')).toHaveLength(2);
    expect(coerce({ ...status, type: 'text' }, DONE)).toBe('Finished');  // a choice read as text keeps its name
    expect(cellText(tags, rows[0].cells[tags.id])).toBe('Business');
    expect(cellText(tick, false)).toBe('');
  });
  it('checks values typed in', () => {
    expect(toValue(pages, '12.5')).toBe(12.5);
    expect(toValue(pages, 'twelve')).toBeUndefined();
    expect(toValue(makeProp('Link', 'url'), 'daylo.app')).toBe('https://daylo.app');
    expect(toValue(makeProp('Link', 'url'), 'not a link')).toBeUndefined();
    expect(toValue(pages, '')).toBeNull();
  });
  it('turns text into choices from what is already there', () => {
    const area = makeProp('Area');
    const r = [row(1, 'a', { [area.id]: 'Accra' }), row(2, 'b', { [area.id]: 'accra' }), row(3, 'c', { [area.id]: 'Kumasi' })];
    const next = retype(area, 'select', r);
    expect(next.options.map((o) => o.name)).toEqual(['Accra', 'Kumasi']);
    expect(cellText(next, r[1].cells[area.id])).toBe('Accra');
  });
});

describe('search, filter, sort and group', () => {
  it('searches names and cells, and filters by a property', () => {
    expect(filterRows(rows, props, { query: 'business' }).map((r) => r.id)).toEqual([1]);
    expect(filterRows(rows, props, { filter: { prop: status.id, value: READING } }).map((r) => r.id)).toEqual([2]);
    expect(filterRows(rows, props, { filter: { prop: status.id, value: '' } }).map((r) => r.id)).toEqual([4]);
    expect(filterRows(rows, props, { filter: { prop: tick.id, value: 'no' } }).map((r) => r.id)).toEqual([2, 3, 4]);
    expect(filterRows(rows, props, { filter: { prop: due.id, value: 'past' }, today: '2026-11-11' }).map((r) => r.id)).toEqual([1]);
    expect(filterRows(rows, props, { filter: { prop: due.id, value: 'week' }, today: '2026-11-11' }).map((r) => r.id)).toEqual([2]);
    expect(filterRows(rows, props, { filter: { prop: pages.id, value: 330 } }).map((r) => r.id)).toEqual([2]);
  });
  it('sorts with empty values last, either way', () => {
    expect(sortRows(rows, props, { prop: pages.id, dir: 'desc' }).map((r) => r.id)).toEqual([2, 1, 3, 4]);
    expect(sortRows(rows, props, { prop: pages.id, dir: 'asc' }).map((r) => r.id)).toEqual([1, 2, 3, 4]);
    expect(sortRows(rows, props, { prop: status.id, dir: 'asc' }).map((r) => r.id)).toEqual([3, 2, 1, 4]);   // choice order
    expect(sortRows(rows, props, { prop: 'title', dir: 'asc' }).map((r) => r.id)).toEqual([1, 2, 3, 4]);
    expect(sortRows([rows[2], rows[0]], props, null).map((r) => r.id)).toEqual([1, 3]);
  });
  it('groups a board by a choice, with an empty column only when needed', () => {
    const g = groupRows(rows, status);
    expect(g.map((c) => [c.name, c.rows.length])).toEqual([['To read', 1], ['Reading', 1], ['Finished', 1], ['No status', 1]]);
    expect(groupRows(rows.slice(0, 3), status)).toHaveLength(3);
    expect(groupRows(rows, tick).map((c) => c.rows.length)).toEqual([3, 1]);
  });
  it('sums numbers, averages ratings and counts ticks', () => {
    expect(columnSummary(rows, pages).label).toBe('Sum 654');
    expect(columnSummary(rows, stars).label).toBe('Avg 4.5');
    expect(columnSummary(rows, tick).label).toBe('1 of 4');
    expect(columnSummary(rows, status)).toBeNull();
  });
});

describe('CSV and templates', () => {
  it('exports safely and reads it back', () => {
    const csv = toCsv({ properties: props }, [{ ...rows[0], title: '=HYPERLINK("x")', notes: 'Line one\nline two' }]);
    expect(csv.split('\r\n')[0]).toBe('Name,Status,Pages,Genre,Due,Owned,Rating,Notes');
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    const back = parseCsv(csv);
    expect(back[1][0]).toBe(`'=HYPERLINK("x")`);
    expect(back[1][7]).toBe('Line one\nline two');
  });
  it('makes a database from a spreadsheet, guessing each column', () => {
    const csv = '\uFEFFName,Phone,Status,Spent,Since,Paid,Site,Notes\r\n'
      + 'Ama,0241234567,Customer,"1,200",2026-01-05,yes,https://a.com,Likes jollof\r\n'
      + 'Kofi,0209876543,Lead,300,05/02/2026,no,,\r\n'
      + 'Esi,0551112222,Customer,0,2026-03-01,Yes,https://e.com,\r\n';
    const { properties, rows: got } = fromCsv(csv);
    expect(properties.map((p) => [p.name, p.type])).toEqual([
      ['Phone', 'text'], ['Status', 'select'], ['Spent', 'number'], ['Since', 'date'], ['Paid', 'checkbox'], ['Site', 'url'],
    ]);
    expect(got).toHaveLength(3);
    expect(got[0].title).toBe('Ama');
    expect(got[0].notes).toBe('Likes jollof');
    expect(got[0].cells[properties[2].id]).toBe(1200);
    expect(got[1].cells[properties[3].id]).toBe('2026-02-05');
    expect(cellText(properties[1], got[2].cells[properties[1].id])).toBe('Customer');
    expect(properties[1].options).toHaveLength(2);
  });
  it('builds each template with fresh ids and a board where it has a choice', () => {
    for (const t of TEMPLATES) {
      const a = fromTemplate(t); const b = fromTemplate(t);
      expect(a.properties.length).toBeGreaterThan(2);
      expect(a.properties[0].id).not.toBe(b.properties[0].id);
      if (a.views.view === 'board') expect(a.properties.find((p) => p.id === a.views.groupBy)?.type).toBe('select');
    }
  });
});
