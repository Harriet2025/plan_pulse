import { describe, expect, it } from 'vitest';
import { parse, plain, safeUrl, setLink, toggleMark } from './inline';

describe('parse', () => {
  it('reads each mark', () => {
    expect(parse('a **b** c')).toEqual([{ t: 'text', v: 'a ' }, { t: 'b', c: [{ t: 'text', v: 'b' }] }, { t: 'text', v: ' c' }]);
    expect(parse('*i*')[0].t).toBe('i');
    expect(parse('__u__')[0].t).toBe('u');
    expect(parse('~~s~~')[0].t).toBe('s');
    expect(parse('`x * y`')).toEqual([{ t: 'code', v: 'x * y' }]);
  });
  it('nests marks', () => {
    expect(parse('**bold *and italic***')).toEqual([{ t: 'b', c: [{ t: 'text', v: 'bold ' }, { t: 'i', c: [{ t: 'text', v: 'and italic' }] }] }]);
  });
  it('leaves unclosed, empty or loose marks as text', () => {
    expect(parse('2 * 3 = 6')).toEqual([{ t: 'text', v: '2 * 3 = 6' }]);
    expect(parse('**')).toEqual([{ t: 'text', v: '**' }]);
    expect(parse('** spaced **')).toEqual([{ t: 'text', v: '** spaced **' }]);
    expect(parse('a__b')).toEqual([{ t: 'text', v: 'a__b' }]);
  });
  it('reads links, and keeps unsafe ones as plain text', () => {
    expect(parse('[Daylo](https://dayloapp.vercel.app)')).toEqual([{ t: 'link', href: 'https://dayloapp.vercel.app/', c: [{ t: 'text', v: 'Daylo' }] }]);
    expect(parse('[x](javascript:alert(1))').some((k) => k.t === 'link')).toBe(false);
    expect(parse('[x](data:text/html,hi)').some((k) => k.t === 'link')).toBe(false);
  });
  it('reads mentions', () => {
    expect(parse('see [[page:12]] and [[day:2026-11-11]]')).toEqual([
      { t: 'text', v: 'see ' }, { t: 'mention', kind: 'page', ref: '12' }, { t: 'text', v: ' and ' }, { t: 'mention', kind: 'day', ref: '2026-11-11' },
    ]);
    expect(parse('[[evil:1]]').some((k) => k.t === 'mention')).toBe(false);
  });
  it('never throws on odd input', () => {
    for (const s of ['', null, undefined, '[[', '[](', '`', '***', '~~~~', '['.repeat(500), '*'.repeat(1000)]) expect(() => parse(s)).not.toThrow();
  });
});

describe('safeUrl', () => {
  it('allows web and mail links only', () => {
    expect(safeUrl('https://a.com/x')).toBe('https://a.com/x');
    expect(safeUrl('mailto:me@a.com')).toBe('mailto:me@a.com');
    expect(safeUrl('example.com/page')).toBe('https://example.com/page');
    expect(safeUrl('javascript:alert(1)')).toBe(null);
    expect(safeUrl('JaVaScRiPt:alert(1)')).toBe(null);
    expect(safeUrl('vbscript:x')).toBe(null);
    expect(safeUrl('not a link')).toBe(null);
  });
});

describe('plain', () => {
  it('drops the marks', () => expect(plain('**Menu** by *Friday*, [see](https://a.com) `x`')).toBe('Menu by Friday, see x'));
});

describe('toggleMark', () => {
  it('wraps the selection', () => expect(toggleMark('menu ready', 0, 4, 'b')).toEqual({ text: '**menu** ready', start: 2, end: 6 }));
  it('unwraps when the marks are just outside the selection', () => expect(toggleMark('**menu** ready', 2, 6, 'b')).toEqual({ text: 'menu ready', start: 0, end: 4 }));
  it('unwraps when the selection includes the marks', () => expect(toggleMark('**menu** ready', 0, 8, 'b')).toEqual({ text: 'menu ready', start: 0, end: 4 }));
  it('keeps spaces at the edges outside the marks', () => expect(toggleMark('a menu b', 1, 7, 'i').text).toBe('a *menu* b'));
  it('inserts a pair with nothing selected', () => expect(toggleMark('ab', 1, 1, 'code')).toEqual({ text: 'a``b', start: 2, end: 2 }));
  it('does not mistake bold for italic', () => expect(toggleMark('**menu**', 2, 6, 'i').text).toBe('***menu***'));
  it('round-trips through parse', () => expect(parse(toggleMark('done today', 0, 4, 's').text)[0].t).toBe('s'));
});

describe('setLink', () => {
  it('links the selection', () => expect(setLink('read this now', 5, 9, 'example.com').text).toBe('read [this](https://example.com/) now'));
  it('uses the address as the label when nothing is selected', () => expect(setLink('', 0, 0, 'https://a.com').text).toBe('[https://a.com](https://a.com/)'));
  it('refuses unsafe links', () => expect(setLink('x', 0, 1, 'javascript:alert(1)')).toBe(null));
});
