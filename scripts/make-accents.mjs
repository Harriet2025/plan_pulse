// Builds the app colours people can pick in Settings → Appearance (blue, pink, purple, …), for light and dark.
//   node scripts/make-accents.mjs
// Writes:
//   src/accents.css                     every colour's tokens, for <html data-accent="…" data-theme="light|dark">
//   public/manifest-<id>.webmanifest    the install file for that colour (the icons are the Daylo logo for every
//                                       colour: scripts/make-icons.mjs)
// Blue is the original hand-tuned palette in src/index.css, so it is not rebuilt.
//
// Each shade is found by searching lightness until it meets a contrast target, so every pairing the app uses keeps
// WCAG AA (4.5:1) for text, in both themes, whatever colour is picked. The script stops with an error if one does not.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// The palettes people can pick in Settings → Appearance. Each one colours the whole app, not only the buttons:
//   h, s    the main colour (buttons, links, progress, the selected menu item)
//   h2, s2  the second colour (labels, secondary chips and charts)
//   tint    how strongly the page, cards and borders lean toward the main colour (0 = plain grey)
//   hero    the deep banner colour [hue, saturation]; defaults to the main colour
// "daylo" is the default and uses the logo's own blues (#1673F2 and the navy #0E1E4E).
export const ACCENTS = [
  { id: 'daylo', name: 'Daylo', h: 215, s: 0.89, h2: 226, s2: 0.42, tint: 0.3, hero: [226, 0.7] },
  { id: 'blush', name: 'Blush', h: 334, s: 0.6, h2: 290, s2: 0.32, tint: 0.7, hero: [300, 0.3] },
  { id: 'lavender', name: 'Lavender', h: 262, s: 0.6, h2: 300, s2: 0.38, tint: 0.6 },
  { id: 'ocean', name: 'Ocean', h: 192, s: 0.8, h2: 222, s2: 0.55, tint: 0.5 },
  { id: 'forest', name: 'Forest', h: 145, s: 0.5, h2: 80, s2: 0.42, tint: 0.45 },
  { id: 'sunset', name: 'Sunset', h: 18, s: 0.85, h2: 345, s2: 0.6, tint: 0.55, hero: [350, 0.45] },
  { id: 'mocha', name: 'Mocha', h: 24, s: 0.45, h2: 38, s2: 0.5, tint: 0.5 },
  { id: 'berry', name: 'Berry', h: 322, s: 0.7, h2: 266, s2: 0.5, tint: 0.55, hero: [280, 0.45] },
  { id: 'honey', name: 'Honey', h: 38, s: 0.9, h2: 18, s2: 0.6, tint: 0.55, hero: [24, 0.5] },
  { id: 'graphite', name: 'Graphite', h: 215, s: 0.12, h2: 200, s2: 0.22, tint: 0.35 },
  // Two-colour palettes: a deep banner in one colour, buttons and highlights in another, plain near-grey pages
  { id: 'navygold', name: 'Navy & Gold', h: 40, s: 0.9, h2: 222, s2: 0.5, tint: 0.08, hero: [224, 0.6] },
  { id: 'steel', name: 'Steel & Orange', h: 22, s: 0.9, h2: 210, s2: 0.3, tint: 0.06, hero: [212, 0.3] },
  { id: 'emerald', name: 'Emerald & Navy', h: 158, s: 0.75, h2: 224, s2: 0.5, tint: 0.15, hero: [224, 0.55] },
  { id: 'lagoon', name: 'Teal & Coral', h: 8, s: 0.75, h2: 182, s2: 0.7, tint: 0.1, hero: [186, 0.6] },
  { id: 'olive', name: 'Olive & Sand', h: 78, s: 0.5, h2: 34, s2: 0.6, tint: 0.3, hero: [85, 0.3] },
  { id: 'crimson', name: 'Crimson & Slate', h: 352, s: 0.7, h2: 215, s2: 0.25, tint: 0.06, hero: [218, 0.25] },
  { id: 'indigo', name: 'Indigo & Cyan', h: 190, s: 0.85, h2: 240, s2: 0.6, tint: 0.15, hero: [240, 0.55] },
  { id: 'espresso', name: 'Espresso & Mint', h: 160, s: 0.55, h2: 28, s2: 0.4, tint: 0.1, hero: [24, 0.35] },
  { id: 'carbon', name: 'Carbon & Lime', h: 90, s: 0.65, h2: 200, s2: 0.2, tint: 0.03, hero: [220, 0.08] },
  { id: 'royal', name: 'Royal & Amber', h: 36, s: 0.9, h2: 256, s2: 0.55, tint: 0.08, hero: [258, 0.5] },
];
// Colours people picked before the palettes existed, and the palette that replaces each
export const RENAMED = { blue: 'daylo', pink: 'blush', purple: 'lavender', teal: 'ocean', green: 'forest', orange: 'sunset', brown: 'mocha' };

// ---- colour maths -------------------------------------------------------------------------------------------
const hsl = (h, s, l) => {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255));
};
const lum = (rgb) => {
  const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const WHITE = [255, 255, 255];
/** The lightest shade (h, s) that still has `ratio` against `bg` (for dark shades under light text or on light bg). */
const darkest = (h, s, bg, ratio, start = 0.6) => { for (let l = start; l > 0; l -= 0.002) { const c = hsl(h, s, l); if (contrast(c, bg) >= ratio) return c; } throw new Error('no shade'); };
/** The darkest shade (h, s) that has `ratio` against a dark `bg`. */
const lightest = (h, s, bg, ratio, start = 0.4) => { for (let l = start; l < 1; l += 0.002) { const c = hsl(h, s, l); if (contrast(c, bg) >= ratio) return c; } throw new Error('no shade'); };
const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
const css = (c) => c.join(' ');

function palette(a) {
  const { h, s, tint } = a;
  const g = (sat) => sat * tint;   // saturation for the greys
  // Light theme
  const L = {
    ivory: hsl(h, g(0.95), 0.955), soft: WHITE, panel: hsl(h, g(0.85), 0.94), raised: hsl(h, g(0.7), 0.9), oat: hsl(h, g(0.6), 0.87),
    charcoal: hsl(h, g(0.27), 0.17), muted: hsl(h, g(0.19), 0.32), faint: hsl(h, g(0.16), 0.4),
  };
  L.rust = darkest(h, s, WHITE, 4.8, 0.55);
  L.btn = L.rust;
  L['rust-strong'] = darkest(h, s, WHITE, 7.0, 0.5);
  L['rust-dark'] = darkest(h, s, L.ivory, 7.0, 0.5);
  const h2 = a.h2 ?? h + 14, s2 = a.s2 ?? s * 0.9;
  const [hh, hs] = a.hero ?? [h, s];
  L.blush = darkest(h2, s2, WHITE, 4.6, 0.6);
  L['blush-dark'] = darkest(h2, s2, WHITE, 6.0, 0.6);
  L.deep = L.charcoal;
  // Banners: a flat, deep shade of the colour (not a bright gradient)
  L['hero-from'] = hsl(hh, Math.min(hs, 0.7), 0.22);
  L['hero-to'] = hsl(hh, Math.min(hs, 0.65), 0.15);
  L['tab-active'] = L.rust;
  // Dark theme
  const D = {
    ivory: hsl(h, g(0.4), 0.1), soft: hsl(h, g(0.35), 0.165), panel: hsl(h, g(0.33), 0.2), raised: hsl(h, g(0.3), 0.25), oat: hsl(h, g(0.28), 0.265),
    charcoal: hsl(h, g(0.25), 0.96), muted: hsl(h, g(0.16), 0.81), faint: hsl(h, g(0.14), 0.72),
  };
  D.rust = lightest(h, s, D.soft, 4.6, 0.45);
  D.btn = darkest(h, s, WHITE, 5.2, 0.6);
  D['rust-strong'] = darkest(h, s, WHITE, 6.4, 0.6);
  D['rust-dark'] = lightest(h, s * 0.85, D.soft, 6.8, 0.5);
  D.blush = lightest(h2, s2 * 0.95, D.soft, 7.5, 0.5);
  D['blush-dark'] = D.blush;
  D.deep = D.raised;
  D['hero-from'] = hsl(hh, Math.min(hs, 0.55), 0.2);
  D['hero-to'] = hsl(hh, Math.min(hs, 0.4), 0.14);
  D['tab-active'] = lightest(h, s, D.soft, 5.5, 0.5);
  return { L, D };
}

// Every pair the app draws text with, and the contrast it needs
function check(id, theme, p) {
  const need = [
    ['charcoal', 'soft', 4.5], ['charcoal', 'ivory', 4.5], ['muted', 'soft', 4.5], ['muted', 'ivory', 4.5], ['muted', 'panel', 4.5],
    ['faint', 'soft', 4.5], ['faint', 'ivory', 4.5], ['rust-dark', 'soft', 4.5], ['rust-dark', 'ivory', 4.5], ['rust-dark', 'panel', 4.5],
    ['blush-dark', 'soft', 4.5], ['charcoal', 'raised', 4.5],
  ];
  const onWhite = [['btn', 4.5], ['rust-strong', 4.5], ['hero-from', 4.5], ['hero-to', 4.5], ['deep', 4.5]];
  const fails = [];
  for (const [fg, bg, r] of need) if (contrast(p[fg], p[bg]) < r) fails.push(`${fg} on ${bg}: ${contrast(p[fg], p[bg]).toFixed(2)}`);
  for (const [bg, r] of onWhite) if (contrast(WHITE, p[bg]) < r) fails.push(`white on ${bg}: ${contrast(WHITE, p[bg]).toFixed(2)}`);
  if (theme === 'light' && contrast(p.rust, p.soft) < 4.5) fails.push('rust on soft');
  if (fails.length) throw new Error(`${id} ${theme}: ${fails.join('; ')}`);
}

// ---- write everything -----------------------------------------------------------------------------------------
let out = `/* Generated by scripts/make-accents.mjs: do not edit by hand. The app colours people can pick in Settings.
   Daylo (the logo's blues) is the default; index.css keeps a fallback. Every text pairing here is checked for at least 4.5:1 contrast. */\n`;
const summary = [], swatches = [];
for (const a of ACCENTS) {
  const { L, D } = palette(a);
  check(a.id, 'light', L); check(a.id, 'dark', D);
  const block = (p) => Object.entries(p).map(([k, v]) => `  --${k}: ${css(v)};`).join('\n');
  out += `\n:root[data-accent="${a.id}"], :root[data-accent="${a.id}"][data-theme="light"] {\n${block(L)}\n}\n`;
  out += `:root[data-accent="${a.id}"][data-theme="dark"] {\n${block(D)}\n}\n`;
  summary.push({ id: a.id, name: a.name, light: hex(L.rust), dark: hex(D.rust), bgLight: hex(L.ivory), bgDark: hex(D.ivory) });
  swatches.push({ id: a.id, name: a.name, light: hex(L.rust), dark: hex(D.rust),
    sw: { light: [hex(L.ivory), hex(L.rust), hex(L.blush), hex(L['hero-from'])], dark: [hex(D.ivory), hex(D.rust), hex(D.blush), hex(D['hero-from'])] } });

  const manifest = {
    id: '/', name: 'Daylo', short_name: 'Daylo',
    description: 'Set goals for the week, month and year, plan your days, and keep your streak with an accountability partner.',
    start_url: '/', scope: '/', display: 'standalone', orientation: 'any',
    background_color: hex(L.ivory), theme_color: hex(L.rust), lang: 'en', categories: ['productivity', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  writeFileSync(join(root, 'public', `manifest-${a.id}.webmanifest`), `${JSON.stringify(manifest, null, 2)}\n`);
}
writeFileSync(join(root, 'src', 'accents.css'), out);
writeFileSync(join(root, 'src', 'lib', 'palettes.js'), `// Generated by scripts/make-accents.mjs: do not edit by hand. The palettes in Settings → Appearance, with the\n// colours shown on each card: page, main colour, second colour, banner.\nexport const PALETTES = ${JSON.stringify(swatches, null, 2)};\nexport const RENAMED = ${JSON.stringify(RENAMED)};\n`);

console.table(summary);
