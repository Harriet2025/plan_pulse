import { describe, expect, it } from 'vitest';
import { dayDiff, eventFields, eventReminders, eventsOn, itemsOn, KINDS, layoutTimed, monthWeeks, occurrenceStart, shiftAnchor, viewTitle, weekOf } from './calendar';

const E = (f) => ({ id: 1, title: 'e', start: '2026-11-11', end: '2026-11-11', startTime: null, endTime: null, repeat: 'NONE', until: null, categoryId: null, remind: null, ...f });

describe('when events happen', () => {
  it('one-off and several-day events', () => {
    const trip = E({ start: '2026-11-28', end: '2026-12-02' });
    expect(occurrenceStart(trip, '2026-11-27')).toBe(null);
    expect(occurrenceStart(trip, '2026-11-30')).toBe('2026-11-28');
    expect(occurrenceStart(trip, '2026-12-02')).toBe('2026-11-28');
    expect(occurrenceStart(trip, '2026-12-03')).toBe(null);
  });
  it('weekly, with until', () => {
    const choir = E({ start: '2026-11-04', end: '2026-11-04', repeat: 'WEEKLY', until: '2026-11-25' });
    expect(occurrenceStart(choir, '2026-11-18')).toBe('2026-11-18');
    expect(occurrenceStart(choir, '2026-11-19')).toBe(null);
    expect(occurrenceStart(choir, '2026-11-25')).toBe('2026-11-25');
    expect(occurrenceStart(choir, '2026-12-02')).toBe(null);
    expect(occurrenceStart(choir, '2026-10-28')).toBe(null);
  });
  it('a weekly two-day event covers both days each week', () => {
    const w = E({ start: '2026-11-07', end: '2026-11-08', repeat: 'WEEKLY' });   // Sat–Sun
    expect(occurrenceStart(w, '2026-11-15')).toBe('2026-11-14');
    expect(occurrenceStart(w, '2026-11-16')).toBe(null);
  });
  it('monthly on the 31st falls on the last day of short months', () => {
    const rent = E({ start: '2026-01-31', end: '2026-01-31', repeat: 'MONTHLY' });
    expect(occurrenceStart(rent, '2026-02-28')).toBe('2026-02-28');
    expect(occurrenceStart(rent, '2026-04-30')).toBe('2026-04-30');
    expect(occurrenceStart(rent, '2026-04-29')).toBe(null);
  });
  it('yearly birthdays, including 29 February', () => {
    const bday = E({ start: '2001-03-14', end: '2001-03-14', repeat: 'YEARLY' });
    expect(occurrenceStart(bday, '2026-03-14')).toBe('2026-03-14');
    expect(occurrenceStart(bday, '2026-03-15')).toBe(null);
    const leap = E({ start: '2024-02-29', end: '2024-02-29', repeat: 'YEARLY' });
    expect(occurrenceStart(leap, '2026-02-28')).toBe('2026-02-28');
    expect(occurrenceStart(leap, '2028-02-29')).toBe('2028-02-29');
  });
  it('a yearly event over New Year', () => {
    const hol = E({ start: '2025-12-30', end: '2026-01-02', repeat: 'YEARLY' });
    expect(occurrenceStart(hol, '2027-01-01')).toBe('2026-12-30');
  });
  it('timed events across days run to midnight, then from midnight', () => {
    const night = E({ start: '2026-11-11', end: '2026-11-12', startTime: '22:00', endTime: '02:00' });
    expect(eventsOn([night], '2026-11-11')[0]).toMatchObject({ from: 22 * 60, to: 24 * 60, first: true, last: false });
    expect(eventsOn([night], '2026-11-12')[0]).toMatchObject({ from: 0, to: 120, first: false, last: true });
  });
  it('a timed event without an end lasts an hour; all-day first in the list', () => {
    const list = eventsOn([E({ id: 1, title: 'Talk', startTime: '09:00' }), E({ id: 2, title: 'Holiday' })], '2026-11-11');
    expect(list.map((o) => o.ev.title)).toEqual(['Holiday', 'Talk']);
    expect(list[1]).toMatchObject({ from: 540, to: 600 });
  });
});

describe('what is on a day', () => {
  const all = new Set(KINDS.map((k) => k.id));
  const cats = [{ id: 1, name: 'School', color: '#3F6F9B' }];
  const goals = [{ id: 9, title: 'Finish thesis', status: 'ACTIVE', due_date: '2026-11-11', category_id: 1 }];
  const plan = (f) => ({ id: 1, title: 'p', date: '2026-11-11', start: null, minutes: 30, repeat: 'NONE', days: [], until: null, marks: {}, kind: 'plan', ...f });
  const dayPlans = [plan({ id: 1, title: 'Revise', start: '08:00', minutes: 90 }), plan({ id: 2, title: 'Water', kind: 'habit', icon: '💧', repeat: 'DAILY', date: '2026-11-01' })];
  const events = [E({ id: 5, title: 'Lecture', startTime: '10:30', endTime: '12:30', categoryId: 1 })];
  const now = new Date(2026, 10, 11, 9, 0);
  it('joins events, plans, habits and goal deadlines', () => {
    const items = itemsOn({ key: '2026-11-11', goals, dayPlans, events, categories: cats, kinds: all, now });
    expect(items.map((i) => i.kind)).toEqual(['goal', 'habit', 'plan', 'event']);
    expect(items.find((i) => i.kind === 'event')).toMatchObject({ from: 630, to: 750, category: 'School', color: '#3F6F9B' });
    expect(items.find((i) => i.kind === 'habit').title).toBe('💧 Water');
  });
  it('filters by kind and by category', () => {
    expect(itemsOn({ key: '2026-11-11', goals, dayPlans, events, categories: cats, kinds: new Set(['event']), now }).map((i) => i.kind)).toEqual(['event']);
    const school = itemsOn({ key: '2026-11-11', goals, dayPlans, events, categories: cats, kinds: all, category: 1, now });
    expect(school.map((i) => i.kind).sort()).toEqual(['event', 'goal']);   // plans have no category
  });
});

describe('time grid', () => {
  it('puts overlapping items side by side', () => {
    const out = layoutTimed([
      { id: 'a', from: 540, to: 600 }, { id: 'b', from: 570, to: 630 }, { id: 'c', from: 600, to: 660 }, { id: 'd', from: 720, to: 780 }, { id: 'x', allDay: true },
    ]);
    const by = Object.fromEntries(out.map((i) => [i.id, [i.col, i.cols]]));
    expect(by).toEqual({ a: [0, 2], b: [1, 2], c: [0, 2], d: [0, 1] });
  });
});

describe('views', () => {
  it('weeks start on Monday', () => {
    expect(weekOf(new Date(2026, 10, 15)).map((d) => d.getDate())).toEqual([9, 10, 11, 12, 13, 14, 15]);
    expect(monthWeeks(2026, 10)[0][0].getDate()).toBe(26);   // Nov 2026 starts on a Sunday
  });
  it('moves by a day, week, month or year', () => {
    const d = new Date(2026, 0, 31);
    expect(shiftAnchor('month', d, 1).getDate()).toBe(28);
    expect(shiftAnchor('year', new Date(2028, 1, 29), 1).getDate()).toBe(28);
    expect(shiftAnchor('week', d, -1).getDate()).toBe(24);
    expect(shiftAnchor('day', d, 1).getMonth()).toBe(1);
  });
  it('titles', () => {
    expect(viewTitle('year', new Date(2026, 4, 1))).toBe('2026');
    expect(viewTitle('week', new Date(2026, 10, 11))).toMatch(/9.*15/);
  });
  it('day difference ignores clock changes', () => {
    expect(dayDiff('2026-03-28', '2026-03-30')).toBe(2);
  });
});

describe('the event form', () => {
  const f = (x) => ({ title: 'Lecture', start: '2026-11-11', end: '', allDay: false, startTime: '10:00', endTime: '11:00', repeat: 'NONE', until: '', categoryId: null, location: '', notes: '', remind: '15', ...x });
  it('turns form values into fields', () => {
    expect(eventFields(f({})).fields).toMatchObject({ title: 'Lecture', end: '2026-11-11', startTime: '10:00', remind: 15, location: null });
    expect(eventFields(f({ allDay: true })).fields).toMatchObject({ startTime: null, endTime: null, remind: null });
  });
  it('explains what is wrong', () => {
    expect(eventFields(f({ title: ' ' })).problem).toMatch(/name/);
    expect(eventFields(f({ endTime: '09:00' })).problem).toMatch(/end after/);
    expect(eventFields(f({ end: '2026-11-10' })).problem).toMatch(/before it starts/);
    expect(eventFields(f({ repeat: 'WEEKLY', end: '2026-11-20' })).problem).toMatch(/less than a week/);
    expect(eventFields(f({ startTime: '' })).problem).toMatch(/start time/);
  });
});

describe('reminders', () => {
  it('fires the set minutes before each occurrence', () => {
    const ev = E({ title: 'Choir', start: '2026-11-04', end: '2026-11-04', startTime: '17:00', repeat: 'WEEKLY', remind: 30 });
    const r = eventReminders([ev], new Date(2026, 10, 11, 0, 0), new Date(2026, 10, 12, 23, 59));
    expect(r).toHaveLength(1);
    expect(r[0].at.getHours()).toBe(16);
    expect(r[0].at.getMinutes()).toBe(30);
  });
});
