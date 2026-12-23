import { useEffect, useRef, useState } from 'react';

// "Continue with Google", drawn by Google Identity Services itself, so it is Google's official button (white, the "G"
// logo, dark text, the standard label) and stays current with their brand rules.
// The client ID comes from NEXT_PUBLIC_GOOGLE_CLIENT_ID (see .env.example). Without one, nothing is shown, so the
// email form works on its own until Google sign-in is set up.
export const GOOGLE_CLIENT_ID = import.meta.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

const SCRIPT = 'https://accounts.google.com/gsi/client';
let loading = null;
function loadGis() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT; s.async = true; s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => { loading = null; reject(new Error('Could not load Google sign-in.')); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

// A nonce ties Google's token to this one sign-in: Google gets its SHA-256, Supabase gets the raw value and checks they match
async function makeNonce() {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return { raw, hashed };
}

/** onCredential(idToken, rawNonce) is called after the person picks their Google account. */
export default function GoogleButton({ onCredential, onError, disabled = false }) {
  const box = useRef(null);
  const handler = useRef(onCredential);
  handler.current = onCredential;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return undefined;
    let alive = true;
    (async () => {
      try {
        const [{ raw, hashed }] = await Promise.all([makeNonce(), loadGis()]);
        if (!alive || !box.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: hashed,
          callback: (res) => { if (res?.credential) handler.current(res.credential, raw); },
          ux_mode: 'popup',
          context: 'signin',
        });
        const width = Math.min(400, Math.max(200, Math.floor(box.current.clientWidth)));
        window.google.accounts.id.renderButton(box.current, {
          type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'left', width,
        });
      } catch (e) {
        if (alive) { setFailed(true); onError?.(e.message); }
      }
    })();
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!GOOGLE_CLIENT_ID || failed) return null;
  // The height is reserved before Google's button arrives, so nothing below it jumps
  return <div ref={box} className={`flex h-11 w-full justify-center ${disabled ? 'pointer-events-none opacity-60' : ''}`} aria-busy={disabled} />;
}
