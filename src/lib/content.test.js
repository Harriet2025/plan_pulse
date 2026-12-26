import { describe, expect, it } from 'vitest';
import {
  byStage, captionCheck, engagement, isLate, mondayOf, onDay, parseTags, pillarChoices, repurpose, results, shortNumber, upcoming, weeklyRhythm,
} from './content';
import { itemsOn, KINDS } from './calendar';

const TODAY = '2026-11-11';   // a Wednesday
const C = (id, f = {}) => ({ id, title: `c${id}`, stage: 'IDEA', platform: 'INSTAGRAM', format: 'POST', date: null, time: null, pillar: null,
  script: '', caption: '', hashtags: '', notes: '', link: null, goalId: null, postedOn: null, views: null, likes: null, comments: null, shares: null, saves: null, ...f });

describe('content planner', () => {
  it('sorts items into stages, dated first and posted newest first', () => {
    const s = byStage([C(1), C(2, { date: '2026-11-20' }), C(3, { date: '2026-11-12' }), C(4, { stage: 'POSTED', postedOn: '2026-11-01' }), C(5, { stage: 'POSTED', postedOn: '2026-11-09' })]);
    expect(s.IDEA.map((x) => x.id)).toEqual([3, 2, 1]);
    expect(s.POSTED.map((x) => x.id)).toEqual([5, 4]);
    expect(s.READY).toEqual([]);
  });
  it('knows what is late and what is coming up', () => {
    const items = [C(1, { date: '2026-11-09', stage: 'READY' }), C(2, { date: '2026-11-09', stage: 'POSTED' }), C(3, { date: '2026-11-11' }), C(4, { date: '2026-11-17' }), C(5, { date: '2026-11-18' })];
    expect(isLate(items[0], TODAY)).toBe(true);
    expect(isLate(items[1], TODAY)).toBe(false);
    const u = upcoming(items, TODAY);
    expect(u.late.map((x) => x.id)).toEqual([1]);
    expect(u.soon.map((x) => x.id)).toEqual([3, 4]);   // the 18th is the eighth day
    expect(onDay(items, '2026-11-09').map((x) => x.id)).toEqual([2, 1]);
  });
  it('checks a caption against its platform', () => {
    expect(parseTags('Hot jollof #Accra #jollof_rice and #Accra')).toEqual(['#Accra', '#jollof_rice', '#Accra']);
    const ok = captionCheck('INSTAGRAM', 'Order now', '#accra #food');
    expect(ok).toMatchObject({ length: 23, limit: 2200, over: false, tags: 2, tagLimit: 30, tagsOver: false });
    expect(captionCheck('X', 'x'.repeat(281), '').over).toBe(true);
    const many = Array.from({ length: 31 }, (_, i) => `#t${i}`).join(' ');
    expect(captionCheck('INSTAGRAM', '', many).tagsOver).toBe(true);
    expect(captionCheck('BLOG', 'y'.repeat(9000), '').over).toBe(false);
  });
  it('works out engagement and results', () => {
    expect(engagement(C(1, { views: 1000, likes: 80, comments: 10, shares: 5, saves: 5 }))).toBe(10);
    expect(engagement(C(1, { views: 0, likes: 3 }))).toBe(null);
    const items = [
      C(1, { stage: 'POSTED', postedOn: '2026-11-02', platform: 'TIKTOK', pillar: 'Recipes', views: 5000, likes: 400 }),
      C(2, { stage: 'POSTED', postedOn: '2026-11-05', platform: 'INSTAGRAM', pillar: 'Recipes', views: 800, likes: 90 }),
      C(3, { stage: 'POSTED', postedOn: '2026-11-06', platform: 'INSTAGRAM', pillar: 'Offers', views: null }),
      C(4, { stage: 'POSTED', postedOn: '2026-10-20', platform: 'INSTAGRAM', views: 9999 }),
      C(5, { stage: 'READY', date: '2026-11-05', views: 7 }),
    ];
    const r = results(items, '2026-11-01', '2026-11-30');
    expect(r.count).toBe(3);
    expect(r.totals.views).toBe(5800);
    expect(r.byPlatform.map((g) => [g.key, g.count])).toEqual([['INSTAGRAM', 2], ['TIKTOK', 1]]);
    expect(r.byPillar[0]).toMatchObject({ key: 'Recipes', count: 2, views: 5800 });
    expect(r.top.map((x) => x.id)).toEqual([1, 2]);
  });
  it('counts posts per week', () => {
    expect(mondayOf('2026-11-11')).toBe('2026-11-09');
    expect(mondayOf('2026-11-09')).toBe('2026-11-09');
    const w = weeklyRhythm([C(1, { stage: 'POSTED', postedOn: '2026-11-10' }), C(2, { stage: 'POSTED', postedOn: '2026-11-02' }), C(3, { stage: 'POSTED', postedOn: '2026-11-08' }), C(4, { date: '2026-11-10' })], TODAY, 3);
    expect(w).toEqual([{ monday: '2026-10-26', count: 0 }, { monday: '2026-11-02', count: 2 }, { monday: '2026-11-09', count: 1 }]);
  });
  it('repurposes an item for another platform', () => {
    const f = repurpose(C(1, { stage: 'POSTED', platform: 'INSTAGRAM', format: 'REEL', script: 'Hook...', caption: 'Hi', date: '2026-11-01', views: 50, pillar: 'Tips' }), 'YOUTUBE');
    expect(f).toMatchObject({ stage: 'SCRIPT', platform: 'YOUTUBE', format: 'SHORT', script: 'Hook...', caption: 'Hi', pillar: 'Tips' });
    expect(f.date).toBeUndefined();
    expect(f.views).toBeUndefined();
  });
  it('suggests pillars and shortens numbers', () => {
    expect(pillarChoices([C(1, { pillar: 'Recipes' }), C(2, { pillar: 'Recipes' }), C(3, { pillar: 'Tips' })]).slice(0, 3)).toEqual(['Recipes', 'Tips', 'Behind the scenes']);
    expect([shortNumber(950), shortNumber(1200), shortNumber(15000), shortNumber(2_300_000), shortNumber(null)]).toEqual(['950', '1.2K', '15K', '2.3M', '—']);
  });
  it('shows planned content on the calendar', () => {
    const all = new Set(KINDS.map((k) => k.id));
    const content = [C(1, { date: TODAY, time: '18:00', stage: 'READY', title: 'Jollof reel' }), C(2, { date: TODAY }), C(3, { date: '2026-11-10', stage: 'READY' }), C(4, { stage: 'POSTED', postedOn: TODAY, date: '2026-11-09' })];
    const items = itemsOn({ key: TODAY, goals: [], dayPlans: [], events: [], categories: [], content, kinds: all, now: new Date(2026, 10, 11, 9) }).filter((i) => i.kind === 'content');
    expect(items.map((i) => i.content.id).sort()).toEqual([1, 2, 4]);
    const reel = items.find((i) => i.content.id === 1);
    expect(reel).toMatchObject({ allDay: false, from: 18 * 60, title: 'Jollof reel' });
    expect(items.find((i) => i.content.id === 4).done).toBe(true);
    const late = itemsOn({ key: '2026-11-10', goals: [], dayPlans: [], events: [], categories: [], content, kinds: all, now: new Date(2026, 10, 11, 9) });
    expect(late.find((i) => i.kind === 'content').overdue).toBe(true);
    expect(itemsOn({ key: TODAY, goals: [], dayPlans: [], events: [], categories: [], content, kinds: new Set(['event']) })).toEqual([]);
  });
});
