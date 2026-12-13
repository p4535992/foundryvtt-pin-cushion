/**
 * Prepare preview render data from a note and its accessible journal content.
 * @module
 */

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
     * Resolve the pin's preview title, readable content, artwork and presentation settings.
     * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
     */
    static async _manageContentHtmlFromNote(note) {
        const doc = note.document;
        const flags = doc.flags[CONSTANTS.MODULE_ID] ?? {};
        const entry = doc.entry;
        const page = doc.page;
        const access = page ?? entry;
        const canRead = !access || access.testUserPermission(game.user, "OBSERVER");
        const canSeeImage = !access || access.testUserPermission(game.user, "LIMITED");
        let title = doc.label;
        if (entry) {
            if (!entry.testUserPermission(game.user, "OBSERVER")) {
                title = doc.text || game.i18n.localize("NOTE.Unknown");
            } else if (!flags.tooltipPreferNoteLabel || (!doc.text && !canRead)) {
                // Foundry can derive an empty pin label from a restricted page's name.
                title = entry.name;
            }
        }
        const overlay = AdvancedPins.overlay(note);
        const followMouse = !overlay && Boolean(flags.tooltipFollowMouse);
        let content = "";
        if (overlay) {
            const privatePage = flags.overlayGMOnly ? AdvancedPins.privateOverlayPage(note) : null;
            if (flags.overlayGMOnly && !privatePage) return { document: {}, contentTooltip: "", interactive: false };
            const html = privatePage ? privatePage.text?.content : flags.overlayHtml;
            const src = privatePage ? (privatePage.type === "image" ? privatePage.src : null) : flags.overlayImage;
            content = await foundry.applications.ux.TextEditor.implementation.enrichHTML(html || "", {
                secrets: game.user.isGM, relativeTo: privatePage ?? page ?? entry,
            });
            if (src) {
                const image = document.createElement("img");
                image.src = src;
                image.alt = title;
                content += image.outerHTML;
            }
        } else if (flags.showImage && canSeeImage) {
            const image = flags.previewArtwork
                ? pageArtwork(page).find(choice => choice.key === flags.previewArtwork)?.src
                : flags.showImageExplicitSource || retrieveFirstImageFromJournalId(doc.entryId, doc.pageId, false);
            if (image) {
                const element = document.createElement("img");
                element.src = image;
                element.alt = title;
                content = element.outerHTML;
            }
        } else if (canRead) {
            const linkedSection = flags.previewLinkedSection && doc.flags.anchor?.slug;
            const previewPage = flags.tooltipCustomDescription ? null : linkedSection ? page : retrieveJournalPreviewPage(doc.entryId, doc.pageId, false);
            content = flags.tooltipCustomDescription || (linkedSection ? sectionPreview(previewPage, linkedSection) : previewPage?.text?.content) || "";
            content = await foundry.applications.ux.TextEditor.implementation.enrichHTML(content, {
                secrets: (previewPage ?? access)?.isOwner ?? game.user.isGM,
                relativeTo: previewPage ?? page ?? entry,
            });
            if (flags.previewAsTextSnippet) {
                const element = document.createElement("div");
                element.innerHTML = content;
                const plain = element.textContent;
                const limit = game.settings.get(CONSTANTS.MODULE_ID, "previewMaxLength");
                element.textContent = plain.length > limit ? `${plain.slice(0, limit)} ...` : plain;
                content = element.innerHTML;
            }
        }
        const showTitle = flags.tooltipShowTitle ?? true;
        const showDescription = flags.tooltipShowDescription ?? true;
        const anchor = game.settings.get(CONSTANTS.MODULE_ID, "personalPreviewAnchor");
        const heading = document.createElement("h3");
        heading.textContent = title;
        return {
            document: doc.toObject(),
            title,
            titleTooltip: title,
            content,
            contentTooltip: `${showTitle ? heading.outerHTML : ""}${showDescription ? content : ""}`,
            showTitle,
            showDescription,
            overlay,
            interactive: !flags.tooltipForceRemove && !followMouse,
            placement: (overlay ? flags.overlayPosition : flags.tooltipPlacement) || "se",
            theme: flags.tooltipColor || "default",
            smartPlacement: overlay || Boolean(flags.tooltipSmartPlacement),
            followMouse,
            useMouse: !overlay && (anchor === "mouse" || (anchor === "inherit" && game.settings.get(CONSTANTS.MODULE_ID, "tooltipUseMousePositionForCoordinates"))),
            background: overlay && /^#[0-9a-f]{6}$/i.test(flags.overlayBackground ?? "") ? flags.overlayBackground : null,
            fontSize: previewSizeOverride(doc, "previewFontSize")
                ?? (game.settings.get(CONSTANTS.MODULE_ID, "fontSize") || (canvas.grid?.size ?? 100) / 5),
            maxWidth: previewSizeOverride(doc, "previewMaxWidth") ?? (overlay
                ? Math.max(150, Math.min(1200, Number(game.settings.get(CONSTANTS.MODULE_ID, "overlayMaxWidth")) || 400))
                : game.settings.get(CONSTANTS.MODULE_ID, "maxWidth") || 400),
        };
    }
}
