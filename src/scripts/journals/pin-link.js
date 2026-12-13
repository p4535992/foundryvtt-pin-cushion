import { MODULE_ID } from "../constants.js";
import { pageOutline } from "./page-preview.js";

/** Resolve a world journal link for the current user, using the same rules as dropping it onto a pin. */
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
