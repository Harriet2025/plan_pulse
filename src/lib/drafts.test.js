import { describe, expect, it } from 'vitest';
import { clearDraft, clearUserDrafts, draftKey, listDrafts, readDraft, saveDraft, tidyDrafts } from './drafts';

/** A stand-in for localStorage. */
function mem(fail = false) {
  const m = new Map();
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (fail) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    m,
  };
}
const D = (over = {}) => ({ baseVersion: 3, title: 'Menu', icon: null, blocks: [{ id: 'a', type: 'p', text: 'hi' }], mode: 'blocks', editedAt: 1000, ...over });

describe('draft keys', () => {
  it('contain the user and the page', () => {
    expect(draftKey('u1', 7)).toBe('auragoal.pageDraft.u1.7');
  });
});

describe('saving and reading', () => {
  it('keeps and reads back a draft', () => {
    const s = mem();
    expect(saveDraft('u1', 7, D(), s)).toBe('ok');
    expect(readDraft('u1', 7, s)).toEqual(D());
  });
  it('another user never reads it', () => {
    const s = mem();
    saveDraft('u1', 7, D(), s);
    expect(readDraft('u2', 7, s)).toBe(null);
    expect(listDrafts('u2', s)).toEqual([]);
  });
  it('does not keep a draft over 500 KB, and drops an older smaller one', () => {
    const s = mem();
    saveDraft('u1', 7, D(), s);
    expect(saveDraft('u1', 7, D({ blocks: [{ id: 'a', type: 'p', text: 'x'.repeat(520 * 1024) }] }), s)).toBe('too-big');
    expect(readDraft('u1', 7, s)).toBe(null);
  });
  it('reports when storage is unavailable or full', () => {
    expect(saveDraft('u1', 7, D(), mem(true))).toBe('unavailable');
    expect(saveDraft(null, 7, D(), mem())).toBe('unavailable');
  });
  it('ignores a damaged draft', () => {
    const s = mem();
    s.setItem(draftKey('u1', 7), '{not json');
    s.setItem(draftKey('u1', 8), JSON.stringify({ blocks: 'nope' }));
    expect(readDraft('u1', 7, s)).toBe(null);
    expect(listDrafts('u1', s)).toEqual([]);
  });
  it('clearDraft removes one page only', () => {
    const s = mem();
    saveDraft('u1', 7, D(), s); saveDraft('u1', 8, D(), s);
    clearDraft('u1', 7, s);
    expect(listDrafts('u1', s).map((d) => d.pageId)).toEqual([8]);
  });
});

describe('tidying', () => {
  it('on sign-in deletes other users\u2019 drafts and old ones, keeping recent ones of this user', () => {
    const s = mem();
    const now = 40 * 864e5;
    saveDraft('u1', 1, D({ editedAt: now - 864e5 }), s);
    saveDraft('u1', 2, D({ editedAt: now - 31 * 864e5 }), s);
    saveDraft('u2', 3, D({ editedAt: now }), s);
    s.setItem('auragoal.focus', 'kept');   // not a draft
    expect(tidyDrafts('u1', now, s)).toBe(2);
    expect([...s.m.keys()].sort()).toEqual(['auragoal.focus', draftKey('u1', 1)]);
  });
  it('on sign-out removes every draft of that user and nothing else', () => {
    const s = mem();
    saveDraft('u1', 1, D(), s); saveDraft('u1', 2, D(), s); saveDraft('u2', 3, D(), s);
    clearUserDrafts('u1', s);
    expect([...s.m.keys()]).toEqual([draftKey('u2', 3)]);
  });
  it('after sign-out no draft is written for that user until they sign in again', () => {
    const s = mem();
    clearUserDrafts('u9', s);
    expect(saveDraft('u9', 1, D(), s)).toBe('unavailable');
    expect(s.m.size).toBe(0);
    tidyDrafts('u9', Date.now(), s);
    expect(saveDraft('u9', 1, D(), s)).toBe('ok');
  });
});
