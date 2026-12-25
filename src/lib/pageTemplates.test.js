import { describe, expect, it } from 'vitest';
import { RICH_TYPES } from '../components/BlockEditor';
import { PAGE_TEMPLATES, templateByKey } from './pageTemplates';

describe('page templates', () => {
  it('each has a name, icon, title and valid blocks', () => {
    const types = new Set(RICH_TYPES.map((t) => t.type));
    for (const t of PAGE_TEMPLATES) {
      expect(t.name && t.icon && t.title && t.hint).toBeTruthy();
      const blocks = t.blocks();
      expect(blocks.length).toBeGreaterThan(2);
      for (const b of blocks) {
        expect(types.has(b.type)).toBe(true);
        expect(typeof b.text).toBe('string');
        expect(b.id).toMatch(/^[a-z0-9]{1,8}$/);
        expect(b.indent ?? 0).toBeLessThanOrEqual(3);
      }
    }
  });
  it('gives fresh block ids every time it is used', () => {
    const a = templateByKey('meeting').blocks().map((b) => b.id);
    const b = templateByKey('meeting').blocks().map((x) => x.id);
    expect(a.some((x) => b.includes(x))).toBe(false);
  });
  it('keys are unique', () => {
    expect(new Set(PAGE_TEMPLATES.map((t) => t.key)).size).toBe(PAGE_TEMPLATES.length);
  });
});
