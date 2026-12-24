/**
 * Prepare preview render data from a note and its accessible journal content.
 * @module
 */

import { pinStyle } from "../appearance.js";
import CONSTANTS from "../constants.js";
import { AdvancedPins } from "../advanced-pins.js";
import { retrieveFirstImageFromJournalId, retrieveJournalPreviewPage } from "../lib/lib.js";
import { pageArtwork, sectionPreview } from "../journals/page-preview.js";

/**
 * Read a note or scene override for a preview dimension.
 * @param {object} doc - Foundry document being inspected.
 * @param {string} key - Name of the field or setting being read.
 */
function previewSizeOverride(doc, key) {
    for (const flags of [doc.flags, doc.parent?.flags]) {
        const pixels = Number(flags?.[CONSTANTS.MODULE_ID]?.[key]);
        if (Number.isFinite(pixels) && pixels >= 1) return pixels;
    }
}

/** Prepare accessible journal content and styles for the map preview HUD. */
export class PinCushionPixiHelpers {
    /**
     * Resolve the same journal, image, overlay and appearance for the HUD and the inert note draft.
     * @param {object} note - Map note or isolated draft.
     * @param {object} [user] - Viewer selected by the GM.
     */
    static previewSource(note, user = game.user) {
        const doc = note.document;
        const flags = doc.flags[CONSTANTS.MODULE_ID] ?? {};
        const entry = doc.entry;
        const page = doc.page;
        const access = page ?? entry;
        const canRead = !access || access.testUserPermission(user, "OBSERVER");
        const canSeeImage = !access || access.testUserPermission(user, "LIMITED");
        let title = doc.label;
        if (entry) {
            if (!entry.testUserPermission(user, "OBSERVER")) {
                title = doc.text || game.i18n.localize("NOTE.Unknown");
            } else if (!flags.tooltipPreferNoteLabel || (!doc.text && !canRead)) {
                title = entry.name;
            }
        }
        const overlay = AdvancedPins.overlay(note);
        let html = "", src, relativeTo = access, secrets = user.isGM, snippet;
        if (overlay) {
            const privatePage = flags.overlayGMOnly && user.isGM ? AdvancedPins.privateOverlayPage(note) : null;
            if (flags.overlayGMOnly && !privatePage) return;
            html = (privatePage ? privatePage.text?.content : flags.overlayHtml) || "";
            src = privatePage ? (privatePage.type === "image" ? privatePage.src : null) : flags.overlayImage;
            relativeTo = privatePage ?? access;
        } else if (flags.showImage && canSeeImage) {
            src = flags.previewArtwork
                ? pageArtwork(page, user).find(choice => choice.key === flags.previewArtwork)?.src
                : flags.showImageExplicitSource || retrieveFirstImageFromJournalId(doc.entryId, doc.pageId, false, user);
        } else if (canRead) {
            const linkedSection = flags.previewLinkedSection && doc.flags.anchor?.slug;
            const previewPage = flags.tooltipCustomDescription ? null : linkedSection ? page : retrieveJournalPreviewPage(doc.entryId, doc.pageId, false, false, user);
            html = flags.tooltipCustomDescription || (linkedSection ? sectionPreview(previewPage, linkedSection, user) : previewPage?.text?.content) || "";
            relativeTo = previewPage ?? access;
            secrets = relativeTo?.testUserPermission(user, "OWNER") ?? user.isGM;
            if (flags.previewAsTextSnippet) snippet = pinStyle(doc, "previewMaxLength");
        }
        const background = overlay && pinStyle(doc, "overlayBackground");
        const style = {
            showTitle: pinStyle(doc, "tooltipShowTitle"),
            showDescription: pinStyle(doc, "tooltipShowDescription"),
            theme: pinStyle(doc, "tooltipColor") || "default",
            background: /^#[0-9a-f]{6}$/i.test(background) ? background : null,
            fontSize: previewSizeOverride(doc, "previewFontSize")
                ?? (game.settings.get(CONSTANTS.MODULE_ID, "fontSize") || (canvas.grid?.size ?? 100) / 5),
            maxWidth: overlay && (flags.overlayMaxWidth != null || doc.parent?.flags?.[CONSTANTS.MODULE_ID]?.overlayMaxWidth != null)
                ? pinStyle(doc, "overlayMaxWidth")
                : previewSizeOverride(doc, "previewMaxWidth") ?? (overlay
                    ? pinStyle(doc, "overlayMaxWidth") : game.settings.get(CONSTANTS.MODULE_ID, "maxWidth") || 400),
        };
        return { title, html, src, relativeTo, secrets, snippet, overlay, style };
    }

    /** Apply the preview palette, contrast and text dimensions on the canvas or in the sheet. */
    static stylePreview(element, data) {
        const font = String(data.fontSize);
        element.style.fontSize = /^\d+(\.\d+)?$/.test(font) ? `${font}px` : font;
        element.style.maxWidth = `${data.maxWidth}px`;
        element.dataset.pinCushionTheme = data.theme;
        element.style.setProperty("--pin-preview-background", data.background ?? "");
        element.style.removeProperty("--pin-preview-text");
        if (data.background) {
            const rgb = data.background.match(/[a-f\d]{2}/gi).map(value => parseInt(value, 16));
            element.style.setProperty("--pin-preview-text", rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 150 ? "#111" : "#fff");
        }
    }

    /**
     * Enrich only the actual HUD. The sheet never executes document links or dice expressions.
     * @param {object} note - Canvas Note placeable.
     */
    static async _manageContentHtmlFromNote(note) {
        const source = this.previewSource(note);
        if (!source) return { document: {}, contentTooltip: "", interactive: false };
        const { title, html, src, secrets, relativeTo, snippet, overlay, style } = source;
        const doc = note.document;
        const flags = doc.flags[CONSTANTS.MODULE_ID] ?? {};
        const followMouse = !overlay && Boolean(flags.tooltipFollowMouse);
        let content = html ? await foundry.applications.ux.TextEditor.implementation.enrichHTML(html, { secrets, relativeTo }) : "";
        if (src) {
            const image = document.createElement("img");
            image.src = src;
            image.alt = title;
            content += image.outerHTML;
        }
        if (snippet != null) {
            const element = document.createElement("div");
            element.innerHTML = content;
            const plain = element.textContent;
            element.textContent = plain.length > snippet ? `${plain.slice(0, snippet)} ...` : plain;
            content = element.innerHTML;
        }
        const anchor = game.settings.get(CONSTANTS.MODULE_ID, "personalPreviewAnchor");
        const heading = document.createElement("h3");
        heading.textContent = title;
        return {
            ...style,
            document: doc.toObject(),
            title,
            titleTooltip: title,
            content,
            contentTooltip: `${style.showTitle ? heading.outerHTML : ""}${style.showDescription ? content : ""}`,
            overlay,
            interactive: !flags.tooltipForceRemove && !followMouse,
            placement: pinStyle(doc, overlay ? "overlayPosition" : "tooltipPlacement") || "se",
            smartPlacement: overlay || pinStyle(doc, "tooltipSmartPlacement"),
            followMouse,
            useMouse: !overlay && (anchor === "mouse" || (anchor === "inherit" && game.settings.get(CONSTANTS.MODULE_ID, "tooltipUseMousePositionForCoordinates"))),
        };
    }
}
