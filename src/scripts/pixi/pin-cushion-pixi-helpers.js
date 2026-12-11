import CONSTANTS from "../constants.js";
import Logger from "../logger.js";
import { retrieveFirstImageFromJournalId, retrieveFirstTextFromJournalId } from "../lib/lib.js";
import { ElementWrapper } from "./pin-cushion-pixi-element-wrapper.js";

export class PinCushionPixiHelpers {
    static async drawTooltipPixi(note) {
        const journal = note.entry;
        let journalType = "";
        let pageType = "";
        if (journal) {
            journalType = PinCushionPixiHelpers._retrieveJournalTypeFromJournal(journal);
            pageType = PinCushionPixiHelpers._retrievePageTypeFromJournal(journal);
        }
        Logger.debug(`Journal type: ${journalType}`);
        Logger.debug(`Journal Page type: ${pageType}`);

        // Destroy any prior text
        if (note.tooltip) {
            note.removeChild(note.tooltip);
            note.tooltip = undefined;
        }
        // TODO NOT USED HERE
        // create content html by calling a macro
        // const contentHTML = "";

        // Create Element
        // const wrappedEl = await PinCushionPixiHelpers.wrapElement(contentHTML, note);
        const wrappedEl = await PinCushionPixiHelpers.wrapElement(note);

        // Add child and return
        return (note.tooltip = note.addChild(wrappedEl));
    }

    static _retrievePageTypeFromJournal(journal) {
        let pageType = "";
        if (journal?.pages?.contents?.length > 0) {
            const journalPage0 = journal?.pages.contents[0];
            if (foundry.utils.getProperty(journalPage0, `flags.monks-enhanced-journal.type`)) {
                pageType = foundry.utils.getProperty(journalPage0, `flags.monks-enhanced-journal.type`);
            } else {
                pageType = journalPage0.type;
            }
        }
        return pageType;
    }

    static _retrieveJournalTypeFromJournal(journal) {
        return foundry.utils.getProperty(journal, "flags.monks-enhanced-journal.pagetype") ?? journal.type;
    }

    static async wrapElement(note) {
        const data = await PinCushionPixiHelpers._manageContentHtmlFromNote(note);
        const contentHTML = await foundry.applications.ux.TextEditor.implementation.enrichHTML(data.contentTooltip);

        const fontSize = data.fontSize;
        const maxWidth = data.maxWidth;

        const container = $(
            `<aside class="pin-cushion-hud-container" 
                style="font-size:${fontSize}px; max-width:${maxWidth}px; opacity: 0; display: none;">
            </aside>`,
        )[0];

        // create wrapped element
        const wrappedElement = new ElementWrapper(container, contentHTML, note);
        wrappedElement.anchorXY = 0;
        wrappedElement.visible = false;

        return wrappedElement;
    }

    static async _manageContentHtmlFromNote(note) {
        const doc = note.document;
        const flags = doc.flags[CONSTANTS.MODULE_ID] ?? {};
        const entry = doc.entry;
        const page = doc.page;
        const access = page ?? entry;
        const canRead = !access || access.testUserPermission(game.user, "OBSERVER");
        const canSeeImage = !access || access.testUserPermission(game.user, "LIMITED");
        const title = doc.label;
        let content = "";
        if (flags.showImage && canSeeImage) {
            const image = flags.showImageExplicitSource || retrieveFirstImageFromJournalId(doc.entryId, doc.pageId, false);
            if (image) {
                const element = document.createElement("img");
                element.src = image;
                element.alt = title;
                content = element.outerHTML;
            }
        } else if (canRead) {
            content = flags.tooltipCustomDescription || retrieveFirstTextFromJournalId(doc.entryId, doc.pageId, false) || "";
            content = await foundry.applications.ux.TextEditor.implementation.enrichHTML(content, {
                secrets: access?.isOwner ?? game.user.isGM,
                relativeTo: page ?? entry,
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
            fontSize: game.settings.get(CONSTANTS.MODULE_ID, "fontSize") || (canvas.grid?.size ?? 100) / 5,
            maxWidth: game.settings.get(CONSTANTS.MODULE_ID, "maxWidth") || 400,
        };
    }
}
