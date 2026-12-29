// Dashboard covers (supabase/dashboards.sql): saved as 'preset:<id>' or 'photo:<path>' (a photo in the covers bucket).
// Presets are drawn in code, so nothing is downloaded. Titles sit on a dark veil at the bottom, so white text stays
// readable on any cover.

const svg = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const waves = svg('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="160" viewBox="0 0 600 160" preserveAspectRatio="none"><path d="M0 110 C150 60 300 160 600 90 L600 160 L0 160Z" fill="#fff" fill-opacity=".14"/><path d="M0 130 C200 90 380 170 600 120 L600 160 L0 160Z" fill="#fff" fill-opacity=".12"/></svg>');
const peaks = svg('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="160" viewBox="0 0 600 160" preserveAspectRatio="none"><path d="M0 160 L120 70 L210 120 L330 40 L450 115 L520 80 L600 120 L600 160Z" fill="#fff" fill-opacity=".16"/><path d="M0 160 L90 115 L200 140 L310 95 L420 140 L540 105 L600 135 L600 160Z" fill="#fff" fill-opacity=".14"/></svg>');
const dots = svg('<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><circle cx="2" cy="2" r="1.6" fill="#fff" fill-opacity=".22"/></svg>');
const rings = svg('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="160" viewBox="0 0 600 160" preserveAspectRatio="xMaxYMid slice"><g fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="18"><circle cx="520" cy="40" r="70"/><circle cx="520" cy="40" r="120"/></g></svg>');

/** id, name, and the style; `color` is the area's colour (or the app's main colour for the main Dashboard). */
export const COVER_PRESETS = [
  { id: 'area', name: 'Its colour', style: (c) => ({ backgroundImage: `${waves}, linear-gradient(120deg, ${c}, color-mix(in srgb, ${c} 55%, #0b1220))`, backgroundSize: '100% 100%, auto' }) },
  { id: 'daylo', name: 'Daylo', style: () => ({ backgroundImage: `${rings}, linear-gradient(120deg, rgb(var(--hero-from)), rgb(var(--hero-to)))`, backgroundSize: 'cover, auto' }) },
  { id: 'ocean', name: 'Ocean', style: () => ({ backgroundImage: `${waves}, linear-gradient(120deg, #0E7490, #1E3A8A)`, backgroundSize: '100% 100%, auto' }) },
  { id: 'forest', name: 'Forest', style: () => ({ backgroundImage: `${peaks}, linear-gradient(120deg, #166534, #134E4A)`, backgroundSize: '100% 100%, auto' }) },
  { id: 'sunset', name: 'Sunset', style: () => ({ backgroundImage: `${peaks}, linear-gradient(120deg, #EA580C, #BE185D 60%, #6D28D9)`, backgroundSize: '100% 100%, auto' }) },
  { id: 'berry', name: 'Berry', style: () => ({ backgroundImage: `${rings}, linear-gradient(120deg, #9D174D, #581C87)`, backgroundSize: 'cover, auto' }) },
  { id: 'gold', name: 'Gold', style: () => ({ backgroundImage: `${waves}, linear-gradient(120deg, #B45309, #78350F)`, backgroundSize: '100% 100%, auto' }) },
  { id: 'night', name: 'Night', style: () => ({ backgroundImage: `${dots}, linear-gradient(120deg, #1E293B, #0F172A)`, backgroundSize: '22px 22px, auto' }) },
  { id: 'sky', name: 'Sky', style: () => ({ backgroundImage: `${rings}, linear-gradient(120deg, #2563EB, #0EA5E9)`, backgroundSize: 'cover, auto' }) },
  { id: 'rose', name: 'Rose', style: () => ({ backgroundImage: `${dots}, linear-gradient(120deg, #DB2777, #F43F5E)`, backgroundSize: '22px 22px, auto' }) },
];

/** The style for a cover. A photo needs its link (`url`); `y` is where it sits (0 top … 100 bottom). */
export function coverStyle(cover, { url = null, color = 'rgb(var(--rust))', y = 50, fallback = 'area' } = {}) {
  if (cover?.startsWith('photo:') && url) return { backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: `center ${y}%` };
  const id = cover?.startsWith('preset:') ? cover.slice(7) : fallback;
  return (COVER_PRESETS.find((p) => p.id === id) ?? COVER_PRESETS[0]).style(color);
}
