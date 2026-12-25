// Local drafts for Pages (docs/pages-phase-1.md, 6.1): what you typed, kept in this browser until the server confirms
// it, so a closed tab, a crash or a lost connection loses nothing.
//   * One key per user and page: auragoal.pageDraft.<user id>.<page id>. Only the signed-in user's keys are read;
//     another user's drafts on this device are deleted unread.
//   * A draft is { baseVersion, title, icon, blocks, mode, editedAt }. Over 500 KB is not stored.
//   * Nothing here talks to the server. If storage is unavailable, editing still works; only the safety net is missing.

const PREFIX = 'auragoal.pageDraft.';
export const MAX_DRAFT_BYTES = 500 * 1024;
export const DRAFT_DAYS = 30;

const store = (s) => {
  if (s) return s;
  try { return globalThis.localStorage ?? null; } catch { return null; }
};
export const draftKey = (uid, pageId) => `${PREFIX}${uid}.${pageId}`;
// Users who signed out in this tab: an editor closing after sign-out must not write their draft back
const closed = new Set();
const keys = (s) => { const out = []; try { for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k?.startsWith(PREFIX)) out.push(k); } } catch { /* ignore */ } return out; };
const parse = (raw) => {
  try {
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object' || !Array.isArray(d.blocks) || !Number.isInteger(d.baseVersion)) return null;
    return { baseVersion: d.baseVersion, title: String(d.title ?? ''), icon: d.icon ?? null, blocks: d.blocks, mode: d.mode === 'document' ? 'document' : 'blocks', editedAt: Number(d.editedAt) || 0 };
  } catch { return null; }
};

/** Keeps a draft. Returns 'ok', 'too-big' (not kept: "keep this tab open") or 'unavailable' (no storage here). */
export function saveDraft(uid, pageId, draft, s) {
  const st = store(s);
  if (!st || !uid || closed.has(uid)) return 'unavailable';
  const raw = JSON.stringify({ baseVersion: draft.baseVersion, title: draft.title ?? '', icon: draft.icon ?? null, blocks: draft.blocks ?? [], mode: draft.mode ?? 'blocks', editedAt: draft.editedAt ?? Date.now() });
  if (new Blob([raw]).size > MAX_DRAFT_BYTES) { clearDraft(uid, pageId, st); return 'too-big'; }
  try { st.setItem(draftKey(uid, pageId), raw); return 'ok'; } catch { return 'unavailable'; }   // full, or private mode
}

/** The signed-in user's draft for a page, or null. */
export function readDraft(uid, pageId, s) {
  const st = store(s);
  if (!st || !uid) return null;
  try { const raw = st.getItem(draftKey(uid, pageId)); return raw ? parse(raw) : null; } catch { return null; }
}

export function clearDraft(uid, pageId, s) {
  const st = store(s);
  try { st?.removeItem(draftKey(uid, pageId)); } catch { /* ignore */ }
}

/** Every draft of this user: [{ pageId, draft }]. */
export function listDrafts(uid, s) {
  const st = store(s);
  if (!st || !uid) return [];
  const mine = `${PREFIX}${uid}.`;
  return keys(st).filter((k) => k.startsWith(mine)).map((k) => {
    const pageId = Number(k.slice(mine.length));
    const draft = Number.isInteger(pageId) ? parse(st.getItem(k)) : null;
    return draft ? { pageId, draft } : null;
  }).filter(Boolean);
}

/**
 * On sign-in or start: deletes other users' drafts (unread), this user's drafts older than 30 days and any that
 * can't be read. Returns how many were removed.
 */
export function tidyDrafts(uid, now = Date.now(), s) {
  if (uid) closed.delete(uid);
  const st = store(s);
  if (!st) return 0;
  const mine = uid ? `${PREFIX}${uid}.` : null;
  let n = 0;
  for (const k of keys(st)) {
    let drop = !mine || !k.startsWith(mine);
    if (!drop) { const d = parse(st.getItem(k)); drop = !d || now - d.editedAt > DRAFT_DAYS * 864e5; }
    if (drop) { try { st.removeItem(k); n += 1; } catch { /* ignore */ } }
  }
  return n;
}

/** On sign-out: removes every draft of this user. */
export function clearUserDrafts(uid, s) {
  if (uid) closed.add(uid);
  const st = store(s);
  if (!st || !uid) return;
  for (const k of keys(st)) if (k.startsWith(`${PREFIX}${uid}.`)) { try { st.removeItem(k); } catch { /* ignore */ } }
}

// Open page editors register here so sign-out can ask them to save what they have first.
const flushers = new Set();
export function registerFlush(fn) { flushers.add(fn); return () => flushers.delete(fn); }
export async function flushOpenEditors() { await Promise.allSettled([...flushers].map((f) => f())); }
