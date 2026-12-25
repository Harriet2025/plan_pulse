import { describe, expect, it } from 'vitest';
import { blocksToMarkdown, markdownToBlocks } from './markdown';

const strip = (bs) => bs.map(({ id, ...rest }) => rest);

describe('markdownToBlocks', () => {
  it('reads headings, lists, to-dos, quotes, code and dividers', () => {
    const md = [
      '# Launch', '## This week', '### Small', 'Plain **text** here', '- one', '  - nested', '1. first', '2) second',
      '- [ ] open', '* [x] done', '> wise words', '> 💡 remember', '---', '```js', 'let a = 1;', '', 'a++;', '```',
    ].join('\n');
    expect(strip(markdownToBlocks(md))).toEqual([
      { type: 'h1', text: 'Launch' }, { type: 'h', text: 'This week' }, { type: 'h3', text: 'Small' },
      { type: 'p', text: 'Plain **text** here' }, { type: 'bullet', text: 'one' }, { type: 'bullet', text: 'nested', indent: 1 },
      { type: 'numbered', text: 'first' }, { type: 'numbered', text: 'second' },
      { type: 'todo', text: 'open', done: false }, { type: 'todo', text: 'done', done: true },
      { type: 'quote', text: 'wise words' }, { type: 'callout', text: 'remember' }, { type: 'divider', text: '' },
      { type: 'code', text: 'let a = 1;\n\na++;', lang: 'js' },
    ]);
  });
  it("converts Markdown's other bold and italic to Daylo's", () => {
    expect(markdownToBlocks('__bold__ and _italic_ and <u>under</u>')[0].text).toBe('**bold** and *italic* and __under__');
  });
  it('keeps snake_case words as they are', () => expect(markdownToBlocks('my_file_name')[0].text).toBe('my_file_name'));
  it('stops at 300 blocks', () => expect(markdownToBlocks(Array.from({ length: 400 }, (_, i) => `line ${i}`).join('\n'))).toHaveLength(300));
  it('gives every block its own id', () => {
    const ids = markdownToBlocks('a\nb\nc').map((b) => b.id);
    expect(new Set(ids).size).toBe(3);
  });
});

describe('blocksToMarkdown', () => {
  it('writes each block type, numbering lists', () => {
    const md = blocksToMarkdown([
      { type: 'h1', text: 'Plan' }, { type: 'p', text: 'Hello __there__' }, { type: 'numbered', text: 'a' }, { type: 'numbered', text: 'b' },
      { type: 'numbered', text: 'b.1', indent: 1 }, { type: 'numbered', text: 'c' }, { type: 'todo', text: 't', done: true },
      { type: 'divider', text: '' }, { type: 'code', text: 'x', lang: 'py' }, { type: 'callout', text: 'note' },
    ], 'My page');
    expect(md).toBe([
      '# My page', '', '# Plan', '', 'Hello <u>there</u>', '', '1. a', '2. b', '  1. b.1', '3. c', '- [x] t', '', '---', '',
      '```py', 'x', '```', '', '> 💡 note', '',
    ].join('\n'));
  });
  it('round-trips through markdownToBlocks', () => {
    const blocks = [
      { type: 'h', text: 'Menu' }, { type: 'bullet', text: '**Jollof** GH₵ 60' }, { type: 'todo', text: 'Call *Ama*', done: false },
      { type: 'quote', text: 'Small steps' }, { type: 'p', text: '[site](https://a.com/) and __underline__' },
    ];
    expect(strip(markdownToBlocks(blocksToMarkdown(blocks)))).toEqual(blocks);
  });
});
