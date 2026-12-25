import { describe, expect, it } from 'vitest';
import { ancestors, childrenMap, nextPosition, pageTitle, trashEntries } from './pages';

const P = (id, parent_id, position, extra = {}) => ({ id, parent_id, position, title: `Page ${id}`, deleted_at: null, deleted_with: null, ...extra });

describe('childrenMap', () => {
  it('groups live pages by parent, in position order', () => {
    const kids = childrenMap([P(1, null, 2), P(2, null, 1), P(3, 1, 5), P(4, 1, 1)]);
    expect(kids.get(null).map((p) => p.id)).toEqual([2, 1]);
    expect(kids.get(1).map((p) => p.id)).toEqual([4, 3]);
  });
  it('leaves out pages in the trash', () => {
    const kids = childrenMap([P(1, null, 1), P(2, null, 2, { deleted_at: '2026-12-25', deleted_with: 2 })]);
    expect(kids.get(null).map((p) => p.id)).toEqual([1]);
  });
  it('breaks position ties by id, so the order never jumps', () => {
    expect(childrenMap([P(9, null, 1), P(3, null, 1)]).get(null).map((p) => p.id)).toEqual([3, 9]);
  });
});

describe('ancestors', () => {
  const list = [P(1, null, 1), P(2, 1, 1), P(3, 2, 1)];
  it('lists the pages above, from the top', () => expect(ancestors(list, 3).map((p) => p.id)).toEqual([1, 2]));
  it('is empty for a top-level page', () => expect(ancestors(list, 1)).toEqual([]));
  it('stops on a loop instead of hanging', () => expect(ancestors([P(1, 2, 1), P(2, 1, 1)], 1).map((p) => p.id)).toEqual([2]));
  it('stops at a parent that is not in the list', () => expect(ancestors([P(5, 99, 1)], 5)).toEqual([]));
});

describe('nextPosition', () => {
  it('goes after the last sibling', () => expect(nextPosition([P(1, null, 3), P(2, null, 7), P(3, 1, 40)], null)).toBe(8));
  it('starts at 1 under a page with no children', () => expect(nextPosition([P(1, null, 3)], 1)).toBe(1));
  it('ignores pages in the trash', () => expect(nextPosition([P(1, null, 2), P(2, null, 9, { deleted_at: 'x', deleted_with: 2 })], null)).toBe(3));
});

describe('trashEntries', () => {
  it('shows one entry per delete, with the pages that went with it', () => {
    const list = [
      P(1, null, 1, { deleted_at: '2026-12-20', deleted_with: 1 }),
      P(2, 1, 1, { deleted_at: '2026-12-20', deleted_with: 1 }),
      P(3, 1, 2, { deleted_at: '2026-12-24', deleted_with: 3 }),   // deleted on its own first
      P(4, null, 2),
    ];
    const t = trashEntries(list);
    expect(t.map((e) => [e.id, e.inside])).toEqual([[3, 0], [1, 1]]);
  });
});

describe('pageTitle', () => {
  it('calls a page with no title Untitled', () => {
    expect(pageTitle({ title: '  ' })).toBe('Untitled');
    expect(pageTitle({ title: 'Recipes' })).toBe('Recipes');
  });
});
