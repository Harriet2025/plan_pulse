// The app icons (browser tab, phone home screen, desktop app), drawn from the logo in public/brand/daylo-mark.svg.
//   node scripts/make-icons.mjs
// Uses Chrome to turn the SVG into PNGs, and writes the same icons into public/icons/ and into each colour's folder
// (public/icons/<colour>/), since the logo looks the same whichever app colour someone picks.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const svg = readFileSync(join(root, 'public/brand/daylo-mark.svg'), 'utf8');
// Small sizes drop the three spark lines, which would only be a smudge, and crop to the "D"
const plain = svg.replace(/<path stroke="#1673F2" stroke-width="5.6"[^>]*\/>/, '').replace('viewBox="0 0 112 100"', 'viewBox="-1 13 90 90"');

const tmp = mkdtempSync(join(tmpdir(), 'daylo-icons-'));
function render(name, size, mark, { bg = '#FFFFFF', scale = 0.76, radius = 0 } = {}) {
  const html = `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;overflow:hidden;background:transparent">
<div style="width:${size}px;height:${size}px;display:grid;place-items:center;background:${bg};border-radius:${radius * size}px">
<div style="width:${scale * size}px;height:${scale * size}px;display:grid;place-items:center">${mark.replace('<svg ', '<svg style="width:100%;height:100%" ')}</div></div></body></html>`;
  const file = join(tmp, `${name}.html`);
  writeFileSync(file, html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000',
    `--window-size=${size},${size}`, `--screenshot=${join(tmp, `${name}.png`)}`, pathToFileURL(file).href], { stdio: 'ignore' });
  return join(tmp, `${name}.png`);
}

const made = {
  'icon-512.png': render('icon-512', 512, svg),
  'icon-192.png': render('icon-192', 192, svg),
  'apple-touch-icon.png': render('apple', 180, svg),
  'maskable-512.png': render('maskable', 512, svg, { scale: 0.58 }),   // phones crop maskable icons to a circle
  'favicon-32.png': render('favicon', 32, plain, { bg: 'transparent', scale: 1 }),
};
const icons = join(root, 'public/icons');
const folders = [icons, ...readdirSync(icons).map((d) => join(icons, d)).filter((d) => statSync(d).isDirectory())];
for (const dir of folders) {
  mkdirSync(dir, { recursive: true });
  for (const [file, from] of Object.entries(made)) copyFileSync(from, join(dir, file));
}
copyFileSync(made['icon-192.png'], join(root, 'public/icon-192.png'));
rmSync(tmp, { recursive: true, force: true });
console.log(`Wrote ${Object.keys(made).length} icons into ${folders.length} folders.`);
