// The Pages tree, worked out from the flat list the API returns (supabase/pages.sql). Pure functions, so they are
// unit-tested (pages.test.js) and shared by the sidebar, the breadcrumbs and the trash.

const byPosition = (a, b) => a.position - b.position || a.id - b.id;

/** Live pages grouped by parent: Map(parentId | null → [page, …] in order). */
export function childrenMap(list) {
  const kids = new Map();
  for (const p of list) {
    if (p.deleted_at) continue;
    const k = p.parent_id ?? null;
    if (!kids.has(k)) kids.set(k, []);
    kids.get(k).push(p);
  }
  for (const arr of kids.values()) arr.sort(byPosition);
  return kids;
}

/** The pages above one, from the top: [grandparent, parent]. Stops on a loop or a missing page. */
export function ancestors(list, id) {
  const byId = new Map(list.map((p) => [p.id, p]));
  const out = [];
  const seen = new Set([id]);
  let cur = byId.get(id);
  while (cur?.parent_id != null && !seen.has(cur.parent_id)) {
    seen.add(cur.parent_id);
    cur = byId.get(cur.parent_id);
    if (!cur) break;
    out.unshift(cur);
  }
  return out;
}

/** A position after the last live child of `parentId` (null = top level). */
export function nextPosition(list, parentId) {
  let max = 0;
  for (const p of list) if (!p.deleted_at && (p.parent_id ?? null) === (parentId ?? null) && p.position > max) max = p.position;
  return max + 1;
}

/** The trash: one entry per delete (the page that was deleted), newest first, each with how many pages went with it. */
export function trashEntries(list) {
  return list
    .filter((p) => p.deleted_at && p.deleted_with === p.id)
    .map((p) => ({ ...p, inside: list.filter((x) => x.deleted_with === p.id && x.id !== p.id).length }))
    .sort((a, b) => String(b.deleted_at).localeCompare(String(a.deleted_at)));
}

/** The title to show: a page with no title yet is "Untitled". */
export const pageTitle = (p) => (p?.title?.trim() ? p.title : 'Untitled');

/** Starred live pages, in the order they were starred. */
export function favourites(list) {
  return list.filter((p) => !p.deleted_at && p.is_favourite)
    .sort((a, b) => (a.favourite_pos ?? 0) - (b.favourite_pos ?? 0) || a.id - b.id);
}

/** The live pages edited most recently, newest first. */
export function recentPages(list, n = 4, skip = new Set()) {
  return list.filter((p) => !p.deleted_at && !skip.has(p.id))
    .sort((a, b) => String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')) || b.id - a.id)
    .slice(0, n);
}

/** True if `id` is `of` or one of the pages inside it (a page can't be moved into itself). */
export function isInside(list, id, of) {
  if (id === of) return true;
  return ancestors(list, id).some((p) => p.id === of);
}

/**
 * Where a page lands when dropped on another: 'before' or 'after' it (same parent), or 'inside' it (last child).
 * Returns { parent_id, position }, or null when the move is not allowed or changes nothing.
 */
export function dropPlace(list, dragId, targetId, where) {
  const target = list.find((p) => p.id === targetId && !p.deleted_at);
  const drag = list.find((p) => p.id === dragId && !p.deleted_at);
  if (!target || !drag || dragId === targetId) return null;
  const parent = where === 'inside' ? target.id : (target.parent_id ?? null);
  if (parent != null && isInside(list, parent, dragId)) return null;   // into itself or a page inside it
  if (where === 'inside') {
    if ((drag.parent_id ?? null) === target.id) return null;
    return { parent_id: target.id, position: nextPosition(list.filter((p) => p.id !== dragId), target.id) };
  }
  const sibs = childrenMap(list.filter((p) => p.id !== dragId)).get(parent) ?? [];
  const i = sibs.findIndex((p) => p.id === targetId);
  const prev = where === 'before' ? sibs[i - 1] : target;
  const next = where === 'before' ? target : sibs[i + 1];
  const position = prev && next ? (prev.position + next.position) / 2 : prev ? prev.position + 1 : next.position - 1;
  if ((drag.parent_id ?? null) === parent) {
    const old = (childrenMap(list).get(parent) ?? []).findIndex((p) => p.id === dragId);
    const all = childrenMap(list).get(parent) ?? [];
    if ((where === 'before' && all[old + 1]?.id === targetId) || (where === 'after' && all[old - 1]?.id === targetId)) return null;   // same place
  }
  return { parent_id: parent, position };
}
