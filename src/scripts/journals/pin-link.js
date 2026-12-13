/**
 * Translate a world journal, page or heading selection into a note update.
 * @module
 */

import { MODULE_ID } from "../constants.js";
import { pageOutline } from "./page-preview.js";

/**
 * Let a named atlas preset inherit its first journal link unless its label was edited.
 * @param {object} note - The saved note before Foundry applies the update.
 * @param {object} changes - Pending native NoteDocument changes.
 */
export function updatePresetLabel(note, changes) {
  const preset = note.getFlag(MODULE_ID, "presetLabel");
  if (!preset) return;
  const renamed = "text" in changes && changes.text !== preset;
  const linked = !note.entryId && Boolean(changes.entryId);
  if (!renamed && !linked) return;
  if (linked && !renamed && note.text === preset) changes.text = "";
  foundry.utils.setProperty(changes, `flags.${MODULE_ID}.presetLabel`, new foundry.data.operators.ForcedDeletion());
}

/**
 * Resolve a world journal link for the current user, using the same rules as dropping it onto a pin.
 * @param {object | null} note - Existing NoteDocument whose old heading and artwork may need clearing.
 * @param {{entryId?:string | null, pageId?:string | null, anchor?:string} | null} link - Selected entry ID, page ID and optional heading slug. Null clears the link.
 * @returns {object} Validated native note changes and the resolved heading when present.
 */
export function journalLinkChanges(note, link) {
  const { entryId = null, pageId = null, anchor = "" } = link ?? {};
  const entry = entryId && game.journal.get(entryId);
  const page = pageId && entry?.pages?.get(pageId);
  if ((entryId && !entry?.visible) || (pageId && !page?.visible))
    throw new Error(game.i18n.localize("pin-cushion.LinkPicker.Unavailable"));
  let heading;
  if (anchor) {
    if (game.settings.get(MODULE_ID, "enableJournalAnchorLink") && page?.testUserPermission(game.user, "OBSERVER"))
      heading = pageOutline(page)?.headings.find((node) => node.slug === anchor);
    if (!heading || (!page.isOwner && heading.element.closest(".secret:not(.revealed)")))
      throw new Error(game.i18n.localize("pin-cushion.LinkPicker.Unavailable"));
  }
  const changes = { entryId, pageId };
  if (anchor || note?.flags.anchor?.slug) changes["flags.anchor.slug"] = anchor;
  if (note && (note.entryId !== entryId || note.pageId !== pageId) && note.getFlag(MODULE_ID, "previewArtwork"))
    changes[`flags.${MODULE_ID}.previewArtwork`] = "";
  return { changes, heading };
}
