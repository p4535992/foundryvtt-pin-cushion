/**
 * Resolve readable journal pages and artwork for pin icons, previews and thumbnails.
 * @module
 */

/** Small runtime utilities retained for the public module API. */
import CONSTANTS from "../constants.js";
import { isQuestPage, previewBody } from "../journals/page-preview.js";

/**
 * Check that a value is a finite JavaScript number.
 * @param {unknown} value - Value supplied by the caller.
 * @returns {boolean} Whether the input is a finite number.
 */
export const isRealNumber = value => typeof value === "number" && Number.isFinite(value);
/**
 * Resolve a promise after the specified delay.
 * @param {number} ms - Delay in milliseconds.
 * @returns {Promise<void>} Resolves when the delay elapses.
 */
export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
/**
 * Check whether the preview placement starts on the north or south edge.
 * @param {string} placement - Compass placement code used for a preview.
 */
export const isPlacementVertical = placement => /^[ns]/.test(placement ?? "");
/**
 * Remove query parameters and fragments before testing a media extension.
 * @param {string | undefined} path - Media path with an optional query string or fragment.
 * @returns {string | undefined} Path without the query or fragment.
 */
export const stripQueryStringAndHashFromPath = path => path?.split(/[?#]/, 1)[0];
/** Check whether Alt is the only pressed modifier. */
export const isAlt = () => game.keyboard?.downKeys.size === 1 && [...game.keyboard.downKeys].some(key => key === "Alt" || key === "AltLeft");

/**
 * Choose the requested page first, then readable pages in journal order if fallback is permitted.
 * @param {string} id - World journal entry ID.
 * @param {string | null} pageId - Preferred page ID within the journal.
 * @param {boolean} noDefault - Restrict the lookup to the requested page. False allows fallback in journal order.
 * @param {boolean} [image] - Select a readable media page instead of a text page.
 * @param {object} [user] - Viewer of the live or draft preview.
 */
export function retrieveJournalPreviewPage(id, pageId, noDefault, image = false, user = game.user) {
    const journal = game.journal.get(id);
    const linkedQuest = isQuestPage(journal?.pages.get(pageId));
    return findPreviewPage(journal, pageId, noDefault || linkedQuest, image ? page => hasReadableSource(page, user) :
        page => page.testUserPermission(user, "OBSERVER") && previewBody(page, user));
}

/**
 * Check whether this user can read a journal page's media.
 * @param {object} page - Foundry JournalEntryPage document supplying the content.
 * @param {object} [user] - Viewer whose media access is checked.
 */
function hasReadableSource(page, user = game.user) {
    if (isQuestPage(page) && !user.isGM) return false;
    return page.src && page.testUserPermission(user, page.type === "image" ? "LIMITED" : "OBSERVER");
}

/**
 * Find a page matching the requested content and access rules.
 * @param {object} journal - World or compendium JournalEntry containing the pages.
 * @param {string | null} pageId - Preferred page ID within the journal.
 * @param {boolean} noDefault - Restrict the lookup to the requested page. False allows fallback in journal order.
 * @param {(page:object) => boolean} matches - Predicate used to select a readable page.
 */
function findPreviewPage(journal, pageId, noDefault, matches) {
    if (!journal) return undefined;
    const ordered = journal.pages.contents.toSorted((a, b) => a.sort - b.sort);
    const selected = journal.pages.get(pageId);
    const candidates = noDefault ? [selected] : [selected, ...ordered.filter(page => page !== selected)];
    return candidates.find(page => page && matches(page));
}

/**
 * Find the first readable source image starting from the linked journal page.
 * @param {string} id - World journal entry ID.
 * @param {string | null} pageId - Preferred page ID within the journal.
 * @param {boolean} noDefault - Restrict the lookup to the requested page. False allows fallback in journal order.
 * @param {object} [user] - Viewer of the live or draft preview.
 * @returns {string | undefined} First readable image path, with any query and fragment removed.
 */
export function retrieveFirstImageFromJournalId(id, pageId, noDefault, user = game.user) {
    return stripQueryStringAndHashFromPath(retrieveJournalPreviewPage(id, pageId, noDefault, true, user)?.src);
}

/**
 * Pick artwork from the actual world or pack document, skipping non-image media.
 * @param {object} journal - World or compendium JournalEntry containing the pages.
 */
export function retrieveJournalThumbnail(journal) {
    const page = findPreviewPage(journal, undefined, false, page => {
        if (!hasReadableSource(page)) return false;
        const path = stripQueryStringAndHashFromPath(page.src);
        return page.type === "image" || page.type === "pdf" || /\.pdf$/i.test(path)
            || foundry.helpers.media.ImageHelper.hasImageExtension(path);
    });
    const path = stripQueryStringAndHashFromPath(page?.src);
    return page?.type === "pdf" || /\.pdf$/i.test(path) ? CONSTANTS.PATH_PDF_THUMBNAIL : path;
}

/**
 * Read the first accessible text page, preferring the pin's linked page.
 * @param {string} id - World journal entry ID.
 * @param {string | null} pageId - Preferred page ID within the journal.
 * @param {boolean} noDefault - Restrict the lookup to the requested page. False allows fallback in journal order.
 * @returns {string | undefined} Accessible page HTML, when a matching page exists.
 */
export function retrieveFirstTextFromJournalId(id, pageId, noDefault) {
    return retrieveJournalPreviewPage(id, pageId, noDefault)?.text?.content;
}
