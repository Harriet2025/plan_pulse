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
