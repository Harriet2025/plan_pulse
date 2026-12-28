import { createBrowserClient } from '@supabase/ssr';

// The one connection to Supabase. The key is the browser-safe one: what it can reach is decided by the access rules in
// supabase/schema.sql. The service role key must never appear here, or in any NEXT_PUBLIC_ variable.
// Read before the client tidies the address bar: did this page open from a sign-in link (?code=… or #…type=recovery)?
const openedFromLink = typeof window !== 'undefined' && (/[?&]code=/.test(window.location.search) || /type=recovery/.test(window.location.hash));

export const supabase = createBrowserClient(
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL,
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

// Supabase's own password-reset link signs the person in and then says PASSWORD_RECOVERY. That session is only for
// choosing a new password, so the app shows that form instead of the dashboard (see App.jsx).
let recovery = false;
supabase.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') recovery = true; });

/** True when this page was opened from a password-reset link that Supabase has just signed in. */
export async function openedFromRecoveryLink() {
  if (recovery || !openedFromLink) return recovery;
  await new Promise((r) => setTimeout(r, 300));   // the event is sent just after sign-in finishes
  return recovery;
}
