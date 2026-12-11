import API from "../api.js";
import CONSTANTS from "../constants.js";
import { isRealNumber, retrieveFirstImageFromJournalId, stripQueryStringAndHashFromPath } from "../lib/lib.js";
import Logger from "../logger.js";
import { setNoteRevealed } from "../socket/handlers.js";

/**
 * A class for managing additional Map Pin functionality
 * @author Evan Clarke (errational#2007)
 */
export class PinCushion {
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
        const enableAutoScaleNamePlatesNote = game.settings.get(CONSTANTS.MODULE_ID, "enableAutoScaleNamePlatesNote");
        if (enableAutoScaleNamePlatesNote) {
            if (canvas.notes) {
                for (let note of canvas.notes.placeables) {
                    note.tooltip.scale.set(
                        PinCushion._calculateAutoScale(canvas.scene.dimensions.size, canvas.stage.scale.x),
                    );
                }
            }
        }
    }

    static _calculateAutoScale(sceneDimensionSize, zoomStage) {
        // Taken from Easy Ruler Scale, a mod by Kandashi
        // https://github.com/kandashi/easy-ruler-scale
        const gs = sceneDimensionSize / 100;
        const zs = 1 / zoomStage;
        return Math.max(gs * zs, 0.8);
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

    static _replaceIconSelector(app, html, noteData, explicitImageValue) {
        const root = ensureJquery(html);
        const custom = root.find("input[name='icon.custom']");
        const selected = root.find("select[name='icon.selected']");
        if (custom.length && game.user.can("FILES_BROWSE")) {
            custom.val(explicitImageValue ?? "");
            if (selected.val() === "icons/svg/book.svg" && explicitImageValue && explicitImageValue !== selected.val()) selected.val("");
            const image = document.createElement("img");
            image.className = "pin-cushion-journal-icon";
            const update = () => { image.src = selected.val() || custom.val() || ""; };
            custom.parent().find(".pin-cushion-journal-icon").remove();
            custom.parent().prepend(image);
            custom.on("change", update);
            selected.on("change", update);
            update();
        }
        const pages = root.find("select[name='pageId']");
        if (pages.length) {
            const image = document.createElement("img");
            image.className = "pin-cushion-page-icon";
            const update = () => {
                const src = retrieveFirstImageFromJournalId(root.find("select[name='entryId']").val(), pages.val(), true);
                image.hidden = !src;
                if (src) image.src = src;
            };
            pages.parent().find(".pin-cushion-page-icon").remove();
            pages.parent().prepend(image);
            pages.on("change", update);
            update();
        }
    }

    static _addNoteGM(app, html, noteData) {
        const input = html.find("input[name='text']");
        if (!input.length) return;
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
        textarea.closest(".form-group").before(group);
    }

    /**
     * If the Note has a GM-NOTE on it, then display that as the tooltip instead of the normal text.
     * Foundry < V12
     * @param {function} [wrapped] The wrapped function provided by libWrapper
     * @param {object}   [args]    The normal arguments to Note#drawTooltip
     */
    static _textWithNoteGM(wrapped) {
        // Only override default if flag(CONSTANTS.MODULE_ID,CONSTANTS.FLAGS.PIN_GM_TEXT) is set
        const gmlabel = this.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PIN_GM_TEXT);
        return gmlabel?.length > 0 ? gmlabel : wrapped();
    }

    /**
     * If the Note has a GM-NOTE on it, then display that as the tooltip instead of the normal text.
     * Foundry V12+
     * @param {function} wrapped The wrapped function provided by libWrapper
     * @returns the label for this NoteDocument
     */
    static _labelWithNoteGM(wrapped, ...args) {
        const label = wrapped(...args);
        if (!game.user.isGM || !game.settings.get(CONSTANTS.MODULE_ID, "noteGM")) return label;
        return this.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PIN_GM_TEXT) || label;
    }

    static _addDrawTooltip2(wrapped, ...args) {
        const result = wrapped(...args);
        if (!this.tooltip) return result;
        const flags = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        this.tooltip.position.x -= 5 * (Number(flags.numberWsSuffixOnNameplate) || 0);
        this.tooltip.position.y -= 5 * (Number(flags.numberHsSuffixOnNameplate) || 0);
        return result;
    }

    static _isVisible(wrapped, ...args) {
        const visible = wrapped(...args);
        const flags = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        if (game.user.isGM) return visible;
        if (flags.showOnlyToGM) return false;
        if (!game.settings.get(CONSTANTS.MODULE_ID, "revealedNotes") || !flags.usePinIsRevealed) return visible;
        if (!flags.pinIsRevealed) return false;
        // Retain core preview, level/filter and vision constraints when revealing an otherwise inaccessible pin.
        if (visible || this.isPreview) return visible;
        if (this.hasPreview || this.isFilteredOut) return false;
        if (!canvas.visibility.tokenVision || this.document.global) return true;
        const point = {x: this.document.x, y: this.document.y};
        return canvas.fog.isPointExplored(point) || canvas.visibility.testVisibility(point, {
            tolerance: this.document.iconSize / 4, object: this,
        });
    }

    /** Label effects adapted from More Pin Options (MIT); see THIRD_PARTY_NOTICES.md. */
    static _getTextStyle(wrapped, ...args) {
        const style = wrapped(...args);
        const flags = this.document.flags[CONSTANTS.MODULE_ID] ?? {};
        if (!game.settings.get(CONSTANTS.MODULE_ID, "enableLabelEffects")
            || game.modules.get("more-pin-options")?.active || !flags.labelEffectsEnabled) return style;
        const number = (key, fallback, min, max) => {
            const value = Number(flags[key]);
            return flags[key] !== "" && flags[key] != null && Number.isFinite(value)
                ? Math.min(max, Math.max(min, value)) : fallback;
        };
        const color = key => /^#[0-9a-f]{6}$/i.test(flags[key] ?? "") ? flags[key] : "#000000";
        const stroke = foundry.utils.Color.from(color("labelStrokeColor"));
        style.stroke = `rgba(${stroke.rgb.map(channel => Math.round(channel * 255)).join(",")},${number("labelStrokeAlpha", 1, 0, 1)})`;
        style.strokeThickness = number("labelStrokeThickness", 4, 0, 32);
        style.dropShadow = Boolean(flags.labelShadowEnabled);
        if (style.dropShadow) {
            style.dropShadowColor = color("labelShadowColor");
            style.dropShadowAlpha = number("labelShadowAlpha", 0.8, 0, 1);
            style.dropShadowDistance = number("labelShadowDistance", 4, 0, 64);
            style.dropShadowBlur = number("labelShadowBlur", 2, 0, 32);
            style.dropShadowAngle = number("labelShadowAngle", 45, 0, 360) * Math.PI / 180;
        }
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
            if (flags.hideLabel) this.tooltip.visible = false;
            else if (flags.textAlwaysVisible) this.tooltip.visible = true;
        }
        if (this.controlIcon) {
            const ratio = Number(flags.ratio);
            this.controlIcon.scale.x = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
            const backgroundless = game.settings.get(CONSTANTS.MODULE_ID, "enableBackgroundlessPins") && !flags.hasBackground;
            if (backgroundless && !game.modules.get("more-pin-options")?.active) this.controlIcon.bg.alpha = 0;
            if (game.settings.get(CONSTANTS.MODULE_ID, "revealedNotes") && flags.usePinIsRevealed) {
                const key = game.user.isGM
                    ? (flags.pinIsRevealed ? "revealedNotesTintColorRevealed" : "revealedNotesTintColorNotRevealed")
                    : ((this.page ?? this.entry)?.testUserPermission(game.user, "LIMITED") ? "revealedNotesTintColorLink" : "revealedNotesTintColorNotLink");
                const color = game.settings.get(CONSTANTS.MODULE_ID, key);
                if (color) this.controlIcon.icon.tint = foundry.utils.Color.from(color);
            }
        }
        return result;
    }

    static _noteRefresh(wrapped, ...args) {
        return wrapped(...args);
    }

    static _onDoubleClick(event) {
        if (canvas.activeLayer._hover) {
            return;
        }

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

    //   static async _onSingleClick(event) {
    //     Logger.log(
    //       `Note_onClickLeft: ${event.data.origin.x} ${event.data.origin.y} == ${event.data.global.x} ${event.data.global.y}`
    //     );
    //     // Create a new Note at the cursor position and open the Note configuration window for it.
    //     const noteData = { x: event.data.origin.x, y: event.data.origin.y };
    //     this._createPreview(noteData, { top: event.data.global.y - 20, left: event.data.global.x + 40 });
    //   }

    static _drawControlIconInternal(noteInternal) {
        const flags = noteInternal.document.flags[CONSTANTS.MODULE_ID] ?? {};
        return new foundry.canvas.containers.ControlIcon({
            texture: flags.pinIsTransparent ? CONSTANTS.PATH_TRANSPARENT : noteInternal.document.texture.src,
            size: noteInternal.document.iconSize,
            tint: noteInternal.document.texture.tint ?? 0xffffff,
        });
    }

    static async _noteConfigGetData(wrapped, ...args) {
        const context = await wrapped(...args);
        return PinCushion.pinPlayerDefaultsGetData.call(this, context);
    }

    static _noteConfigGetSubmitData(wrapped, ...args) {
        return PinCushion.pinPlayerDefaultsGetSubmitData.call(this, wrapped(...args));
    }

    static pinPlayerDefaultsGetData(noteData) {
        if (!game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsEnabled") || game.user.isGM) return noteData;
        const original = this.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_ORIGINAL_TEXT);
        if (original !== undefined) noteData.source.text = original;
        if (!this.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PLAYER_PIN_DEFAULTS_IS_DEFAULTED)) {
            const defaults = PinCushion._getPinDefaults();
            foundry.utils.mergeObject(noteData.source, defaults.data);
            foundry.utils.mergeObject(noteData.icon, defaults.icon ?? {});
        }
        return noteData;
    }

    static pinPlayerDefaultsGetSubmitData(data) {
        if (!game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsEnabled") || game.user.isGM) return data;
        const flags = CONSTANTS.FLAGS;
        const name = this.document.getFlag(CONSTANTS.MODULE_ID, flags.PLAYER_PIN_DEFAULTS_CHARACTER_NAME)
            || game.user.character?.name || game.user.name;
        if (game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsAddPlayerName")) {
            data[`flags.${CONSTANTS.MODULE_ID}.${flags.PLAYER_PIN_DEFAULTS_ORIGINAL_TEXT}`] = data.text;
            data[`flags.${CONSTANTS.MODULE_ID}.${flags.PLAYER_PIN_DEFAULTS_CHARACTER_NAME}`] = name;
            data.text = `${data.text ?? ""}\n${name}`;
        }
        data[`flags.${CONSTANTS.MODULE_ID}.${flags.PLAYER_PIN_DEFAULTS_IS_DEFAULTED}`] = true;
        return data;
    }

    static _getPinDefaults() {
        // Grab data from user
        const playerColor = game.user.color;
        const tokenImg = game.user.character?.prototypeToken?.texture.src;

        // Icon (token or default)
        const usePlayerToken =
            game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsPlayerToken") && tokenImg?.length > 0;
        const defaultImage = game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsPinImage");
        let customIcon = null;
        if (usePlayerToken) {
            customIcon = tokenImg;
        } else if (defaultImage?.length > 0) {
            customIcon = defaultImage;
        }
        // Tint
        const usePlayerColorTint = game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsPlayerColorImage");
        let tintIcon = null;
        if (usePlayerColorTint && !usePlayerToken) {
            tintIcon = playerColor;
        }
        // Returned object
        let defaults = {
            data: {
                global: game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsGlobal"),
                iconSize: game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsImageSize"),
                textAnchor: game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsAnchorPoint"),
                textColor: game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsPlayerColorText")
                    ? playerColor
                    : null,
                fontSize: game.settings.get(CONSTANTS.MODULE_ID, "playerPinDefaultsFontSize"),
                texture: {
                    tint: tintIcon,
                },
            },
            icon: {
                selected: customIcon ? "" : null,
                custom: customIcon,
            },
        };

        // Remove nulls & return
        defaults = foundry.utils.flattenObject(defaults);
        defaults = Object.fromEntries(Object.entries(defaults).filter(([_, v]) => v != null));
        defaults = foundry.utils.expandObject(defaults);
        return defaults;
    }

    /**
     * Handles draw control icon
     * @param {*} event
     */
    static _drawControlIcon(wrapped, ...args) {
        const icon = wrapped(...args);
        if (this.document.getFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.PIN_IS_TRANSPARENT)) icon.texture = CONSTANTS.PATH_TRANSPARENT;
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

    static _addJournalThumbnail(app, html) {
        const root = html instanceof HTMLElement ? html : html[0];
        root.querySelectorAll(".pin-cushion-thumbnail").forEach(element => element.remove());
        const setting = game.user.isGM ? "enableJournalThumbnailForGMs" : "enableJournalThumbnailForPlayers";
        if (!game.settings.get(CONSTANTS.MODULE_ID, setting)) return;
        for (const journal of app.collection?.contents ?? []) {
            const row = root.querySelector(`[data-entry-id="${journal.id}"]`);
            const source = retrieveFirstImageFromJournalId(journal.id, undefined, false);
            if (!row || !source) continue;
            const image = document.createElement("img");
            image.className = "pin-cushion-thumbnail sidebar-image journal-entry-image";
            image.src = source.endsWith(".pdf") ? CONSTANTS.PATH_PDF_THUMBNAIL : source;
            image.alt = journal.name;
            image.title = journal.name;
            if (game.settings.get(CONSTANTS.MODULE_ID, "journalThumbnailPosition") === "left") row.prepend(image);
            else row.append(image);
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

    //NOT USED
    // static renderHeadsUpDisplayV1(hud, html, data) {
    //     canvas.hud.PinCushion = new PinCushionHUD();
    //     const hudTemp = document.createElement("template");
    //     hudTemp.id = "pin-cushion-hud";
    //     html.append(hudTemp);
    // }

    /**
     * Note.prototype._onClickLeft and Note.prototype._onClickRight seem to work only on the NoteLayer
     * @href https://github.com/foundryvtt/foundryvtt/issues/8770
     * @param {*} wrapped
     * @param  {...any} args
     * @returns
     */
    static _canControl(wrapped, ...args) {
        if (canvas.activeLayer instanceof foundry.canvas.layers.TokenLayer) {
            Logger.info(`Applied can control override`);
            if (this.isPreview) {
                return false;
            }
            // return this.document.canUserModify(user, "update");
            const enableDragNoteOnTokenLayerIfGM = game.settings.get(
                CONSTANTS.MODULE_ID,
                "enableDragNoteOnTokenLayerIfGM",
            );
            if (enableDragNoteOnTokenLayerIfGM && game.user.isGM) {
                return true;
            }
        }
        let result = wrapped(...args);
        return result;
    }

    // 2024-05-01... work but i don't like...
    // static drawTooltipHandler(wrapped, ...args) {
    //     const note = this;
    //     PinCushionPixiHelpers.drawTooltipPixi(note);
    //     return wrapped(...args);
    // }
}
function ensureJquery(html) {
    // If it's already jQuery, return it
    if (html instanceof jQuery) return html;

    // If it's an HTMLElement, convert it
    if (html instanceof HTMLElement) return $(html);

    // If it's something else, wrap it anyway (fallback)
    return $(html);
}
