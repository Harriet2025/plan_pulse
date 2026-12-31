// Takes the home page's screenshots of the real app, with sample data (see vite.config.mjs).
//   node scripts/shots/take.mjs [only-this-name]
// Needs Chrome installed and the sample-data app served on port 4210 (build it with that config, then
// node scripts/shots/serve.mjs <folder> 4210). Writes public/shots/<name>.webp.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.resolve('public/shots');
const BASE = 'http://localhost:4210';
const PORT = 9341;
const only = process.argv[2];
mkdirSync(OUT, { recursive: true });
const profile = path.join(tmpdir(), `daylo-shots-${Date.now()}`);
const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws, id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
};
async function connect() {
  for (let t = 0; t < 60; t++) {
    try {
      const page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((p) => p.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.onmessage = (m) => {
          const d = JSON.parse(m.data);
          if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.log('page error:', String(d.params.args[0]?.value ?? d.params.args[0]?.description).slice(0, 300));
          const p = d.id && pending.get(d.id);
          if (p) { pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); }
        };
        return;
      }
    } catch { /* starting */ }
    await sleep(250);
  }
  throw new Error('Chrome did not start');
}

const size = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile });
// Hide the "install the app" nudge and the toasts, which are not part of what the pictures show
const CLEAN = '[aria-label="Install the app"], [role="status"] { display: none !important } * { caret-color: transparent !important }';
async function open(query = '') {
  await send('Page.navigate', { url: `${BASE}/${query}` });
  await sleep(3200);
  await js(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(CLEAN)}; document.head.appendChild(s); })()`);
}
/** Clicks the first button, link or tab whose text or label matches. */
async function click(re) {
  const ok = await js(`(() => { const r = ${re}; const el = [...document.querySelectorAll('button,a,[role=tab]')].find((e) => r.test(((e.getAttribute('aria-label')||'') + ' ' + e.innerText).trim())); if (!el) return false; el.click(); return true; })()`);
  if (!ok) console.log('could not find', re);
  await sleep(1400);
  return ok;
}
const want = (name) => !only || only === name;
// The working area of a laptop screen, without the sidebar: bigger and easier to read on the home page (16:10)
const MAIN = { x: 256, y: 0, width: 1184, height: 740 };
async function save(name, clip) {
  const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 88, ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  writeFileSync(path.join(OUT, `${name}.webp`), Buffer.from(data, 'base64'));
  console.log('saved', name, clip ? `${Math.round(clip.width)}x${Math.round(clip.height)}` : '');
}
/** The box of the open dialog's panel (the smallest box that holds its heading and its buttons). */
const dialogBox = () => js(`(() => {
  const d = document.querySelector('[role=dialog]'); if (!d) return null;
  let el = d; const vw = innerWidth, vh = innerHeight;
  // a full-screen backdrop: step into the child that holds the content
  while (el && el.getBoundingClientRect().width >= vw - 2 && el.children.length) el = [...el.children].sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0];
  const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, innerHeight - r.y) };
})()`);
const boxOf = (sel, pad = 0) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x - ${pad}, y: r.y - ${pad}, width: r.width + ${pad * 2}, height: Math.min(r.height + ${pad * 2}, innerHeight - r.y + ${pad}) }; })()`);

await connect();
await send('Page.enable');
await send('Runtime.enable');

// The dashboard on a laptop
await size(1440, 900);
if (want('dashboard')) { await open(); await save('dashboard'); }

// The planner, at each zoom: the year, a month, the week, today
if (['planner-day', 'planner-week', 'planner-month', 'planner-year'].some(want)) {
  await open(); await click('/^Planner$/');
  for (const [tab, name] of [['Day', 'planner-day'], ['Week', 'planner-week'], ['Month', 'planner-month'], ['Year', 'planner-year']]) {
    await click(`/^${tab}$/`);
    if (want(name)) await save(name, MAIN);
  }
}

// "What should I do now?" and the focus timer it starts
if (want('next') || want('focus')) {
  await open(); await click('/What should I do now/');
  if (want('next')) await save('next', await dialogBox());
  await click('/Start this task/'); await sleep(1200);
  if (await js("!!document.querySelector('[role=dialog]')")) await click('/^Close$/');
  // The focus timer is a card pinned to the corner of the screen
  if (want('focus')) await save('focus', await js(`(() => { const t = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /^\\s*Focusing on/.test(e.textContent));
    let el = t; while (el && getComputedStyle(el).position !== 'fixed') el = el.parentElement; if (!el) return null; const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`));
}

for (const [label, name] of [['/^Catch up/', 'catchup'], ['/^History/', 'history'], ['/^Partners/', 'partners'], ['/^Journal$/', 'journal']]) {   // calendar: see below
  if (!want(name)) continue;
  await open(); await click(label); await sleep(800);
  await save(name, MAIN);
}

/** Types into a form field the way React expects (sets the value, then fires the event it listens for). */
const fill = (sel, val) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false;
  const proto = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : e.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(e, ${JSON.stringify(val)});
  e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); return true; })()`);

// Categories: the built-in ones, and making your own
if (want('categories')) {
  await open(); await click('/^Categories$/'); await click('/^New category$/');
  await fill('input[maxlength="40"]', 'Catering business'); await sleep(500);
  await save('categories', MAIN);
}

// A new goal, with its area of life being one the person adds there and then
if (want('newgoal')) {
  await open(); await click('/^New goal$/'); await sleep(600);
  await fill('#gTitle', 'Get my driving licence');
  await fill('#gTasks', 'Book the theory test\nTen lessons with Uncle Yaw\nPractise parking on Saturdays');
  await fill('#gCategory', 'new'); await sleep(500);
  await fill('[role=dialog] input[maxlength="40"]', 'Driving'); await sleep(500);
  await save('newgoal', await dialogBox());
}

// Reflecting on a goal
if (want('reflect')) {
  await open(); await click('/^Planner$/'); await click('/^Week$/'); await click('/^Reflect$/'); await sleep(600);
  await js(`(() => { const t = document.querySelector('[role=dialog] textarea'); if (t) { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, 'Running with Kofi on Monday made it easy. Wednesday was harder, but I still went.'); t.dispatchEvent(new Event('input', { bubbles: true })); } })()`);
  await sleep(500);
  await save('reflect', await dialogBox());
}

// Reviewing the day (the wind-down)
if (want('winddown')) {
  await open(); await click('/^Planner$/'); await click('/Review today/'); await sleep(800);
  await save('winddown', MAIN);
}

// The same dashboard in other colours and in dark mode: everyone makes it their own
await size(1280, 800);
for (const [accent, theme] of [['pink', 'light'], ['teal', 'light'], ['purple', 'light'], ['green', 'light'], ['blue', 'dark']]) {
  const name = `look-${accent}-${theme}`;
  if (!want(name)) continue;
  await open(`?accent=${accent}&theme=${theme}`);
  await save(name);
}

// One goal card from the planner, for the "who it is for" part of the home page
const cardOf = (title) => js(`(() => { const t = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === ${JSON.stringify(title)});
  let el = t; while (el && !/rounded-3xl/.test(el.className)) el = el.parentElement; if (!el) return null;
  const r = el.getBoundingClientRect(); return { x: r.x - 14, y: r.y + scrollY - 14, width: r.width + 28, height: r.height + 28 }; })()`);
await size(1440, 900);
for (const [tab, title, name] of [['Month', 'Pass my final exams with a First Class', 'goal-school'], ['Year', 'Launch my catering side business', 'goal-work'], ['Week', 'Lead the youth choir rehearsal', 'goal-church']]) {
  if (!want(name)) continue;
  await open(); await click('/^Planner$/'); await click(`/^${tab}$/`); await sleep(600);
  const box = await cardOf(title);
  if (!box) { console.log('no card for', title); continue; }
  const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 88, captureBeyondViewport: true, clip: { ...box, scale: 1 } });
  writeFileSync(path.join(OUT, `${name}.webp`), Buffer.from(data, 'base64'));
  console.log('saved', name, `${Math.round(box.width)}x${Math.round(box.height)}`);
}

// Pages: a page with formatting, nested numbering, a toggle and code, beside the page list; and Find anything
await size(1440, 900);
if (want('pages')) {
  await open(); await click('/^Pages$/'); await sleep(600);
  await click('/Semester 2 revision$/'); await sleep(500); await click('/Data structures$/'); await sleep(1200);
  await js(`document.activeElement?.blur()`);
  await save('pages', MAIN);
}
if (want('pages-find')) {
  await open(); await click('/^Pages$/'); await sleep(600);
  await js(`window.dispatchEvent(new Event('daylo:quickfind'))`); await sleep(900);
  await js(`(() => { const i = document.querySelector('[role=dialog] input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'tree'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(1400);
  await js(`(() => { const o = document.querySelector('[role=dialog]').parentElement; o.style.background = 'transparent'; o.style.backdropFilter = 'none'; })()`); await sleep(300);
  await save('pages-find', await boxOf('[role=dialog]', 0));
}

// Habits: today's check-ins beside one habit's streaks, 12-week grid and weekly bars
if (want('habits')) {
  await open(); await click('/^Habits$/'); await sleep(900);
  await click('/^Tick off Drink 8 glasses of water for today/'); await sleep(300);   // the morning's first tick
  await js(`document.activeElement?.blur()`);
  await save('habits', MAIN);
}

// Calendar: this week's time grid with events, plans and habits together; and the year at a glance
if (want('calendar')) {
  await open(); await click('/^Calendar/'); await sleep(900);
  await click('/^Week$/'); await sleep(900);
  await js(`document.activeElement?.blur()`);
  await save('calendar', MAIN);
}
if (want('calendar-year')) {
  await open(); await click('/^Calendar/'); await sleep(900);
  await click('/^Year$/'); await sleep(900);
  // Only the busy second half of the year, for the picture (the sample data is around November)
  await js(`['January', 'February', 'March', 'April', 'May', 'June'].forEach((m) => { document.querySelector('button[aria-label="Open ' + m + ' 2026"]').parentElement.style.display = 'none'; })`); await sleep(400);
  await js(`document.activeElement?.blur()`);
  await save('calendar-year', MAIN);
}

// Projects: the final year project's board; and My tasks across every project and goal
if (want('projects')) {
  await open(); await click('/^Projects$/'); await sleep(900); await js(`[...document.querySelectorAll('button[aria-pressed]')].find((b) => b.textContent.trim() === 'Projects')?.click()`); await sleep(700);
  await click('/Open the Final year project/'); await sleep(1300);
  await click('/^Board$/'); await sleep(600);
  await js(`document.activeElement?.blur()`);
  await save('projects', MAIN);
}
if (want('projects-tasks')) {
  await open(); await click('/^Projects$/'); await sleep(900);
  await click('/My tasks/'); await sleep(800);
  await js(`document.activeElement?.blur()`);
  await save('projects-tasks', MAIN);
}

// Money: the month at a glance (accounts, totals, where it went, budgets); and the savings goals
if (want('money')) {
  await open(); await click('/Open the Money dashboard/'); await sleep(1200);
  await js(`document.activeElement?.blur()`);
  await save('money', MAIN);
}
if (want('money-savings')) {
  await open(); await click('/Open the Money dashboard/'); await sleep(1200);
  await click('/^Savings$/'); await sleep(700);
  await js(`document.activeElement?.blur()`);
  await save('money-savings', MAIN);
}

// Content planner: the board from idea to posted; and the results of what was posted
if (want('content')) {
  await open(); await click('/^Content$/'); await sleep(900);
  await click('/^Board$/'); await sleep(500);
  await js(`document.activeElement?.blur()`);
  await save('content', MAIN);
}
if (want('content-results')) {
  await open(); await click('/^Content$/'); await sleep(900);
  await click('/^Results$/'); await sleep(600);
  await click('/^Last 90 days$/'); await sleep(400);
  await js(`document.activeElement?.blur()`);
  await save('content-results', MAIN);
}

// Goals kept as books, the vision board, projects as folders, and a project's page
await size(1440, 900);
if (want('goals')) { await open(); await click('/^Goals$/'); await sleep(1200); await save('goals', MAIN); }
if (want('goals-book')) {
  await open(); await click('/^Goals$/'); await sleep(900);
  await click('/Open the Monthly goals book/'); await sleep(1500);
  await save('goals-book', MAIN);
}
if (want('vision')) {
  await open(); await click('/^Vision board$/'); await sleep(1000);
  await click('/^2026 vision board$/'); await sleep(2200); await js(`(async () => { for (let i = 0; i < 40 && [...document.images].some((im) => !im.complete); i++) await new Promise((r) => setTimeout(r, 250)); })()`); await sleep(500);
  await save('vision', MAIN);
}
if (want('folders')) {
  await open(); await click('/^Projects$/'); await sleep(1200); await js(`[...document.querySelectorAll('button[aria-pressed]')].find((b) => b.textContent.trim() === 'Projects')?.click()`); await sleep(700);
  await js(`document.activeElement?.blur()`);
  await save('folders', { x: 256, y: 0, width: 1184, height: 660 });
}
if (want('project-page')) {
  await open(); await click('/^Projects$/'); await sleep(900); await js(`[...document.querySelectorAll('button[aria-pressed]')].find((b) => b.textContent.trim() === 'Projects')?.click()`); await sleep(700);
  await click('/Open the Final year project/'); await sleep(1300);
  await click('/^Page$/'); await sleep(900);
  await js(`document.activeElement?.blur()`);
  await save('project-page', MAIN);
}

// On a phone, one screen of each part, the way it looks there (with the menu at the bottom)
await size(390, 844, true);
/** Goes to a part on the phone: from the bottom menu, or from More. */
async function phoneGo(label) {
  const inBar = await js(`[...document.querySelectorAll('nav[aria-label=Main] [role=tab]')].some((b) => b.textContent.trim().replace(/\\d+$/, '') === ${JSON.stringify(label)})`);
  if (inBar) { await js(`[...document.querySelectorAll('nav[aria-label=Main] [role=tab]')].find((b) => b.textContent.trim().replace(/\\d+$/, '') === ${JSON.stringify(label)}).click()`); await sleep(1300); return; }
  await js(`[...document.querySelectorAll('nav[aria-label=Main] [role=tab]')].find((b) => b.textContent.trim() === 'More').click()`); await sleep(600);
  await js(`[...document.querySelectorAll('[role=dialog][aria-label="More sections"] button')].find((b) => b.textContent.trim().startsWith(${JSON.stringify(label)})).click()`); await sleep(1300);
}
for (const [name, label, then] of [
  ['m-goals', 'Goals'], ['m-book', 'Goals', async () => { await click('/Open the Weekly goals book/'); await sleep(1400); }],
  ['m-vision', 'Vision board', async () => { await click('/^2026 vision board$/'); await sleep(2200); await js(`(async () => { for (let i = 0; i < 40 && [...document.images].some((im) => !im.complete); i++) await new Promise((r) => setTimeout(r, 250)); })()`); await sleep(500); }],
  ['m-folders', 'Projects', async () => { await js(`[...document.querySelectorAll('button[aria-pressed]')].find((b) => b.textContent.trim() === 'Projects')?.click()`); await sleep(700); }], ['m-calendar', 'Calendar'], ['m-habits', 'Habits'], ['m-pages', 'Pages'],
  ['m-journal', 'Journal'], ['m-content', 'Content'], ['m-partners', 'Partners'], ['m-planner', 'Planner'],
  ['m-week', 'Planner', async () => { await click('/^Week$/'); await sleep(900); }],
  ['m-day', 'Planner', async () => { await click('/^Day$/'); await sleep(900); }],
  ['m-history', 'History'],
  ['m-money', 'Home', async () => { await click('/Open the Money dashboard/'); await sleep(1400); await click('/^Overview$/'); await sleep(600); }],
]) {
  if (!want(name)) continue;
  await open(); await phoneGo(label); if (then) await then();
  await js(`window.scrollTo(0, 0); document.activeElement?.blur()`); await sleep(400);
  await save(name);
}

// The phone home screen in other colours and in dark mode
for (const [accent, theme] of [['pink', 'light'], ['teal', 'light'], ['purple', 'light'], ['green', 'light'], ['blue', 'dark']]) {
  const name = `m-look-${accent}-${theme}`;
  if (!want(name)) continue;
  await open(`?accent=${accent}&theme=${theme}`);
  await save(name);
}

// On a phone. The home screen is taken whole (it scrolls inside the phone on the home page), without its bottom bar,
// which is saved on its own and laid over it
await size(390, 844, true);
if (want('phone')) { await open(); await save('phone'); }
if (want('phone-planner')) { await open(); await click('/Planner/'); await save('phone-planner'); }
if (want('phone-partners')) { await open(); await click('/^Partners/'); await sleep(800); await save('phone-partners'); }
if (want('phone-catchup')) { await open(); await click('/^Catch up/'); await sleep(800); await save('phone-catchup'); }
if (want('phone-nav')) { await open(); await save('phone-nav', await boxOf('nav[aria-label="Main"]')); }
if (want('phone-tall')) {
  await open();
  await js(`(() => { const s = document.createElement('style'); s.textContent = 'nav[aria-label="Main"] { display: none !important }'; document.head.appendChild(s); })()`);
  await sleep(400);
  const h = Math.min(await js('document.documentElement.scrollHeight'), 2600);
  const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 86, captureBeyondViewport: true, clip: { x: 0, y: 0, width: 390, height: h, scale: 1 } });
  writeFileSync(path.join(OUT, 'phone-tall.webp'), Buffer.from(data, 'base64'));
  console.log('saved phone-tall 390x' + h);
}

ws.close(); proc.kill();
await sleep(500);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome still letting go */ }
