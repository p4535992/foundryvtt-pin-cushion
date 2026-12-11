/** Small runtime utilities retained for the public module API. */
export const isRealNumber = value => typeof value === "number" && Number.isFinite(value);
export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
export const isPlacementVertical = placement => /^[ns]/.test(placement ?? "");
export const stripQueryStringAndHashFromPath = path => path?.split(/[?#]/, 1)[0];
export const isAlt = () => game.keyboard?.downKeys.size === 1 && [...game.keyboard.downKeys].some(key => key === "Alt" || key === "AltLeft");

/** Choose the requested page first, then readable pages in journal order if fallback is permitted. */
export function retrieveJournalPreviewPage(id, pageId, noDefault, image = false) {
    const journal = game.journal.get(id);
    if (!journal) return undefined;
    const ordered = journal.pages.contents.toSorted((a, b) => a.sort - b.sort);
    const selected = journal.pages.get(pageId);
    const candidates = noDefault ? [selected] : [selected, ...ordered.filter(page => page !== selected)];
    for (const page of candidates) {
        if (!page || !page.testUserPermission(game.user, image && page.type === "image" ? "LIMITED" : "OBSERVER")) continue;
        const content = image ? page.src : page.text?.content;
        if (content) return page;
    }
    return undefined;
}

export function retrieveFirstImageFromJournalId(id, pageId, noDefault) {
    return stripQueryStringAndHashFromPath(retrieveJournalPreviewPage(id, pageId, noDefault, true)?.src);
}

export function retrieveFirstTextFromJournalId(id, pageId, noDefault) {
    return retrieveJournalPreviewPage(id, pageId, noDefault)?.text?.content;
}
