/**
 * Resolve live journal references for the current viewer.
 * @module
 */
import { MODULE_ID as id } from "../constants.js";
import { pinStyle, sceneStyle } from "../appearance.js";
import { isQuestPage, sectionPreview } from "./page-preview.js";

/** Localize a card action or preference. */
export const cardLabel = (key) => game.i18n.localize(id + ".Cards." + key);

/** Resolve the card availability setting for a note or scene.
 * @param {object} [note] - Optional note document overriding the scene default. */
export function cardsEnabled(note) {
  return note ? pinStyle(note, "referenceCards") : sceneStyle(globalThis.canvas?.scene, "referenceCards");
}

/** Recheck both ownership levels. Limited viewers can only see image pages.
 * @param {object} page - Foundry journal page.
 * @param {object} [user] - Viewer or intended recipient.
 */
export function canReadPage(page, user = game.user) {
  if (page?.documentName !== "JournalEntryPage" || !page.parent) return false;
  const level = page.type === "image" ? "LIMITED" : "OBSERVER";
  return page.parent.testUserPermission(user, level) && page.testUserPermission(user, level);
}

/** Find a readable page without substituting a sibling for a denied target.
 * @param {object} document - A journal or a page.
 */
export function readablePage(document) {
  if (document?.documentName === "JournalEntry") {
    return document.pages.contents.toSorted((a, b) => a.sort - b.sort).find((p) => canReadPage(p));
  }
  if (canReadPage(document)) return document;
}

/** A map note can point at a page, a section, or an independent custom preview.
 * @param {object} note - Canvas note placeable.
 * @param {boolean} [preview] - Pin the actual preview when it has custom content.
 */
export function noteReference(note, preview = false) {
  const doc = note?.document;
  if (!doc?.id || !note.isVisible || !cardsEnabled(doc)) return;
  const flags = doc.flags[id] ?? {};
  const page = readablePage(doc.pageId ? doc.page : doc.entry);
  const custom =
    preview &&
    (flags.overlayEnabled || flags.tooltipCustomDescription || flags.showImage || flags.previewAsTextSnippet);
  if (!page && !custom) return;
  const section =
    page && !isQuestPage(page) && pinStyle(doc, "referenceSection") && game.settings.get(id, "enableJournalAnchorLink");
  return {
    uuid: page?.uuid ?? "",
    noteId: doc.id,
    anchor: section ? doc.flags.anchor?.slug || "" : "",
    preview: Boolean(custom),
  };
}

/** Resolve the page and section on demand, including after a permission change.
 * @param {object} ref - Reference identifiers from a local card.
 */
export async function resolveReference(ref) {
  const note = ref.noteId ? canvas.scene?.notes.get(ref.noteId)?.object : undefined;
  if (ref.noteId) {
    const current = noteReference(note, ref.preview);
    if (!current || current.uuid !== ref.uuid || current.anchor !== ref.anchor || current.preview !== ref.preview)
      return;
  } else if (!cardsEnabled()) return;
  const page = ref.uuid ? await foundry.utils.fromUuid(ref.uuid) : undefined;
  if (ref.uuid && !canReadPage(page)) return;
  if (!page && !note) return;
  const section = ref.anchor && !ref.preview ? sectionPreview(page, ref.anchor) : "";
  if (ref.anchor && !ref.preview && !section) return;
  return { page, note, section };
}

/** Fit stored positions and tiled windows into today's viewport.
 * @param {object} position - Requested rectangle in screen pixels.
 * @param {number} width - Viewport width.
 * @param {number} height - Viewport height.
 */
export function cardBounds(position, width, height) {
  const constrain = (n, min, max) => Math.min(max, Math.max(min, Math.round(Number(n) || 0)));
  const w = constrain(position.width, 290, width);
  const h = constrain(position.height, 220, height);
  return {
    width: w,
    height: h,
    left: constrain(position.left, 0, width - w),
    top: constrain(position.top, 0, height - h),
  };
}
