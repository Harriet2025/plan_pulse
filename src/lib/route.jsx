// The public pages' addresses: / (the preview), /start (sign up and sign in), /terms, /privacy and /contact.
// A tiny path router on the History API, so no library is needed. The signed-in app keeps its own sections in state,
// as before. vercel.json sends each of these paths to index.html, and Vite's dev server does the same by itself.
import { useEffect, useState } from 'react';

export const PUBLIC_PATHS = ['/', '/start', '/terms', '/privacy', '/contact'];

const listeners = new Set();
const current = () => {
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  return PUBLIC_PATHS.includes(p) ? p : '/';
};

/** Goes to a path (with an optional ?query), keeping the back button working, and scrolls to the top. */
export function navigate(to, { replace = false } = {}) {
  if (to === window.location.pathname + window.location.search) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', to);
  window.scrollTo({ top: 0 });
  listeners.forEach((fn) => fn());
}

/** The current public path ('/', '/start', …). Re-renders on navigate() and on Back / Forward. */
export function usePath() {
  const [path, setPath] = useState(current);
  useEffect(() => {
    const fn = () => setPath(current());
    listeners.add(fn);
    window.addEventListener('popstate', fn);
    return () => { listeners.delete(fn); window.removeEventListener('popstate', fn); };
  }, []);
  return path;
}

/** A normal link (so open-in-new-tab and copy-link work) that moves within the app without reloading. */
export function Link({ to, onClick, children, ...rest }) {
  const go = (e) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rest.target) return;
    e.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={go} {...rest}>{children}</a>;
}
