/**
 * Adapt map note interaction, rendering and document forms to Pin Cushion preferences.
 * @module
 */

/** @import { JournalCreation, JournalDocument } from "../pin-api.js" */

import { pinStyle, sceneStyle, playerIcon } from "../appearance.js";
import { normalizeStyleForm } from "../style-controls.js";
import API from "../api.js";
import { AdvancedPins } from "../advanced-pins.js";
import { pinLayout } from "../pin-frame.js";
import { PinStatus } from "../pin-status.js";
import { SceneNavigation } from "../scene-navigation.js";
import { PinZoom } from "../pin-zoom.js";
import { outlineMode, sceneOutline, shadowEnabled } from "../note-defaults.js";
import { SimpleFog } from "../simple-fog.js";
import { TextPins } from "../text-pins.js";
import { noteAtScreenPoint, prioritizeTokenAtPoint } from "../note-hit-area.js";
import { getLabelOffsets } from "../label-offsets.js";
import { initializeIconFile, refreshFontIcon } from "../font-icons.js";
import { addNoteFieldHint } from "../note-config-panel.js";
import { PinCategories } from "../pin-categories.js";
import CONSTANTS from "../constants.js";
import { retrieveFirstImageFromJournalId, retrieveJournalThumbnail, stripQueryStringAndHashFromPath } from "../lib/lib.js";
import Logger from "../logger.js";
import { setNoteRevealed } from "../socket/handlers.js";
import { journalLinkChanges } from "../journals/pin-link.js";

/**
 * A class for managing additional Map Pin functionality
 * @author Evan Clarke (errational#2007)
 */
export class PinCushion {
    static #tokenLayerDragSource;

    /** Initialize state used by the pin creation and preview workflows. */
    constructor() {
        // Storage for requests sent over a socket, pending GM execution
        this._requests = {};
    }

    /* -------------------------------- Constants ------------------------------- */

    /** Build the creation dialog fields from the caller's journal defaults. */
    static get DIALOG() {
        const defaultPermission = game.settings.get(CONSTANTS.MODULE_ID, "defaultJournalPermission");
        // none, perUser, specificFolder
        const defaultFolder = game.settings.get(CONSTANTS.MODULE_ID, "defaultJournalFolder");

        const specificFolder = game.settings.get(CONSTANTS.MODULE_ID, "specificFolder");
        const jurnalFolderAdress = [...game.journal.folders.contents];
        const specificFolderObj =
            jurnalFolderAdress.find((f) => f.name === specificFolder || f.id === specificFolder) ??
            jurnalFolderAdress[Number(specificFolder)] ??
            undefined;
        const specificFolderName = specificFolderObj ? specificFolderObj.name : "";

        const folders = jurnalFolderAdress
            .sort((a, b) => a.name.localeCompare(b.name))
            .filter((folder) => folder.displayed)
            .map((folder) => `<option value="${folder.id}">${folder.name}</option>`)
            .join("\n");

        return {
            content: `
            <div class="form-group">
              <label>
                <p class="notes">${Logger.i18n("pin-cushion.Name")}</p>
              </label>
              <input name="name" type="text"/>
              <label>
                <p class="notes">${Logger.i18n("pin-cushion.DefaultPermission")}</p>
              </label>
              <select id="cushion-permission" style="width: 100%;">
                <option value="0"
                  ${String(defaultPermission) === "0" ? "selected" : ""}>
                  ${Logger.i18n("PERMISSION.NONE")}${String(defaultPermission) === "0" ? " <i>(default)</i>" : ""}
                </option>
                <option value="1"
                  ${String(defaultPermission) === "1" ? "selected" : ""}>
                  ${Logger.i18n("PERMISSION.LIMITED")}${String(defaultPermission) === "1" ? " <i>(default)</i>" : ""}
                </option>
                <option value="2"
                  ${String(defaultPermission) === "2" ? "selected" : ""}>
                  ${Logger.i18n("PERMISSION.OBSERVER")}${String(defaultPermission) === "2" ? " <i>(default)</i>" : ""}
                </option>
                <option value="3"
                  ${String(defaultPermission) === "3" ? "selected" : ""}>
                  ${Logger.i18n("PERMISSION.OWNER")}${String(defaultPermission) === "3" ? " <i>(default)</i>" : ""}
                </option>
              </select>
              <label>
                <p class="notes">${Logger.i18n("pin-cushion.Folder")}</p>
              </label>
              <select id="cushion-folder" style="width: 100%;">
                <option
                  value="none"
                  ${defaultFolder === "none" ? "selected" : ""}>
                    ${Logger.i18n("pin-cushion.None")}
                </option>
                <option value="perUser" ${defaultFolder === "perUser" ? "selected" : ""}>
                  ${Logger.i18n("pin-cushion.PerUser")} <i>(${game.user.name})</i>
                </option>
                <option
                  value="specificFolder"
                  ${defaultFolder === "specificFolder" ? "selected" : ""}>
                    ${Logger.i18n("pin-cushion.PerSpecificFolder")} <i>(${specificFolderName})</i>
                </option>
                <option disabled>──${Logger.i18n("pin-cushion.ExistingFolders")}──</option>
                ${folders}
              </select>
            </div>
            </br>
            `,
            title: "Create a Map Pin",
        };
    }

    /** Foundry layer name used to identify map note interactions. */
    static get NOTESLAYER() {
        return "NotesLayer";
    }

    /** Default font size in pixels for legacy callers. */
    static get FONT_SIZE() {
        return 16;
    }

    /**
     * Reapply icon and label scale to the notes on the current canvas.
     * @param {object} canvas - Active Foundry Canvas whose rendered notes need resizing.
     */
    static autoScaleNotes(canvas) {
        for (const note of canvas.notes?.placeables ?? []) AdvancedPins.applyAppearance(note);
    }

    /**
     * Render a browse button for the named field when the current user can browse files.
     * @param {string} type - Foundry FilePicker type, such as image.
     * @param {string} target - Name of the form field that receives the selected path.
     * @param {string} [customClass] - CSS class and button name used by the file picker.
     * @returns {object | string} Handlebars SafeString containing the button, or an empty string when browsing is unavailable.
     */
    static filePicker(type, target, customClass = "file-picker") {
        // const type = options.hash['type'];
        // const target = options.hash['target'];
        if (!target) {
            throw new Logger.error("You must define the name of the target field.");
        }
        // Do not display the button for users who do not have browse permission
        if (game.world && !game.user.can("FILES_BROWSE")) {
            return "";
        }
        // Construct the HTML
        const tooltip = game.i18n.localize("FILES.BrowseTooltip");
        return new Handlebars.SafeString(`
    <button type="button" name="${customClass}" class="${customClass}" data-type="${type}" data-target="${target}" title="${tooltip}" tabindex="-1">
        <i class="fas fa-file-import fa-fw"></i>
    </button>`);
    }

    /* --------------------------------- Methods -------------------------------- */

    /**
     * Open the journal creation dialog at the original map gesture.
     * @param {{clientX: number, clientY: number}} data - Pointer position in client pixels, converted to scene coordinates when placing the pin.
     * @returns {object} The rendered Foundry dialog.
     */
    _createDialog(data) {
        return new foundry.applications.api.DialogV2({
            window: { title: PinCushion.DIALOG.title },
            content: PinCushion.DIALOG.content,
            buttons: [
                { action: "save", label: game.i18n.localize("Save"), icon: "fas fa-check", default: true,
                  callback: (_event, button) => this.createNoteFromCanvas($(button.form), data) },
                { action: "cancel", label: game.i18n.localize("Cancel"), icon: "fas fa-times" },
            ],
        }).render({ force: true });
    }

    /**
     * Read the creation dialog, create its journal and place the linked note at the clicked position.
     * @param {object} html - Rendered Foundry form or its jQuery wrapper.
     * @param {{clientX: number, clientY: number}} eventData - Client coordinates of the original map gesture.
     */
    async createNoteFromCanvas(html, eventData) {
        const input = html.find("input[name='name']");

        if (!input[0].value) {
            Logger.warn(Logger.i18n("pin-cushion.MissingPinName"), true);
            return;
        }
        const entry = await PinCushion.createJournal({
            name: input[0].value,
            permission: Number(html.find("#cushion-permission").val()),
            folder: html.find("#cushion-folder").val(),
        });

        if (!entry) {
            return;
        }

        // offsely add fields required by Foundry's drop handling
        const entryData = entry.toJSON();
        entryData.id = entry.id;
        entryData.uuid = "JournalEntry." + entry.id;
        entryData.type = "JournalEntry";

        if (canvas.activeLayer.name !== PinCushion.NOTESLAYER) {
            await canvas.notes.activate();
        }

        await canvas.activeLayer._onDropData(eventData, entryData);
    }

    /**
     * Create a world journal with the selected folder and default ownership.
     * @param {JournalCreation} options - Name, ownership, folder and optional initial pages for the journal.
     * @returns {Promise<JournalDocument | undefined>} Created world journal, if creation completes.
     */
    static createJournal({name, permission = game.settings.get(CONSTANTS.MODULE_ID, "defaultJournalPermission"),
        folder = game.settings.get(CONSTANTS.MODULE_ID, "defaultJournalFolder"), pages, renderSheet}) {
        if (!game.user.can("JOURNAL_CREATE")) throw new Error("Journal creation is not permitted.");
        if (typeof name !== "string" || !name.trim()) throw new TypeError("A journal name is required.");
        if (![0, 1, 2, 3].includes(permission)) throw new TypeError("Invalid journal permission.");
        if (pages !== undefined && !Array.isArray(pages)) throw new TypeError("pages must be an array of journal page data.");
        const folderId = ["none", "perUser", "specificFolder"].includes(folder)
            ? this.getFolder(game.user.name, folder, game.settings.get(CONSTANTS.MODULE_ID, "specificFolder")) : folder;
        if (folderId && game.folders.get(folderId)?.type !== "JournalEntry") throw new Error("Invalid journal folder.");
        return foundry.documents.JournalEntry.create({
            name, ownership: {default: permission, [game.user.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER},
            ...(folderId && {folder: folderId}),
            ...(pages && {pages}),
        }, renderSheet === false ? {renderSheet: false, activate: false} : renderSheet ? {renderSheet: true} : {});
    }

    /**
     * Gets the JournalEntry Folder ID to be used for JournalEntry creations, if any.
     *
     *
     * @param {string} name - The player name to check folders against, defaults to current user's name
     * @param {string} setting - The module setting set for journal default
     * @param {string} folderName - The explicit name of the folder
     * @returns {string|undefined} The folder's ID, or undefined if there is no target folder
     */
    static getFolder(name, setting, folderName) {
        name = name ?? game.user.name;
        const jurnalFolderAdress = [...game.journal.folders.contents];
        switch (setting) {
            // No target folder set
            case "none":
                return undefined;
            // Target folder should match the user's name
            case "perUser":
                return jurnalFolderAdress.find((f) => f.name === name)?.id ?? undefined;
            case "specificFolder":
                return (
                    jurnalFolderAdress.find((f) => f.name === folderName || f.id === folderName)?.id ??
                    jurnalFolderAdress[Number(folderName)]?.id ??
                    undefined
                );
            default:
                return name;
        }
    }

    /**
     * Checks for missing Journal Entry folders and creates them
     *
     *
     * @private
     * @returns {Promise<void>} Resolves after any missing personal journal folders have been created.
     */
    static async _createFolders() {
        if (!game.user.isGM) return;
        const setting = game.settings.get(CONSTANTS.MODULE_ID, "defaultJournalFolder");
        const missingFolders = game.users.filter(user => !user.isGM && PinCushion.getFolder(user.name, setting) === undefined)
            .map(user => ({ name: user.name, type: "JournalEntry", folder: null, sorting: "a" }));
        if (!missingFolders.length) return;
        const confirmed = await foundry.applications.api.DialogV2.confirm({
            window: { title: Logger.i18n("pin-cushion.CreateMissingFoldersT") },
            content: Logger.i18n("pin-cushion.CreateMissingFoldersC"),
            rejectClose: false,
            defaultYes: false,
        });
        if (confirmed) await foundry.documents.Folder.createDocuments(missingFolders);
    }

    /**
     * Move the native image value into the Pin Cushion picker before hiding the stock selector.
     * @param {object} _app - Foundry application supplied by the render hook.
     * @param {object} html - Rendered Foundry form or its jQuery wrapper.
     * @param {object} _context - Render context supplied by Foundry.
     * @param {string | undefined} explicitImageValue - Saved custom image path to initialize in the pin icon picker.
     */
    static _replaceIconSelector(_app, html, _context, explicitImageValue) {
        const root = html instanceof HTMLElement ? html : html[0];
        const custom = root.querySelector('[name="icon.custom"]');
        const selected = root.querySelector('[name="icon.selected"]');
        if (custom && selected) {
            if (explicitImageValue && explicitImageValue !== selected.value) {
                selected.value = "";
                initializeIconFile(custom,explicitImageValue);
            }
            custom.closest(".form-group").hidden = selected.value !== "";
            const group = custom.closest(".form-fields");
            group.querySelector(".pin-cushion-journal-icon")?.remove();
            const image = document.createElement("img");
            image.className = "pin-cushion-journal-icon";
            const update = () => { image.src = selected.value || custom.value || ""; image.hidden = !image.getAttribute("src"); };
            group.prepend(image);
            custom.addEventListener("change", update);
            selected.addEventListener("change", update);
            update();
        }
        const pages = root.querySelector('[name="pageId"]');
        if (!pages) return;
        pages.parentElement.querySelector(".pin-cushion-page-icon")?.remove();
        const image = document.createElement("img");
        image.className = "pin-cushion-page-icon";
        pages.before(image);
        const update = () => {
            const src = retrieveFirstImageFromJournalId(root.querySelector('[name="entryId"]').value, pages.value, true);
            image.hidden = !src;
            if (src) image.src = src;
        };
        root.addEventListener("change", event => {
            if (["entryId", "pageId"].includes(event.target.name)) queueMicrotask(update);
        });
        update();
    }

    /**
     * Replace the single-line label field and populate the GM-specific note text.
     * @param {object} app - Foundry application whose document or rendered interface is being updated.
     * @param {object} html - Rendered Foundry form or its jQuery wrapper.
     * @param {object} noteData - Foundry note sheet context containing the draft source and flags.
     */
    static _addNoteGM(app, html, noteData) {
        const root = html instanceof HTMLElement ? html : html[0];
        const input = root.querySelector("input[name='text']");
        if (!input) return;
        const textarea = document.createElement("textarea");
        textarea.name = "text";
        textarea.value = noteData.source.text ?? "";
        textarea.placeholder = noteData.document.entry?.name ?? "";
        input.replaceWith(textarea);
        if (!game.user.isGM) return;
        const group = document.createElement("div");
        group.className = "form-group";
        const label = document.createElement("label");
        label.textContent = Logger.i18n("pin-cushion.GMLabel");
        const fields = document.createElement("div");
        fields.className = "form-fields";
        const gmText = document.createElement("textarea");
        gmText.name = `flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.PIN_GM_TEXT}`;
        gmText.value = noteData.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PIN_GM_TEXT) ?? "";
        fields.append(gmText);
        group.append(label, fields);
        addNoteFieldHint(app, group, gmText, "gmLabel");
        textarea.closest(".form-group").before(group);
    }

    /**
     * Use the saved GM label only for a GM; always preserve the core label for other users.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static _labelWithNoteGM(wrapped, ...args) {
        const label = wrapped(...args);
        if (!game.user.isGM || !game.settings.get(CONSTANTS.MODULE_ID, "noteGM")) return label;
        return this.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PIN_GM_TEXT) || label;
    }

    /**
     * Position the label and refresh text-only geometry after Foundry draws the tooltip.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static _addDrawTooltip2(wrapped, ...args) {
        const result = wrapped(...args);
        if (!this.tooltip) return result;
        const flags = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        PinCushion.positionLabel(this, flags);
        TextPins.refresh(this);
        return result;
    }

    /**
     * Combine native visibility with fog, zoom, categories, audience and reveal state.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     * @returns {boolean} Whether the pin is visible to the current user.
     */
    static _isVisible(wrapped, ...args) {
        const visible = wrapped(...args);
        if (!SimpleFog.allows(this.document) || !PinZoom.allows(this) || !PinCategories.allows(this)) return false;
        const flags = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        if (game.user.isGM) return visible;
        if (flags.showOnlyToGM || !AdvancedPins.allowsUser(this)) return false;
        const revealEnabled = game.settings.get(CONSTANTS.MODULE_ID, "revealedNotes") && flags.usePinIsRevealed;
        if (revealEnabled && !flags.pinIsRevealed) return false;
        if (!revealEnabled && !AdvancedPins.grantsVisibility(this)) return visible;
        // Retain core preview, level/filter and vision constraints when revealing an otherwise inaccessible pin.
        if (visible || this.isPreview) return visible;
        if (this.hasPreview || this.isFilteredOut) return false;
        if (!canvas.visibility.tokenVision || this.document.global) return true;
        const point = {x: this.document.x, y: this.document.y};
        return canvas.fog.isPointExplored(point) || canvas.visibility.testVisibility(point, {
            tolerance: this.document.iconSize / 4, object: this,
        });
    }

    /**
     * Translate Pin Cushion's saved effect parameters into a fresh native PIXI style.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static _getTextStyle(wrapped, ...args) {
        return PinCushion.labelStyle(this.document, wrapped(...args));
    }

    /** Resolve map and preview labels through the same styling rules. */
    static labelStyle(doc, base, effects = game.settings.get(CONSTANTS.MODULE_ID, "enableLabelEffects")) {
        const flags = doc.flags[CONSTANTS.MODULE_ID] ?? {};
        const side = pinStyle(doc, "labelAnchor");
        base.align = side === "left" ? "right" : side === "right" ? "left" : "center";
        base.fontFamily = pinStyle(doc, "labelFont") || CONFIG.defaultFontFamily;
        base.fontSize = pinStyle(doc, "labelFontSize");
        const fill = foundry.utils.Color.from(pinStyle(doc, "labelColor"));
        base.fill = fill;
        base.stroke = fill.hsv[2] > 0.6 ? 0x000000 : 0xffffff;
        if (!effects) return base;
        const choice = outlineMode(flags);
        const scene = sceneOutline(doc.parent);
        const mode = choice === "inherit" ? scene.mode : choice;
        const shadow = flags.labelShadowEnabled == null ? pinStyle(doc, "labelShadowEnabled") : shadowEnabled(flags);
        if (mode === "native" && !shadow) return base;
        const values = {};
        for (const [key, fallback, maximum] of [
            ["StrokeAlpha", 1, 1], ["StrokeThickness", 4, 32],
            ["ShadowAlpha", 0.8, 1], ["ShadowDistance", 4, 64],
            ["ShadowBlur", 2, 32], ["ShadowAngle", 45, 360],
        ]) {
            const raw = pinStyle(doc, `label${key}`);
            values[key] = raw !== "" && raw != null && Number.isFinite(Number(raw))
                ? Math.max(0, Math.min(maximum, Number(raw))) : fallback;
        }
        const colors = ["Stroke", "Shadow"].map(effect => {
            const value = pinStyle(doc, `label${effect}Color`);
            return /^#[0-9a-f]{6}$/i.test(value ?? "") ? value : "#000000";
        });
        const style = base.clone ? base.clone() : new PIXI.TextStyle(base);
        if (mode === "none") style.strokeThickness = 0;
        if (mode === "custom") {
            const alpha = choice === "inherit" ? scene.alpha : values.StrokeAlpha;
            const color = choice === "inherit" ? scene.color : colors[0];
            style.stroke = alpha === 1 ? color : color + Math.round(alpha * 255).toString(16).padStart(2, "0");
            style.strokeThickness = choice === "inherit" ? scene.width : values.StrokeThickness;
        }
        Object.assign(style, {
            dropShadow: shadow,
            dropShadowColor: colors[1], dropShadowAlpha: values.ShadowAlpha,
            dropShadowDistance: values.ShadowDistance, dropShadowBlur: values.ShadowBlur,
            dropShadowAngle: values.ShadowAngle / 180 * Math.PI,
        });
        return style;
    }

    /**
     * Request a redraw after a note flag changes.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static _noteUpdate(wrapped, ...args) {
        const result = wrapped(...args);
        if (args[0]?.flags) this.renderFlags.set({redraw: true});
        return result;
    }

    /**
     * Apply label visibility and pin appearance after Foundry processes render flags.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static _applyRenderFlags(wrapped, ...args) {
        const result = wrapped(...args);
        const flags = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        if (this.tooltip) {
            const selected = AdvancedPins.labelMode(flags, this.document.parent);
            const mode = selected === "inherit" ? sceneStyle(this.document.parent, "labelVisibility") : selected;
            if (mode === "never") this.tooltip.visible = false;
            else if (mode === "away") this.tooltip.visible = !this.hover;
            else if (mode === "always") this.tooltip.visible = true;
        }
        if (this.controlIcon) {
            this.controlIcon.icon.tint = foundry.utils.Color.from(pinStyle(this.document, "iconTint"));
            refreshFontIcon(this, flags);
            const ratio = Number(flags.ratio);
            const zoom = TextPins.enabled(this) ? 1 : PinZoom.iconScale(this);
            const width = (Number.isFinite(ratio) && ratio > 0 ? ratio : 1) * zoom;
            if (this.controlIcon.scale.x !== width || this.controlIcon.scale.y !== zoom) {
                this.controlIcon.scale.set(width, zoom);
                if (this.tooltip) PinCushion.positionLabel(this, flags);
                this._updateQuadtree();
            }
            if (game.settings.get(CONSTANTS.MODULE_ID, "revealedNotes") && flags.usePinIsRevealed) {
                const key = game.user.isGM
                    ? (flags.pinIsRevealed ? "revealedNotesTintColorRevealed" : "revealedNotesTintColorNotRevealed")
                    : ((this.page ?? this.entry)?.testUserPermission(game.user, "LIMITED") ? "revealedNotesTintColorLink" : "revealedNotesTintColorNotLink");
                const color = game.settings.get(CONSTANTS.MODULE_ID, key);
                if (color) this.controlIcon.icon.tint = foundry.utils.Color.from(color);
            }
        }
        if (AdvancedPins.applyAppearance(this) && this.tooltip) PinCushion.positionLabel(this, flags);
        PinStatus.refresh(this);
        return result;
    }

    /**
     * Position the label against the scaled icon edge and apply the saved pixel offsets.
     * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
     * @param {Record<string, unknown>} flags - Saved Pin Cushion flags from the note document.
     */
    static positionLabel(note, flags) {
        const {x, y} = getLabelOffsets(flags);
        const anchor = CONST.TEXT_ANCHOR_POINTS;
        const side = anchor[pinStyle(note.document, "labelAnchor").toUpperCase()];
        note.tooltip.anchor.set(
            side === anchor.LEFT ? 1 : side === anchor.RIGHT ? 0 : 0.5,
            side === anchor.TOP ? 1 : side === anchor.BOTTOM ? 0 : 0.5,
        );
        const radius = note.document.iconSize / 2;
        const layout = pinLayout(note.controlIcon);
        const scale = note.controlIcon.scale;
        const width = (layout?.custom ? layout.outer.x * scale.y : radius * scale.x) + 12;
        const height = (layout?.custom ? layout.outer.y : radius) * scale.y + 12;
        note.tooltip.position.set(
            x + (side === anchor.LEFT ? -width : side === anchor.RIGHT ? width : 0),
            y + (side === anchor.TOP ? -height : side === anchor.BOTTOM ? height : 0),
        );
    }

    /**
     * Apply the scene's off-layer drag lock to Foundry's drag permission.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     * @returns {boolean} Whether the gesture is permitted by Foundry and the scene drag lock.
     */
    static _canDrag(wrapped, ...args) {
        const allowed = wrapped(...args);
        return allowed && (this.layer.active || !PinZoom.dragLocked(this.document.parent));
    }

    /**
     * Remember the GM's clicked pin while Foundry determines the Token layer drag selection.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {object} event - Foundry pointer or drag event delivered to the wrapped handler.
     */
    static _initializeDragLeft(wrapped, event) {
        if (!canvas.tokens.active || !this._canDrag(game.user, event)) return wrapped(event);
        // Foundry selects drag sources synchronously. An inactive Notes layer cannot control the clicked pin.
        const previous = PinCushion.#tokenLayerDragSource;
        PinCushion.#tokenLayerDragSource = this;
        try {
            return wrapped(event);
        } finally {
            PinCushion.#tokenLayerDragSource = previous;
        }
    }

    /**
     * Supply the off-layer note as the drag source during native drag initialization.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     */
    static _dragSelection(wrapped) {
        const selected = wrapped();
        const source = PinCushion.#tokenLayerDragSource;
        return source?.layer === this ? [source] : selected;
    }

    /**
     * Open the pin's navigation control or forward the right-click to Foundry.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {object} event - Foundry pointer or drag event delivered to the wrapped handler.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static _onClickRight(wrapped, event, ...args) {
        if (SceneNavigation.open(this, event)) {
            event?.stopPropagation?.();
            return;
        }
        return wrapped(event, ...args);
    }

    /**
     * Allow a navigation control on an interactable pin with an accessible destination.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     * @returns {boolean} Whether Foundry or Pin Cushion can show a HUD.
     */
    static _canHUD(wrapped, ...args) {
        const allowed = wrapped(...args);
        return allowed || (this.isInteractable && SceneNavigation.canOpen(this));
    }

    /**
     * Start pin creation on empty map space when the active layer and permissions allow it.
     * @param {object} event - Foundry pointer or drag event delivered to the wrapped handler.
     */
    static _onDoubleClick(event) {
        if (canvas.activeLayer._hover) {
            return;
        }

        // Kingmaker's hex inspector handles the GM's double-click on empty regional hexes.
        const kingmaker = game.modules.get("pf2e-kingmaker");
        const region = kingmaker?.active && kingmaker.region;
        if (game.user.isGM && region?.active && region.hud?.enabled && region.hoveredHex) return;

        // Silently return when note creation permissions are missing
        if (!game.user.can("NOTE_CREATE")) return;

        // Warn user when notes can be created, but journal entries cannot
        if (!game.user.can("JOURNAL_CREATE")) {
            Logger.warn(
                game.i18n.format("PinCushion.AllowPlayerNotes", {
                    permission: Logger.i18n("PERMISSION.JournalCreate"),
                }),
                true,
            );
            return;
        }

        const data = {
            clientX: event.clientX ?? event.client?.x ?? event.data?.global?.x,
            clientY: event.clientY ?? event.client?.y ?? event.data?.global?.y,
        };

        API.pinCushion._createDialog(data);
    }

    /**
     * Compare TOC captions without mistaking two differently numbered sections for the same one.
     * @param {string} label - Current note label.
     * @param {string} heading - Journal heading text to compare with the current pin label.
     */
    static #sameHeading(label, heading) {
        const normalize = value => value.trim().replace(/\s+/gu, " ").normalize("NFC").toLowerCase();
        const left = normalize(label);
        const right = normalize(heading);
        const number = /^\d+(?:\.\d+)*[.)](?!\d)\s*/u;
        return left === right || left.replace(number, "") === right || right.replace(number, "") === left;
    }

    /**
     * A heading drag can bubble to the enclosing page row on a partially rendered sheet.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {object} event - Foundry pointer or drag event delivered to the wrapped handler.
     */
    static _onJournalHeadingDrag(wrapped, event) {
        const result = wrapped(event);
        const heading = event.target.closest?.(".toc [data-anchor]");
        if (!heading || !game.settings.get(CONSTANTS.MODULE_ID, "enableJournalAnchorLink")) return result;
        const page = this.document.pages.get(heading.closest("[data-page-id]")?.dataset.pageId);
        const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
        if (page && data.type === "JournalEntryPage" && data.uuid === page.uuid && !data.anchor?.slug) {
            data.anchor = { ...data.anchor, slug: heading.dataset.anchor, name: heading.querySelector(".heading-link")?.textContent.trim() };
            event.dataTransfer.setData("text/plain", JSON.stringify(data));
        }
        return result;
    }

    /**
     * Attach a heading to the exact preview returned by core drop handling, never to an unrelated form.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {object} event - Foundry pointer or drag event delivered to the wrapped handler.
     * @param {object} data - Foundry journal drag payload, including any page heading anchor.
     */
    static async _onDropData(wrapped, event, data) {
        const note = await wrapped(event, data);
        if (!game.settings.get(CONSTANTS.MODULE_ID, "enableJournalAnchorLink")
            || data.type !== "JournalEntryPage" || !data.anchor?.slug || !note?.document || note.document.id) return note;
        const doc = note.document;
        const label = doc.text || doc.page?.name || doc.entry?.name || doc.label;
        const heading = data.anchor.name?.trim().replace(/\s+/gu, " ") || data.anchor.slug;
        const changes = {"flags.anchor.slug": data.anchor.slug, [`flags.${CONSTANTS.MODULE_ID}.previewLinkedSection`]: true};
        if (!PinCushion.#sameHeading(label, heading)) changes.text = `${label}: ${heading}`;
        doc.updateSource(changes);
        await note.sheet.render({force: true});
        return note;
    }

    /**
     * Consume a world journal drop only when the pointer hits an existing, visible map note.
     * @param {object} board - Foundry Canvas receiving the dropped document.
     * @param {{type:string, uuid:string, x:number, y:number}} data - Journal drag payload and map drop coordinates.
     */
    static relinkDroppedJournal(board, data) {
        if (!board.ready || !["JournalEntry", "JournalEntryPage"].includes(data.type)
            || typeof data.uuid !== "string" || !data.uuid.startsWith("JournalEntry.") || !board.notes.objects?.worldVisible) return;
        const point = board.stage.toGlobal({x: data.x, y: data.y});
        const pin = noteAtScreenPoint(point.x, point.y);
        if (!pin?.visible || !pin.isVisible || !pin.document.id) return;
        const note = board.scene.notes.get(pin.document.id);
        const source = foundry.utils.fromUuidSync(data.uuid);
        const page = source?.documentName === "JournalEntryPage" ? source : null;
        const entry = page?.parent ?? source;
        if (!note?.canUserModify(game.user, "update") || !source?.visible || !entry?.visible
            || source.documentName !== data.type || game.journal.get(entry.id) !== entry) {
            ui.notifications.warn("pin-cushion.LinkPicker.Unavailable", {localize: true});
            return false;
        }
        try {
            const anchor = page && game.settings.get(CONSTANTS.MODULE_ID, "enableJournalAnchorLink") ? data.anchor?.slug : "";
            const {changes, heading} = journalLinkChanges(note, {entryId: entry.id, pageId: page?.id ?? null, anchor});
            void note.update(changes).then(() => ui.notifications.info("pin-cushion.LinkPicker.Linked", {
                format: {target: foundry.utils.escapeHTML([entry.name, page?.name, heading?.text].filter(Boolean).join(" / "))}
            })).catch(error => Logger.error(error.message, true));
        } catch (error) {
            ui.notifications.warn(error.message);
        }
        return false;
    }

    /**
     * Apply the player's defaults to the native note sheet context.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static async _noteConfigGetData(wrapped, ...args) {
        const context = await wrapped(...args);
        return PinCushion.pinPlayerDefaultsGetData.call(this, context);
    }

    /**
     * Normalize the form's image, journal link and player label before saving.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static _noteConfigGetSubmitData(wrapped, ...args) {
        const data = wrapped(...args);
        const flags = data.flags?.[CONSTANTS.MODULE_ID];
        const previous = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        normalizeStyleForm(this, data);
        const relinked = ("entryId" in data && data.entryId !== this.document.entryId)
            || ("pageId" in data && data.pageId !== this.document.pageId);
        if (relinked && this.document.flags.anchor?.slug && !this.form.elements.namedItem("flags.anchor.slug"))
            foundry.utils.setProperty(data, "flags.anchor.slug", "");
        if (previous.previewArtwork && relinked && (!flags?.previewArtwork || flags.previewArtwork === previous.previewArtwork))
            foundry.utils.setProperty(data, `flags.${CONSTANTS.MODULE_ID}.previewArtwork`, "");
        // A legacy hover rule can depend on the scene. Keep that relationship on an unrelated edit.
        if (flags && !previous.labelVisibility && previous.hideLabelOnHover &&
            flags.labelVisibility === AdvancedPins.labelMode(previous, this.document.parent)) delete flags.labelVisibility;
        if (flags?.overlayGMOnly) {
            // The GM overlay comes from a private journal. Never submit the inactive public editor's draft.
            delete flags.overlayHtml;
            delete flags.overlayImage;
        }
        if (this.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.CUSHION_ICON) !== undefined) {
            data[`flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.CUSHION_ICON}`] = data["texture.src"] ?? data.texture?.src;
        }
        return PinCushion.pinPlayerDefaultsGetSubmitData(data, this.document);
    }

    /**
     * Populate the player's draft and restore the editable portion of a saved label.
     * @param {object} noteData - Foundry note sheet context containing the draft source and flags.
     */
    static pinPlayerDefaultsGetData(noteData) {
        if (!game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsEnabled") || game.user.isGM) return noteData;
        const original = this.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_ORIGINAL_TEXT);
        if (original !== undefined) noteData.source.text = original;
        if (!this.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_IS_DEFAULTED)) {
            const defaults = PinCushion._getPinDefaults();
            if (!this.document.id) {
                const scene = this.document.parent;
                if (scene?.getFlag(CONSTANTS.MODULE_ID, "newPinSize")) delete defaults.data.iconSize;
                if (scene?.getFlag(CONSTANTS.MODULE_ID, "newPinIcon")) {
                    if (defaults.data.texture) delete defaults.data.texture.src;
                    delete defaults.icon;
                }
            }
            foundry.utils.mergeObject(noteData.source, defaults.data);
            foundry.utils.mergeObject(noteData.icon, defaults.icon ?? {});
        }
        return noteData;
    }

    /**
     * Persist the player's label and optional character-name suffix separately.
     * @param {object} data - Foundry form data or drop payload for the note operation.
     * @param {object} document - Existing NoteDocument, when updating an already saved pin.
     */
    static pinPlayerDefaultsGetSubmitData(data, document) {
        if (!game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsEnabled") || game.user.isGM) return data;
        const field = name => `flags.${CONSTANTS.MODULE_ID}.${name}`;
        const original = CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_ORIGINAL_TEXT;
        if (game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsAddPlayerName")) {
            const character = CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_CHARACTER_NAME;
            const name = document?.getFlag(CONSTANTS.MODULE_ID, character) || game.user.character?.name || game.user.name;
            data[field(original)] = data.text ?? "";
            data[field(character)] = name;
            data.text = [data[field(original)], name].join("\n");
        } else if (document?.getFlag(CONSTANTS.MODULE_ID, original) !== undefined) {
            data[field(original)] = new foundry.data.operators.ForcedDeletion();
        }
        data[field(CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_IS_DEFAULTED)] = true;
        return data;
    }

    /**
     * Assemble creation defaults from the world settings and current user's character.
     * @returns {object} Native note and icon defaults for this player.
     */
    static _getPinDefaults() {
        const setting = suffix => game.settings.get(CONSTANTS.MODULE_ID, `playerPinDefaults${suffix}`);
        const fields = {global: "Global", iconSize: "ImageSize", textAnchor: "AnchorPoint", fontSize: "FontSize"};
        const data = Object.fromEntries(Object.entries(fields).map(([field, suffix]) => [field, setting(suffix)]));
        if (setting("PlayerColorText")) data.textColor = String(game.user.color);
        const token = setting("PlayerToken") ? game.user.character?.prototypeToken?.texture.src : undefined;
        const image = token || setting("PinImage");
        if (setting("PlayerColorImage") && !token) data.texture = {tint: String(game.user.color)};
        if (image) data.texture = {...data.texture, src: image};
        return {data, icon: image ? {selected: "", custom: image} : {}};
    }

    /**
     * Prepare the native control icon for token hit testing and transparent pins.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static _drawControlIcon(wrapped, ...args) {
        const icon = wrapped(...args);
        prioritizeTokenAtPoint(icon, true);
        if (this.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PIN_IS_TRANSPARENT)) icon.texture = PIXI.Texture.EMPTY;
        return icon;
    }

    /**
     * Apply the player-facing icon while preparing the local note document.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     */
    static _onPrepareNoteData(wrapped, ...args) {
        const result = wrapped(...args);
        const path = game.user && playerIcon(this);
        if (path) this.texture.src = stripQueryStringAndHashFromPath(path);
        return result;
    }

    /**
     * Refresh thumbnails when the journal directory renders.
     * @param {object} _app - Foundry application supplied by the render hook.
     * @param {HTMLElement | object} _html - Rendered journal directory, optionally wrapped in jQuery.
     */
    static _renderJournalThumbnail(_app, _html) {
        ui.journal.render({force: true});
    }

    static #thumbnailObservers = new WeakMap();

    /**
     * Disconnect the thumbnail observer for a closing compendium.
     * @param {object} app - Foundry application whose document or rendered interface is being updated.
     */
    static _stopCompendiumThumbnails(app) {
        PinCushion.#thumbnailObservers.get(app)?.disconnect();
        PinCushion.#thumbnailObservers.delete(app);
    }

    /**
     * Refresh thumbnails in rendered journal compendiums.
     * @param {Iterable<object>} [packs] - Compendium collections whose open journal directories may need refreshing.
     */
    static _refreshCompendiumThumbnails(packs = game.packs) {
        for (const pack of packs ?? []) {
            if (pack.documentName !== "JournalEntry") continue;
            for (const app of pack.apps) {
                if (app.rendered) PinCushion._addJournalThumbnail(app, app.element);
            }
        }
    }

    /**
     * Populate directory rows with readable journal artwork as entries become available.
     * @param {object} app - Foundry application whose document or rendered interface is being updated.
     * @param {object} html - Rendered Foundry form or its jQuery wrapper.
     */
    static _addJournalThumbnail(app, html) {
        const root = html instanceof HTMLElement ? html : html[0];
        const pack = app.collection instanceof foundry.documents.collections.CompendiumCollection ? app.collection : null;
        if (pack) PinCushion._stopCompendiumThumbnails(app);
        root.querySelectorAll(".pin-cushion-thumbnail").forEach(element => element.remove());
        root.querySelectorAll("[data-pc-thumbnail-side]").forEach(row => delete row.dataset.pcThumbnailSide);
        const setting = game.user.isGM ? "enableJournalThumbnailForGMs" : "enableJournalThumbnailForPlayers";
        if (!game.settings.get(CONSTANTS.MODULE_ID, setting)) return;
        if (pack && (!pack.visible || !game.settings.get(CONSTANTS.MODULE_ID, "enableCompendiumJournalThumbnails"))) return;
        const side = game.settings.get(CONSTANTS.MODULE_ID, "journalThumbnailPosition");
        const addImage = (row, journal) => {
            if (!journal?.visible) return;
            const source = retrieveJournalThumbnail(journal);
            if (!source) return;
            const image = document.createElement("img");
            image.className = "pin-cushion-thumbnail sidebar-image journal-entry-image";
            image.loading = "lazy";
            image.src = source;
            image.alt = "";
            image.title = journal.name;
            const title = row.querySelector(".entry-name");
            if (!title) return;
            row.dataset.pcThumbnailSide = side;
            title.insertAdjacentElement(side === "left" ? "beforebegin" : "afterend", image);
        };
        const rows = root.querySelectorAll(".directory-item.document[data-entry-id]");
        if (!pack) {
            for (const row of rows) addImage(row, app.collection.get(row.dataset.entryId));
            return;
        }

        // Pack indices contain titles, but the thumbnail can depend on embedded page permissions.
        // Fetch only the uncached documents for rows entering the viewport, in one query per batch.
        const observer = new IntersectionObserver(async entries => {
            if (PinCushion.#thumbnailObservers.get(app) !== observer || !pack.visible) return;
            const visible = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
            for (const row of visible) observer.unobserve(row);
            const ids = visible.map(row => row.dataset.entryId).filter(id => !pack.has(id));
            try {
                if (ids.length) await pack.getDocuments({_id__in: ids});
            } catch (error) {
                Logger.warn(`Could not load journal thumbnails in ${pack.collection}.`, false, error);
            }
            if (PinCushion.#thumbnailObservers.get(app) !== observer || !pack.visible) return;
            for (const row of visible) {
                if (row.isConnected) addImage(row, pack.get(row.dataset.entryId));
            }
        });
        PinCushion.#thumbnailObservers.set(app, observer);
        for (const row of rows) {
            // Keep artwork already supplied by Foundry; only its position needs adjusting.
            if (row.querySelector(":scope > img.thumbnail")) row.dataset.pcThumbnailSide = side;
            else observer.observe(row);
        }
    }

    /** Refresh the journal directory when a displayed page is removed. */
    static _deleteJournalDirectoryPagesEntry() {
        if (game.settings.get(CONSTANTS.MODULE_ID, "enableJournalDirectoryPages")) ui.journal.render({force: true});
    }

    /** Refresh the journal directory when a page is added. */
    static _createJournalDirectoryPagesEntry() {
        PinCushion._deleteJournalDirectoryPagesEntry();
    }

    /**
     * Insert accessible pages into expanded journal rows and wire their interactions.
     * @param {object} app - Foundry application whose document or rendered interface is being updated.
     * @param {object} html - Rendered Foundry form or its jQuery wrapper.
     */
    static _addJournalDirectoryPages(app, html) {
        const root = html instanceof HTMLElement ? html : html[0];
        root.querySelectorAll(".pin-cushion-pages, .pin-cushion-pages-toggle").forEach(element => element.remove());
        if (!game.settings.get(CONSTANTS.MODULE_ID, "enableJournalDirectoryPages")) return;
        for (const journal of app.collection?.contents ?? []) {
            const pages = journal.pages.contents.filter(page => page.visible).sort((a, b) => a.sort - b.sort);
            const row = root.querySelector(`[data-entry-id="${journal.id}"]`);
            if (!row || !pages.length) continue;
            const list = document.createElement("ol");
            list.className = "pin-cushion-pages journal-pages";
            list.hidden = true;
            const toggle = document.createElement("button");
            toggle.type = "button";
            toggle.className = "pin-cushion-pages-toggle icon fa-solid fa-caret-down";
            toggle.title = game.i18n.localize("pin-cushion.JournalPages");
            toggle.setAttribute("aria-expanded", "false");
            toggle.addEventListener("click", event => {
                event.stopPropagation();
                list.hidden = !list.hidden;
                toggle.setAttribute("aria-expanded", String(!list.hidden));
            });
            for (const page of pages) {
                const item = document.createElement("li");
                const link = document.createElement("a");
                link.textContent = page.name;
                link.dataset.uuid = page.uuid;
                link.draggable = true;
                link.addEventListener("dragstart", event => {
                    event.dataTransfer.setData("text/plain", JSON.stringify(page.toDragData()));
                    event.stopPropagation();
                });
                link.addEventListener("click", event => {
                    event.stopPropagation();
                    journal.sheet.render({force: true, pageId: page.id});
                });
                link.addEventListener("contextmenu", event => {
                    event.preventDefault();
                    event.stopPropagation();
                    page.sheet.render({force: true});
                });
                item.append(link);
                list.append(item);
            }
            row.append(toggle, list);
        }
    }

    /**
     * Apply the reveal flags to note data before persistence.
     * @param {Record<string, unknown>} notedata - Mutable note source whose reveal flags will be updated.
     * @param {boolean} visible - Desired reveal state. When omitted the existing reveal flag applies.
     */
    static setNoteRevealed(notedata, visible) {
        return setNoteRevealed(notedata, visible);
    }

    /**
     * Check whether this note can be controlled on the active canvas layer.
     * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
     * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
     * @returns {boolean} Whether the caller may control this note.
     */
    static _canControl(wrapped, ...args) {
        const allowed = wrapped(...args);
        if (!canvas.tokens.active) return allowed;
        const [user] = args;
        return this.isInteractable && user.isGM && game.settings.get(CONSTANTS.MODULE_ID, "enableDragNoteOnTokenLayerIfGM")
            && this.document.canUserModify(user, "update");
    }

}
