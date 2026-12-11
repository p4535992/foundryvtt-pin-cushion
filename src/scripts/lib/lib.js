/** Small runtime utilities retained for the public module API. */
import CONSTANTS from "../constants.js";

export const isRealNumber = value => typeof value === "number" && Number.isFinite(value);
export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
export const isPlacementVertical = placement => /^[ns]/.test(placement ?? "");
export const stripQueryStringAndHashFromPath = path => path?.split(/[?#]/, 1)[0];
export const isAlt = () => game.keyboard?.downKeys.size === 1 && [...game.keyboard.downKeys].some(key => key === "Alt" || key === "AltLeft");

/** Choose the requested page first, then readable pages in journal order if fallback is permitted. */
export function retrieveJournalPreviewPage(id, pageId, noDefault, image = false) {
    return findPreviewPage(game.journal.get(id), pageId, noDefault, image ? hasReadableSource :
        page => page.text?.content && page.testUserPermission(game.user, "OBSERVER"));
}

function hasReadableSource(page) {
    return page.src && page.testUserPermission(game.user, page.type === "image" ? "LIMITED" : "OBSERVER");
}

function findPreviewPage(journal, pageId, noDefault, matches) {
    if (!journal) return undefined;
    const ordered = journal.pages.contents.toSorted((a, b) => a.sort - b.sort);
    const selected = journal.pages.get(pageId);
    const candidates = noDefault ? [selected] : [selected, ...ordered.filter(page => page !== selected)];
    return candidates.find(page => page && matches(page));
}

export function retrieveFirstImageFromJournalId(id, pageId, noDefault) {
    return stripQueryStringAndHashFromPath(retrieveJournalPreviewPage(id, pageId, noDefault, true)?.src);
}

/** Pick artwork from the actual world or pack document, skipping non-image media. */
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

export function retrieveFirstTextFromJournalId(id, pageId, noDefault) {
    return retrieveJournalPreviewPage(id, pageId, noDefault)?.text?.content;
}
