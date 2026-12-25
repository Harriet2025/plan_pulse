// Tests for the block format the existing editor reads and writes (goal pages and shared goal pages).
// Written before Pages (docs/pages-phase-1.md, increment 0) so any later change to the editor that breaks
// today's saved notes fails here first. They test BlockEditor as it is; it is not changed by these tests.
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import BlockEditor, { BLOCK_TYPES, newBlock } from './BlockEditor';

afterEach(cleanup);

/** Renders the editor the way GoalPage does: it owns the blocks and passes every change back in. */
function setup(initial, props = {}) {
  const changes = [];
  function Harness() {
    const [blocks, setBlocks] = useState(initial);
    return <BlockEditor blocks={blocks} onChange={(b) => { changes.push(b); setBlocks(b); }} label="Notes" {...props} />;
  }
  render(<Harness />);
  return { changes, last: () => changes[changes.length - 1] };
}
const boxes = () => screen.getAllByRole('textbox');
const type = (el, value) => fireEvent.change(el, { target: { value } });
const key = (el, k, at) => { if (at != null) el.setSelectionRange(at, at); fireEvent.keyDown(el, { key: k }); };

// What a goal page saved today looks like in the goal_pages.blocks column: every block type and optional field.
const SAVED = [
  { id: 'h1aaaaaa', type: 'h', text: 'Why this matters' },
  { id: 'p1aaaaaa', type: 'p', text: 'Finish the course before March.' },
  { id: 't1aaaaaa', type: 'todo', text: 'Book the exam', done: true },
  { id: 't2aaaaaa', type: 'todo', text: 'Revise chapter 3', done: false, pinned: true },
  { id: 'b1aaaaaa', type: 'bullet', text: 'Library on Saturdays' },
  { id: 'q1aaaaaa', type: 'quote', text: 'Small steps every day.' },
  { id: 'c1aaaaaa', type: 'callout', text: 'Deadline is the 14th' },
  { id: 'd1aaaaaa', type: 'divider', text: '' },
  { id: 'l1aaaaaa', type: 'log', text: 'Pages read', unit: 'pages', target: 300, entries: [{ d: '2026-11-01', v: 40 }, { d: '2026-11-08', v: 95 }] },
];

describe('block types', () => {
  it('offers exactly the eight block types saved pages use today', () => {
    expect(BLOCK_TYPES.map((t) => t.type)).toEqual(['p', 'h', 'todo', 'bullet', 'quote', 'callout', 'log', 'divider']);
    for (const t of BLOCK_TYPES) expect(t.label).toBeTruthy();
  });
});

describe('newBlock()', () => {
  it('makes an empty text block by default', () => {
    const b = newBlock();
    expect(b).toEqual({ id: expect.any(String), type: 'p', text: '' });
    expect(b.id).toMatch(/^[a-z0-9]{1,8}$/);
  });

  it('gives only to-dos a done flag, starting unticked', () => {
    expect(newBlock('todo', 'Call Ama')).toEqual({ id: expect.any(String), type: 'todo', text: 'Call Ama', done: false });
    for (const t of ['p', 'h', 'bullet', 'quote', 'callout', 'divider']) expect(newBlock(t)).not.toHaveProperty('done');
  });

  it('gives every block its own id', () => {
    const ids = new Set(Array.from({ length: 500 }, () => newBlock().id));
    expect(ids.size).toBe(500);
  });

  it('is plain data that survives being saved as JSON', () => {
    const b = newBlock('todo', 'x');
    expect(JSON.parse(JSON.stringify(b))).toEqual(b);
  });
});

describe('loading saved notes', () => {
  it('shows every saved block without rewriting the data', () => {
    const { changes } = setup(SAVED);
    expect(changes).toHaveLength(0);   // opening a page never changes it

    const values = boxes().map((el) => el.value);
    for (const text of ['Why this matters', 'Finish the course before March.', 'Book the exam', 'Revise chapter 3', 'Library on Saturdays', 'Small steps every day.', 'Deadline is the 14th']) {
      expect(values).toContain(text);
    }
    expect(screen.getByRole('button', { name: 'Mark not done' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Mark done' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByLabelText('Pinned')).toBeTruthy();
    expect(document.querySelector('hr')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Progress log: Pages read' })).toBeTruthy();   // the progress log block
    expect(screen.getByLabelText('What you are tracking').value).toBe('Pages read');
    expect(screen.getByLabelText('Unit, e.g. km').value).toBe('pages');
  });

  it('shows one empty block to type into when a page has no notes, without saving it', () => {
    const { changes } = setup([]);
    expect(boxes()).toHaveLength(1);
    expect(boxes()[0].value).toBe('');
    expect(changes).toHaveLength(0);
  });

  it('still opens notes holding a block type it does not know, as plain text', () => {
    setup([{ id: 'n1aaaaaa', type: 'future-type', text: 'From a newer version' }]);
    expect(boxes()[0].value).toBe('From a newer version');
  });

  it('keeps every other block exactly as saved when one block is edited', () => {
    const { last } = setup(SAVED);
    type(screen.getByDisplayValue('Library on Saturdays'), 'Library on Sundays');
    const out = last();
    expect(out).toHaveLength(SAVED.length);
    expect(out.find((b) => b.id === 'b1aaaaaa')).toEqual({ id: 'b1aaaaaa', type: 'bullet', text: 'Library on Sundays' });
    for (const b of SAVED.filter((x) => x.id !== 'b1aaaaaa')) expect(out.find((x) => x.id === b.id)).toEqual(b);
    expect(JSON.parse(JSON.stringify(out))).toEqual(out);
  });

  it('is read-only when asked', () => {
    setup(SAVED, { readOnly: true });
    for (const el of boxes()) expect(el).toHaveProperty('readOnly', true);
    expect(screen.queryByRole('button', { name: 'Block options' })).toBeNull();
    expect(screen.queryByRole('button', { name: /add a block/i })).toBeNull();
  });
});

describe('Markdown shortcuts at the start of a text block', () => {
  const cases = [['# ', 'h'], ['- ', 'bullet'], ['* ', 'bullet'], ['[] ', 'todo'], ['> ', 'quote']];
  for (const [typed, expected] of cases) {
    it(`"${typed}" turns the block into ${expected}`, () => {
      const { last } = setup([{ id: 'p1aaaaaa', type: 'p', text: '' }]);
      type(boxes()[0], typed);
      expect(last()[0]).toMatchObject({ id: 'p1aaaaaa', type: expected, text: '' });
      if (expected === 'todo') expect(last()[0].done).toBe(false);
    });
  }

  it('"---" makes a divider and a new text block after it', () => {
    const { last } = setup([{ id: 'p1aaaaaa', type: 'p', text: '' }]);
    type(boxes()[0], '---');
    expect(last()).toEqual([{ id: 'p1aaaaaa', type: 'divider', text: '' }, { id: expect.any(String), type: 'p', text: '' }]);
  });

  it('does not apply shortcuts inside other block types', () => {
    const { last } = setup([{ id: 'q1aaaaaa', type: 'quote', text: '' }]);
    type(boxes()[0], '# ');
    expect(last()[0]).toEqual({ id: 'q1aaaaaa', type: 'quote', text: '# ' });
  });
});

describe('the / menu', () => {
  it('turns the block into the chosen type with Enter', () => {
    const { last } = setup([{ id: 'p1aaaaaa', type: 'p', text: '' }]);
    type(boxes()[0], '/to');
    expect(screen.getByRole('listbox', { name: 'Block types' })).toBeTruthy();
    key(boxes()[0], 'Enter');
    expect(last()[0]).toEqual({ id: 'p1aaaaaa', type: 'todo', text: '', done: false });
  });

  it('makes a progress log with its empty fields', () => {
    const { last } = setup([{ id: 'p1aaaaaa', type: 'p', text: '' }]);
    type(boxes()[0], '/progress');
    key(boxes()[0], 'Enter');
    expect(last()[0]).toEqual({ id: 'p1aaaaaa', type: 'log', text: '', unit: '', target: '', entries: [] });
    expect(last()[1]).toMatchObject({ type: 'p', text: '' });
  });
});

describe('Enter and Backspace', () => {
  it('Enter splits a text block at the cursor', () => {
    const { last } = setup([{ id: 'p1aaaaaa', type: 'p', text: 'HelloWorld' }]);
    key(boxes()[0], 'Enter', 5);
    expect(last()).toEqual([{ id: 'p1aaaaaa', type: 'p', text: 'Hello' }, { id: expect.any(String), type: 'p', text: 'World' }]);
  });

  it('Enter in a to-do continues the list with an unticked to-do', () => {
    const { last } = setup([{ id: 't1aaaaaa', type: 'todo', text: 'One', done: true }]);
    key(boxes()[0], 'Enter', 3);
    expect(last()[1]).toEqual({ id: expect.any(String), type: 'todo', text: '', done: false });
  });

  it('Enter on an empty list item ends the list', () => {
    const { last } = setup([{ id: 'b1aaaaaa', type: 'bullet', text: '' }]);
    key(boxes()[0], 'Enter', 0);
    expect(last()).toEqual([{ id: 'b1aaaaaa', type: 'p', text: '' }]);
  });

  it('Backspace at the start of a heading turns it back into text', () => {
    const { last } = setup([{ id: 'h1aaaaaa', type: 'h', text: 'Title' }]);
    key(boxes()[0], 'Backspace', 0);
    expect(last()[0]).toEqual({ id: 'h1aaaaaa', type: 'p', text: 'Title' });
  });

  it('Backspace at the start of a text block joins it to the one above', () => {
    const { last } = setup([{ id: 'p1aaaaaa', type: 'p', text: 'Hello ' }, { id: 'p2aaaaaa', type: 'p', text: 'there' }]);
    key(boxes()[1], 'Backspace', 0);
    expect(last()).toEqual([{ id: 'p1aaaaaa', type: 'p', text: 'Hello there' }]);
  });
});

describe('limits', () => {
  it('never reports more than 300 blocks', () => {
    const many = Array.from({ length: 300 }, (_, i) => ({ id: `b${i}`, type: 'p', text: `line ${i}` }));
    const { changes } = setup(many);
    key(boxes()[299], 'Enter', 0);
    expect(changes).toHaveLength(0);   // a full page refuses the new block
    expect(screen.queryByRole('button', { name: /add a block/i })).toBeNull();
  });

  it('tells the page about each change exactly once', () => {
    const onChange = vi.fn();
    render(<BlockEditor blocks={[{ id: 'p1aaaaaa', type: 'p', text: '' }]} onChange={onChange} />);
    type(boxes()[0], 'a');
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
