import API from "../api.js";
import { AdvancedPins } from "../advanced-pins.js";
import { SceneNavigation } from "../scene-navigation.js";
import { PinZoom } from "../pin-zoom.js";
import { outlineMode, sceneOutline, shadowEnabled } from "../note-defaults.js";
import { SimpleFog } from "../simple-fog.js";
import { TextPins } from "../text-pins.js";
import { noteAtScreenPoint, prioritizeTokenAtPoint } from "../note-hit-area.js";
import { pageOutline } from "../journals/page-preview.js";
import { getLabelOffsets } from "../label-offsets.js";
import { refreshFontIcon } from "../font-icons.js";
import { addNoteFieldHint } from "../note-config-panel.js";
import { PinCategories } from "../pin-categories.js";
import CONSTANTS from "../constants.js";
import { isRealNumber, retrieveFirstImageFromJournalId, retrieveJournalThumbnail, stripQueryStringAndHashFromPath } from "../lib/lib.js";
import Logger from "../logger.js";
import { setNoteRevealed } from "../socket/handlers.js";

/**
 * A class for managing additional Map Pin functionality
 * @author Evan Clarke (errational#2007)
 */
export class PinCushion {
    static #tokenLayerDragSource;

    constructor() {
        // Storage for requests sent over a socket, pending GM execution
        this._requests = {};
    }

    /* -------------------------------- Constants ------------------------------- */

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

    static get NOTESLAYER() {
        return "NotesLayer";
    }

    static get FONT_SIZE() {
        return 16;
    }

    static autoScaleNotes(canvas) {
        for (const note of canvas.notes?.placeables ?? []) AdvancedPins.applyAppearance(note);
    }

    /**
     * Render a file-picker button linked to an <input> field
     * @param {object} options              Helper options
     * @param {string} [options.type]       The type of FilePicker instance to display
     * @param {string} [options.target]     The field name in the target data
     * @param {string} [options.customClass] The field name in the custom class
     * @return {Handlebars.SafeString|string}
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
     * Creates and renders a dialog for name entry
     * @param {*} data
     * break callbacks out into separate methods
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

    async createNoteFromCanvas(html, eventData) {
        const input = html.find("input[name='name']");

        if (!input[0].value) {
            Logger.warn(Logger.i18n("pin-cushion.MissingPinName"), true);
            return;
        }
        // Permissions the Journal Entry will be created with
        const permission = {
            [game.userId]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER,
            default: Number(html.find("#cushion-permission").val()),
        };

        const defaultJournalPermission = game.settings.get(CONSTANTS.MODULE_ID, "defaultJournalPermission");
        if (
            isRealNumber(defaultJournalPermission) &&
            !isRealNumber(permission.default) &&
            defaultJournalPermission >= 0
        ) {
            permission.default = defaultJournalPermission;
        }

        // Get folder ID for Journal Entry
        let folder;
        const selectedFolder = html.find("#cushion-folder").val();
        if (selectedFolder === "none") {
            folder = undefined;
        } else if (selectedFolder === "perUser") {
            folder = PinCushion.getFolder(game.user.name, selectedFolder);
            // A missing player folder leaves the journal at the root; remote folder creation requires a GM.
        } else if (selectedFolder === "specificFolder") {
            const settingSpecificFolder = game.settings.get(CONSTANTS.MODULE_ID, "specificFolder");
            folder = PinCushion.getFolder(game.user.name, selectedFolder, settingSpecificFolder);
        } else {
            folder = selectedFolder; // Folder is already given as ID
        }
        const entry = await foundry.documents.JournalEntry.create({
            name: `${input[0].value}`,
            ownership: permission,
            ...(folder && { folder }),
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
     * Gets the JournalEntry Folder ID to be used for JournalEntry creations, if any.
     *
     * @static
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
     * @static
     * @private
     * @returns {void}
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

    static _replaceIconSelector(_app, html, _context, explicitImageValue) {
        const root = html instanceof HTMLElement ? html : html[0];
        const custom = root.querySelector('[name="icon.custom"]');
        const selected = root.querySelector('[name="icon.selected"]');
        if (custom && selected) {
            if (explicitImageValue && explicitImageValue !== selected.value) {
                selected.value = "";
                custom.value = explicitImageValue;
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

    /** Use the saved GM label only for a GM; always preserve the core label for other users. */
    static _labelWithNoteGM(wrapped, ...args) {
        const label = wrapped(...args);
        if (!game.user.isGM || !game.settings.get(CONSTANTS.MODULE_ID, "noteGM")) return label;
        return this.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PIN_GM_TEXT) || label;
    }

    static _addDrawTooltip2(wrapped, ...args) {
        const result = wrapped(...args);
        if (!this.tooltip) return result;
        const flags = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        PinCushion.positionLabel(this, flags);
        TextPins.refresh(this);
        return result;
    }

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

    /** Translate Pin Cushion's saved effect parameters into a fresh native PIXI style. */
    static _getTextStyle(wrapped, ...args) {
        const base = wrapped(...args);
        const flags = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        if (!game.settings.get(CONSTANTS.MODULE_ID, "enableLabelEffects")) return base;
        const choice = outlineMode(flags);
        const scene = sceneOutline(this.document.parent);
        const mode = choice === "inherit" ? scene.mode : choice;
        const shadow = shadowEnabled(flags);
        if (mode === "native" && !shadow) return base;
        const values = {};
        for (const [key, fallback, maximum] of [
            ["StrokeAlpha", 1, 1], ["StrokeThickness", 4, 32],
            ["ShadowAlpha", 0.8, 1], ["ShadowDistance", 4, 64],
            ["ShadowBlur", 2, 32], ["ShadowAngle", 45, 360],
        ]) {
            const raw = flags[`label${key}`];
            values[key] = raw !== "" && raw != null && Number.isFinite(Number(raw))
                ? Math.max(0, Math.min(maximum, Number(raw))) : fallback;
        }
        const colors = ["Stroke", "Shadow"].map(effect => {
            const value = flags[`label${effect}Color`];
            return /^#[0-9a-f]{6}$/i.test(value ?? "") ? value : "#000000";
        });
        const style = base.clone ? base.clone() : new PIXI.TextStyle(base);
        if (mode === "none") style.strokeThickness = 0;
        if (mode === "custom") {
            style.stroke = choice === "inherit" ? scene.color : `${colors[0]}${Math.round(values.StrokeAlpha * 255).toString(16).padStart(2, "0")}`;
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

    static _noteUpdate(wrapped, ...args) {
        const result = wrapped(...args);
        if (args[0]?.flags) this.renderFlags.set({redraw: true});
        return result;
    }

    static _applyRenderFlags(wrapped, ...args) {
        const result = wrapped(...args);
        const flags = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        if (this.tooltip) {
            const mode = AdvancedPins.labelMode(flags, this.document.parent);
            if (mode === "never") this.tooltip.visible = false;
            else if (mode === "away") this.tooltip.visible = !this.hover;
            else if (mode === "always" || (mode === "inherit" && this.document.parent?.getFlag(CONSTANTS.MODULE_ID, "labelsAlwaysVisible"))) this.tooltip.visible = true;
        }
        if (this.controlIcon) {
            refreshFontIcon(this, flags);
            const ratio = Number(flags.ratio);
            const zoom = TextPins.enabled(this) ? 1 : PinZoom.iconScale(this);
            const width = (Number.isFinite(ratio) && ratio > 0 ? ratio : 1) * zoom;
            if (this.controlIcon.scale.x !== width || this.controlIcon.scale.y !== zoom) {
                this.controlIcon.scale.set(width, zoom);
                if (this.tooltip) PinCushion.positionLabel(this, flags);
                this._updateQuadtree();
            }
            const backgroundless = game.settings.get(CONSTANTS.MODULE_ID, "enableBackgroundlessPins") && !flags.hasBackground;
            if (backgroundless) this.controlIcon.bg.alpha = 0;
            if (game.settings.get(CONSTANTS.MODULE_ID, "revealedNotes") && flags.usePinIsRevealed) {
                const key = game.user.isGM
                    ? (flags.pinIsRevealed ? "revealedNotesTintColorRevealed" : "revealedNotesTintColorNotRevealed")
                    : ((this.page ?? this.entry)?.testUserPermission(game.user, "LIMITED") ? "revealedNotesTintColorLink" : "revealedNotesTintColorNotLink");
                const color = game.settings.get(CONSTANTS.MODULE_ID, key);
                if (color) this.controlIcon.icon.tint = foundry.utils.Color.from(color);
            }
        }
        AdvancedPins.applyAppearance(this);
        return result;
    }

    static positionLabel(note, flags) {
        const {x, y} = getLabelOffsets(flags);
        const anchor = CONST.TEXT_ANCHOR_POINTS;
        const side = note.document.textAnchor;
        const radius = note.document.iconSize / 2;
        const width = radius * note.controlIcon.scale.x + 12;
        const height = radius * note.controlIcon.scale.y + 12;
        note.tooltip.position.set(
            x + (side === anchor.LEFT ? -width : side === anchor.RIGHT ? width : 0),
            y + (side === anchor.TOP ? -height : side === anchor.BOTTOM ? height : 0),
        );
    }

    static _canDrag(wrapped, ...args) {
        const allowed = wrapped(...args);
        return allowed && (this.layer.active || !PinZoom.dragLocked(this.document.parent));
    }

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

    static _dragSelection(wrapped) {
        const selected = wrapped();
        const source = PinCushion.#tokenLayerDragSource;
        return source?.layer === this ? [source] : selected;
    }

    static _onClickRight(wrapped, event, ...args) {
        if (SceneNavigation.open(this, event)) {
            event?.stopPropagation?.();
            return;
        }
        return wrapped(event, ...args);
    }

    static _canHUD(wrapped, ...args) {
        const allowed = wrapped(...args);
        return allowed || (this.isInteractable && SceneNavigation.canOpen(this));
    }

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

    /** Compare TOC captions without mistaking two differently numbered sections for the same one. */
    static #sameHeading(label, heading) {
        const normalize = value => value.trim().replace(/\s+/gu, " ").normalize("NFC").toLowerCase();
        const left = normalize(label);
        const right = normalize(heading);
        const number = /^\d+(?:\.\d+)*[.)](?!\d)\s*/u;
        return left === right || left.replace(number, "") === right || right.replace(number, "") === left;
    }

    /** A heading drag can bubble to the enclosing page row on a partially rendered sheet. */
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

    /** Attach a heading to the exact preview returned by core drop handling, never to an unrelated form. */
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

    /** Consume a world journal drop only when the pointer hits an existing, visible map note. */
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
        let heading;
        if (page && data.anchor?.slug && game.settings.get(CONSTANTS.MODULE_ID, "enableJournalAnchorLink")) {
            heading = pageOutline(page)?.headings.find(node => node.slug === data.anchor.slug);
            if (!heading || (!page.isOwner && heading.element.closest(".secret:not(.revealed)"))) {
                ui.notifications.warn("pin-cushion.LinkPicker.Unavailable", {localize: true});
                return false;
            }
        }
        const changes = {entryId: entry.id, pageId: page?.id ?? null};
        if (heading || note.flags.anchor?.slug) changes["flags.anchor.slug"] = heading?.slug ?? "";
        if ((note.entryId !== entry.id || note.pageId !== changes.pageId) && note.getFlag(CONSTANTS.MODULE_ID, "previewArtwork"))
            changes[`flags.${CONSTANTS.MODULE_ID}.previewArtwork`] = "";
        void note.update(changes).then(() => ui.notifications.info("pin-cushion.LinkPicker.Linked", {
            format: {target: foundry.utils.escapeHTML([entry.name, page?.name, heading?.text].filter(Boolean).join(" / "))}
        })).catch(error => Logger.error(error.message, true));
        return false;
    }

    static async _noteConfigGetData(wrapped, ...args) {
        const context = await wrapped(...args);
        return PinCushion.pinPlayerDefaultsGetData.call(this, context);
    }

    static _noteConfigGetSubmitData(wrapped, ...args) {
        const data = wrapped(...args);
        const flags = data.flags?.[CONSTANTS.MODULE_ID];
        const previous = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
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
        return PinCushion.pinPlayerDefaultsGetSubmitData.call(this, data);
    }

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

    static pinPlayerDefaultsGetSubmitData(data) {
        if (!game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsEnabled") || game.user.isGM) return data;
        const field = name => `flags.${CONSTANTS.MODULE_ID}.${name}`;
        const original = CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_ORIGINAL_TEXT;
        if (game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsAddPlayerName")) {
            const character = CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_CHARACTER_NAME;
            const name = this.document.getFlag(CONSTANTS.MODULE_ID, character) || game.user.character?.name || game.user.name;
            data[field(original)] = data.text ?? "";
            data[field(character)] = name;
            data.text = [data[field(original)], name].join("\n");
        } else if (this.document.getFlag(CONSTANTS.MODULE_ID, original) !== undefined) {
            data[field(`-=${original}`)] = null;
        }
        data[field(CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_IS_DEFAULTED)] = true;
        return data;
    }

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
     * Handles draw control icon
     * @param {*} event
     */
    static _drawControlIcon(wrapped, ...args) {
        const icon = wrapped(...args);
        prioritizeTokenAtPoint(icon);
        if (this.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PIN_IS_TRANSPARENT)) icon.texture = PIXI.Texture.EMPTY;
        return icon;
    }

    static _onPrepareNoteData(wrapped, ...args) {
        const result = wrapped(...args);
        if (game.user && !game.user.isGM && game.settings.get(CONSTANTS.MODULE_ID, "playerIconAutoOverride")
            && this.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PLAYER_ICON_STATE)) {
            const path = this.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PLAYER_ICON_PATH);
            if (path) this.texture.src = stripQueryStringAndHashFromPath(path);
        }
        return result;
    }

    static _renderJournalThumbnail(_app, _html) {
        ui.journal.render({force: true});
    }

    static #thumbnailObservers = new WeakMap();

    static _stopCompendiumThumbnails(app) {
        PinCushion.#thumbnailObservers.get(app)?.disconnect();
        PinCushion.#thumbnailObservers.delete(app);
    }

    static _refreshCompendiumThumbnails(packs = game.packs) {
        for (const pack of packs ?? []) {
            if (pack.documentName !== "JournalEntry") continue;
            for (const app of pack.apps) {
                if (app.rendered) PinCushion._addJournalThumbnail(app, app.element);
            }
        }
    }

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

    static _deleteJournalDirectoryPagesEntry() {
        if (game.settings.get(CONSTANTS.MODULE_ID, "enableJournalDirectoryPages")) ui.journal.render({force: true});
    }

    static _createJournalDirectoryPagesEntry() {
        PinCushion._deleteJournalDirectoryPagesEntry();
    }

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

    static setNoteRevealed(notedata, visible) {
        return setNoteRevealed(notedata, visible);
    }

    /**
     * Note.prototype._onClickLeft and Note.prototype._onClickRight seem to work only on the NoteLayer
     * @href https://github.com/foundryvtt/foundryvtt/issues/8770
     * @param {*} wrapped
     * @param  {...any} args
     * @returns
     */
    static _canControl(wrapped, ...args) {
        const allowed = wrapped(...args);
        if (!canvas.tokens.active) return allowed;
        const [user] = args;
        return this.isInteractable && user.isGM && game.settings.get(CONSTANTS.MODULE_ID, "enableDragNoteOnTokenLayerIfGM")
            && this.document.canUserModify(user, "update");
    }

}
