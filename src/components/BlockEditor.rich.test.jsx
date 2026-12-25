// The richer editor Pages uses (`rich`, increment 2). Goal pages leave it off; BlockEditor.test.jsx guards them.
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import BlockEditor, { BLOCK_TYPES, RICH_TYPES } from './BlockEditor';

afterEach(cleanup);

function setup(initial, props = {}) {
  const changes = [];
  function Harness() {
    const [blocks, setBlocks] = useState(initial);
    return <BlockEditor rich blocks={blocks} onChange={(b) => { changes.push(b); setBlocks(b); }} label="Page" {...props} />;
  }
  const r = render(<Harness />);
  return { changes, last: () => changes[changes.length - 1], container: r.container };
}
const textareas = () => [...document.querySelectorAll('textarea')];
const type = (el, value) => fireEvent.change(el, { target: { value } });
const key = (el, k, opts = {}, at) => { if (at != null) el.setSelectionRange(at[0], at[1] ?? at[0]); fireEvent.keyDown(el, { key: k, ...opts }); };
/** Opens a formatted block for typing, the way a click or Tab does. */
const open = (name) => { act(() => { screen.getByRole('textbox', { name }).focus(); }); return document.activeElement; };

describe('block types', () => {
  it('offers every goal-page type, plus headings, numbered lists, toggles and code', () => {
    const rich = RICH_TYPES.map((t) => t.type);
    for (const t of BLOCK_TYPES) expect(rich).toContain(t.type);
    expect(rich).toEqual(expect.arrayContaining(['h1', 'h3', 'numbered', 'toggle', 'code']));
  });
});

describe('formatting', () => {
  it('shows a block you are not typing in with its formatting, safely', () => {
    const { container } = setup([{ id: 'a', type: 'p', text: '**Menu** by *Friday*: [site](https://a.com) and [bad](javascript:alert(1))' }]);
    expect(container.querySelector('strong').textContent).toBe('Menu');
    expect(container.querySelector('em').textContent).toBe('Friday');
    const links = container.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('https://a.com/');
    expect(links[0].getAttribute('rel')).toContain('noopener');
    expect(container.textContent).toContain('[bad](javascript:alert(1))');   // unsafe link stays plain text
    expect(container.querySelector('script')).toBe(null);
  });
  it('never turns text into HTML', () => {
    const { container } = setup([{ id: 'a', type: 'p', text: '<img src=x onerror=alert(1)> <b>hi</b>' }]);
    expect(container.querySelector('img')).toBe(null);
    expect(container.querySelector('b')).toBe(null);
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
  });
  it('opens the markup for typing when the block is focused', () => {
    setup([{ id: 'a', type: 'p', text: 'Menu **ready**' }]);
    const el = open('Page: Text');
    expect(el.tagName).toBe('TEXTAREA');
    expect(el.value).toBe('Menu **ready**');
  });
  it('Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+E and Ctrl+Shift+X add marks around the selection', () => {
    const { last } = setup([{ id: 'a', type: 'p', text: 'menu' }]);
    const el = open('Page: Text');
    key(el, 'b', { ctrlKey: true }, [0, 4]);
    expect(last()[0].text).toBe('**menu**');
    key(textareas()[0], 'b', { ctrlKey: true }, [2, 6]);
    expect(last()[0].text).toBe('menu');
    for (const [k, opts, want] of [['i', {}, '*menu*'], ['u', {}, '__menu__'], ['e', {}, '`menu`'], ['x', { shiftKey: true }, '~~menu~~']]) {
      const t = textareas()[0];
      type(t, 'menu');
      key(textareas()[0], k, { ctrlKey: true, ...opts }, [0, 4]);
      expect(last()[0].text).toBe(want);
    }
  });
  it('shows the formatting bar on a selection, and its buttons work', () => {
    const { last } = setup([{ id: 'a', type: 'p', text: 'menu ready' }]);
    const el = open('Page: Text');
    el.setSelectionRange(5, 10);
    fireEvent.select(el);
    fireEvent.click(screen.getByRole('button', { name: 'Italic' }));
    expect(last()[0].text).toBe('menu *ready*');
  });
  it('Ctrl+K asks for a link and refuses unsafe ones', () => {
    const { last } = setup([{ id: 'a', type: 'p', text: 'see this' }]);
    const el = open('Page: Text');
    key(el, 'k', { ctrlKey: true }, [4, 8]);
    const box = screen.getByLabelText('Link address');
    fireEvent.change(box, { target: { value: 'javascript:alert(1)' } });
    fireEvent.submit(box.closest('form'));
    expect(screen.getByRole('alert').textContent).toMatch(/web or email/);
    fireEvent.change(box, { target: { value: 'example.com' } });
    fireEvent.submit(box.closest('form'));
    expect(last()[0].text).toBe('see [this](https://example.com/)');
  });
});

describe('new block types', () => {
  it('turns "# ", "## ", "### ", "1. ", ">> " and "```" into blocks', () => {
    for (const [typed, want] of [['# ', 'h1'], ['## ', 'h'], ['### ', 'h3'], ['1. ', 'numbered'], ['>> ', 'toggle'], ['```', 'code']]) {
      const { last } = setup([{ id: 'a', type: 'p', text: '' }]);
      type(textareas()[0], typed);
      expect(last()[0].type).toBe(want);
      cleanup();
    }
  });
  it('numbers a list, restarting under a nested level', () => {
    const { container } = setup([
      { id: 'a', type: 'numbered', text: 'one' }, { id: 'b', type: 'numbered', text: 'two' },
      { id: 'c', type: 'numbered', text: 'two.a', indent: 1 }, { id: 'd', type: 'numbered', text: 'three' },
      { id: 'e', type: 'p', text: 'break' }, { id: 'f', type: 'numbered', text: 'again' },
    ]);
    const nums = [...container.querySelectorAll('[data-block-id] span[aria-hidden="true"]')].map((s) => s.textContent).filter((t) => /^\d+\.$/.test(t));
    expect(nums).toEqual(['1.', '2.', '1.', '3.', '1.']);
  });
  it('a closed toggle folds away what is nested under it', () => {
    setup([{ id: 't', type: 'toggle', text: 'Details', open: false }, { id: 'x', type: 'p', text: 'hidden line', indent: 1 }, { id: 'y', type: 'p', text: 'after' }]);
    expect(screen.queryByText('hidden line')).toBe(null);
    expect(screen.getByText('1 inside')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show what is inside' }));
    expect(screen.getByText('hidden line')).toBeTruthy();
  });
  it('Enter in a code block keeps a new line; Enter on an empty last line leaves it', () => {
    const { last } = setup([{ id: 'c', type: 'code', text: 'let a = 1;\n' }]);
    const el = textareas()[0];
    el.setSelectionRange(5, 5);
    const ev = fireEvent.keyDown(el, { key: 'Enter' });
    expect(ev).toBe(true);   // not prevented: the browser adds the line break
    key(el, 'Enter', {}, [el.value.length]);
    expect(last().map((b) => [b.type, b.text])).toEqual([['code', 'let a = 1;'], ['p', '']]);
  });
  it('Tab in a code block adds two spaces', () => {
    const { last } = setup([{ id: 'c', type: 'code', text: 'x' }]);
    key(textareas()[0], 'Tab', {}, [0]);
    expect(last()[0].text).toBe('  x');
  });
});

describe('nesting and moving', () => {
  it('Tab nests a block under the one above, at most one level deeper; Shift+Tab undoes it', () => {
    const { last } = setup([{ id: 'a', type: 'bullet', text: 'one' }, { id: 'b', type: 'bullet', text: 'two' }]);
    const el = (() => { const t = screen.getAllByRole('textbox', { name: 'Page: Bulleted list' })[0]; act(() => t.focus()); return document.activeElement; })();
    key(el, 'Tab', {}, [0]);
    expect(last()).toBeUndefined();   // the first block has nothing to nest under
    const second = screen.getAllByRole('textbox', { name: 'Page: Bulleted list' })[1];
    act(() => second.focus());
    key(document.activeElement, 'Tab', {}, [0]);
    expect(last()[1].indent).toBe(1);
    key(document.activeElement, 'Tab', {}, [0]);
    expect(last()[1].indent).toBe(1);   // no deeper than one under its parent
    key(document.activeElement, 'Tab', { shiftKey: true }, [0]);
    expect(last()[1].indent).toBeUndefined();
  });
  it('Enter on an empty nested item steps out a level before ending the list', () => {
    const { last } = setup([{ id: 'a', type: 'bullet', text: 'one' }, { id: 'b', type: 'bullet', text: '', indent: 1 }]);
    key(textareas()[0], 'Enter', {}, [0]);
    expect(last()[1]).toMatchObject({ type: 'bullet', indent: undefined });
  });
  it('Alt+Shift+Down moves a block below the next one, with what is nested under it', () => {
    const { last } = setup([
      { id: 'a', type: 'toggle', text: 'Group', open: true }, { id: 'a1', type: 'p', text: 'inside', indent: 1 }, { id: 'b', type: 'p', text: 'next' },
    ]);
    const el = open('Page: Toggle');
    key(el, 'ArrowDown', { altKey: true, shiftKey: true }, [0]);
    expect(last().map((x) => x.id)).toEqual(['b', 'a', 'a1']);
  });
});

describe('pasting', () => {
  it('turns pasted Markdown into blocks', () => {
    const { last } = setup([{ id: 'a', type: 'p', text: '' }]);
    fireEvent.paste(textareas()[0], { clipboardData: { getData: () => '# Plan\n- [ ] buy rice\n- call **Ama**\n1. first' } });
    expect(last().map((b) => [b.type, b.text])).toEqual([['h1', 'Plan'], ['todo', 'buy rice'], ['bullet', 'call **Ama**'], ['numbered', 'first']]);
    expect(last()[0].id).toBe('a');
  });
  it('a pasted web address links the selected words', () => {
    const { last } = setup([{ id: 'a', type: 'p', text: 'our menu' }]);
    const el = open('Page: Text');
    el.setSelectionRange(4, 8);
    fireEvent.paste(el, { clipboardData: { getData: () => 'https://menu.example' } });
    expect(last()[0].text).toBe('our [menu](https://menu.example/)');
  });
  it('one plain line pastes normally', () => {
    const { changes } = setup([{ id: 'a', type: 'p', text: '' }]);
    const ev = fireEvent.paste(textareas()[0], { clipboardData: { getData: () => 'just words' } });
    expect(ev).toBe(true);
    expect(changes).toHaveLength(0);
  });
});

describe('document mode', () => {
  it('shows a formatting bar and no block handles', () => {
    setup([{ id: 'a', type: 'p', text: 'x' }], { mode: 'document' });
    expect(screen.getByRole('toolbar', { name: 'Formatting' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Block options' })).toBe(null);
  });
  it('switching mode changes nothing in the data', () => {
    const { changes } = setup([{ id: 'a', type: 'h1', text: 'Title' }], { mode: 'document' });
    expect(changes).toHaveLength(0);
  });
});
