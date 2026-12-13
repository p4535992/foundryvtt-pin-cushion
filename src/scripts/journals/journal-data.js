/**
 * Plan journal ordering, ownership and UUID rewrites for split and join operations.
 * @module
 */

/** Pin Cushion journal ordering and UUID transformations. */
export const DENSITY = 100000;

/**
 * Insert into available sort gaps; move following pages only when the gap is exhausted.
 * @param {{id:string, sort:number}[]} pages - Existing journal pages in native integer sort order.
 * @param {string} afterId - ID of the page after which to insert the new pages.
 * @param {number} count - Number of new page positions to allocate.
 */
export function planSort(pages, afterId, count) {
  const ordered = pages.toSorted((a, b) => a.sort - b.sort);
  const index = ordered.findIndex((page) => page.id === afterId);
  if (index < 0 || !Number.isInteger(count) || count < 0) throw new Error("Invalid journal insertion point");
  if (!count) return { sorts: [], updates: [] };
  const previous = ordered[index].sort;
  const next = ordered[index + 1]?.sort;
  const space = next === undefined ? DENSITY : Math.floor((next - previous) / (count + 1));
  const step = space > 0 ? space : DENSITY;
  const sorts = Array.from({ length: count }, (_, position) => previous + step * (position + 1));
  const updates =
    space > 0
      ? []
      : ordered.slice(index + 1).map((page, offset) => ({
          _id: page.id,
          sort: previous + step * (count + offset + 1),
        }));
  return { sorts, updates };
}

/**
 * Nest a page title one level deeper within the supported heading range.
 * @param {number} [level] - Heading level from 1 through 6.
 * @returns {number} Nested heading level clamped to 1 through 6.
 */
export function childLevel(level = 1) {
  return Math.max(1, Math.min(6, Number(level) + 1));
}

/**
 * Transform both stored @UUID markup and enriched HTML links without changing their labels.
 * @param {string} text - Text to parse or normalize.
 * @param {(target:string) => string} transform - Callback mapping each parsed UUID target to its replacement.
 */
function mapTargets(text, transform) {
  return String(text ?? "")
    .replace(/@UUID\[([^\]]+)\]/g, (_token, target) => `@UUID[${transform(target)}]`)
    .replace(/<a\b[^>]*>/gi, (tag) => {
      const template = document.createElement("template");
      template.innerHTML = `${tag}</a>`;
      const link = template.content.firstElementChild;
      if (!link?.dataset.uuid) return tag;
      const hash = link.dataset.hash;
      const target = `${link.dataset.uuid}${hash ? `#${hash}` : ""}`;
      const changed = transform(target);
      if (target === changed) return tag;
      const separator = changed.indexOf("#");
      link.dataset.uuid = separator < 0 ? changed : changed.slice(0, separator);
      if (separator < 0) delete link.dataset.hash;
      else link.dataset.hash = changed.slice(separator + 1);
      return link.outerHTML.slice(0, -4);
    });
}

/**
 * Expand relative page UUIDs before moving HTML to another journal.
 * @param {string} html - Journal page content as HTML.
 * @param {string} journalUuid - Absolute UUID of the journal that owns the original relative links.
 * @returns {string} HTML with its relative page references expanded.
 */
export function absolutize(html, journalUuid) {
  return mapTargets(html, (target) => {
    if (!target.startsWith(".") || target.startsWith("..")) return target;
    const path = target.substring(1);
    return [journalUuid, path.startsWith("JournalEntryPage.") ? path : `JournalEntryPage.${path}`].join(".");
  });
}

/**
 * Retarget moved heading anchors in journal HTML and count the replacements.
 * @param {string} html - Journal page content as HTML.
 * @param {{from:string, fromId:string, here:string, origin:string, moves:Map<string, {journal:string, id:string, uuid:string, slug:string}>}} state - Original page UUID and ID, current and source journal IDs, and new destinations indexed by old heading slug.
 */
export function rewriteLinks(html, { from, fromId, here, origin, moves }) {
  let count = 0;
  const rewritten = mapTargets(html, (target) => {
    const hash = target.indexOf("#");
    if (hash < 0) return target;
    const document = target.substring(0, hash);
    const local = document === `.${fromId}` || document === `.JournalEntryPage.${fromId}`;
    if (document !== from && !(local && here === origin)) return target;
    const replacement = moves.get(target.substring(hash + 1));
    if (!replacement) return target;
    count++;
    const base = local && replacement.journal === here ? `.${replacement.id}` : replacement.uuid;
    return replacement.slug ? `${base}#${replacement.slug}` : base;
  });
  return { html: rewritten, count };
}

/**
 * Keep the highest explicit ownership level for each user across source documents.
 * @param {Record<string, number>[]} permissions - Ownership maps from the source journals or pages.
 */
export function mergeOwnership(permissions) {
  const users = new Set(permissions.flatMap((permission) => Object.keys(permission ?? {})));
  return Object.fromEntries(
    [...users].map((user) => [user, Math.max(...permissions.map((permission) => permission?.[user] ?? -1))]),
  );
}
