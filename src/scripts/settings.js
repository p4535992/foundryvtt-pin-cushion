/**
 * Register and reset the module's world and client settings.
 * @module
 */

import { PinCushion } from "./applications/pin-cushion.js";
import CONSTANTS from "./constants.js";
import { noteProfiles } from "./note-config-panel.js";
import { registerPresets } from "./scene-presets.js";
import { registerAppearance } from "./style-controls.js";
import { refreshAppearance,refreshPlayerIcon } from "./appearance.js";
import { registerIconStyle } from "./icon-style.js";

/** Register world and client preferences and the reset menu with Foundry. */
export const registerSettings = function () {
    game.settings.register(CONSTANTS.MODULE_ID, "noteConfigProfile", {
        name: "pin-cushion.NoteProfiles.Title", hint: "pin-cushion.NoteProfiles.WorldHint",
        scope: "world", config: true, type: String, choices: noteProfiles, default: "full",
    });
    for (const key of ["enableSceneNavigation", "enableJournalTools", "enableAdvancedPins", "enableTextPins"]) {
        game.settings.register(CONSTANTS.MODULE_ID, key, {
            name: `pin-cushion.Features.${key}.Name`, hint: `pin-cushion.Features.${key}.Hint`,
            scope: "world", config: true, type: Boolean, default: key === "enableSceneNavigation",
            onChange: () => { for (const note of canvas.notes?.placeables ?? []) note.renderFlags.set({redraw: true}); },
        });
    }
    game.settings.register(CONSTANTS.MODULE_ID, "overlayMaxWidth", {
        onChange: refreshAppearance,
        name: "pin-cushion.Advanced.OverlayMaxWidth", scope: "world", config: true, type: Number,
        default: 400, range: { min: 150, max: 1200, step: 10 },
    });
    game.settings.register(CONSTANTS.MODULE_ID, "enableLabelEffects", {
        name: "pin-cushion.LabelEffects.SettingName",
        hint: "pin-cushion.LabelEffects.SettingHint",
        scope: "world",
        config: true,
        type: Boolean,
        default: false,
        onChange: () => {
            for (const note of canvas.notes?.placeables ?? []) note.renderFlags.set({redraw: true});
        },
    });
    game.settings.registerMenu(CONSTANTS.MODULE_ID, "resetAllSettings", {
        name: `pin-cushion.Settings.reset.Name`,
        label: `pin-cushion.Settings.reset.Label`,
        hint: `pin-cushion.Settings.reset.Hint`,
        icon: "fas fa-coins",
        type: ResetSettingsDialog,
        restricted: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "previewMaxLength", {
        onChange: refreshAppearance,
        name: `pin-cushion.Settings.previewMaxLength.Name`,
        hint: `pin-cushion.Settings.previewMaxLength.Hint`,
        scope: "world",
        type: Number,
        default: 500,
        config: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "previewDelay", {
        name: `pin-cushion.Settings.previewDelay.Name`,
        hint: `pin-cushion.Settings.previewDelay.Hint`,
        scope: "world",
        type: Number,
        default: 500,
        config: true,
        //@ts-ignore
        range: { min: 100, max: 3000, step: 100 }, // bug https://github.com/p4535992/foundryvtt-pin-cushion/issues/18
    });

    game.settings.register(CONSTANTS.MODULE_ID, "defaultJournalPermission", {
        name: `pin-cushion.Settings.defaultJournalPermission.Name`,
        hint: `pin-cushion.Settings.defaultJournalPermission.Hint`,
        scope: "world",
        type: Number,
        choices: Object.entries(CONST.DOCUMENT_OWNERSHIP_LEVELS).reduce((acc, [perm, key]) => {
            acc[key] = `pin-cushion.Settings.defaultJournalPermission.Choices.${perm}`;
            return acc;
        }, {}),
        default: 0,
        config: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "defaultJournalFolder", {
        name: `pin-cushion.Settings.defaultJournalFolder.Name`,
        hint: `pin-cushion.Settings.defaultJournalFolder.Hint`,
        scope: "world",
        type: String,
        choices: {
            none: `pin-cushion.None`,
            perUser: `pin-cushion.PerUser`,
            specificFolder: `pin-cushion.PerSpecificFolder`,
        },
        default: "none",
        config: true,
        onChange: (s) => {
            // Only run check for folder creation for the main GM
            if (s === "perUser" && game.user === game.users.find((u) => u.isGM && u.active)) {
                PinCushion._createFolders();
            }
        },
    });

    game.settings.register(CONSTANTS.MODULE_ID, "defaultNoteImageOnCreate", {
        name: `pin-cushion.Settings.defaultNoteImageOnCreate.Name`,
        hint: `pin-cushion.Settings.defaultNoteImageOnCreate.Hint`,
        scope: "world",
        type: String,
        default: "",
        config: true,
        filePicker: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "specificFolder", {
        name: `pin-cushion.Settings.specificFolder.Name`,
        hint: `pin-cushion.Settings.specificFolder.Hint`,
        scope: "world",
        type: String,
        choices: () => {
            const folders = [...game.journal.folders.contents].sort((a, b) => a.name.localeCompare(b.name));
            const arrObj = { "": "Select a journal folder" };
            for (const folder of folders) arrObj[folder.id] = folder.name;
            return arrObj;
        },
        default: 0,
        config: true,
    });

    registerIconStyle();
    registerAppearance();
    registerPresets();

    game.settings.register(CONSTANTS.MODULE_ID, "showJournalImageByDefault", {
        name: `pin-cushion.Settings.showJournalImageByDefault.Name`,
        hint: `pin-cushion.Settings.showJournalImageByDefault.Hint`,
        scope: "world",
        type: Boolean,
        default: true,
        config: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "enableTooltipByDefault", {
        name: `pin-cushion.Settings.enableTooltipByDefault.Name`,
        hint: `pin-cushion.Settings.enableTooltipByDefault.Hint`,
        scope: "world",
        type: Boolean,
        default: false,
        config: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "enableAutoScaleNamePlatesNote", {
        name: `pin-cushion.Settings.enableAutoScaleNamePlatesNote.Name`,
        hint: `pin-cushion.Settings.enableAutoScaleNamePlatesNote.Hint`,
        scope: "world",
        type: Boolean,
        onChange: () => { if (canvas?.ready) PinCushion.autoScaleNotes(canvas); },
        default: false,
        config: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "enableDragNoteOnTokenLayerIfGM", {
        name: `pin-cushion.Settings.enableDragNoteOnTokenLayerIfGM.Name`,
        hint: `pin-cushion.Settings.enableDragNoteOnTokenLayerIfGM.Hint`,
        scope: "world",
        type: Boolean,
        default: true,
        config: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerIconAutoOverride", {
        onChange: refreshPlayerIcon,
        name: `pin-cushion.Settings.playerIconAutoOverride.Name`,
        hint: `pin-cushion.Settings.playerIconAutoOverride.Hint`,
        scope: "world",
        config: true,
        default: false,
        type: Boolean,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerIconPathDefault", {
        onChange: refreshPlayerIcon,
        name: `pin-cushion.Settings.playerIconPathDefault.Name`,
        hint: `pin-cushion.Settings.playerIconPathDefault.Hint`,
        scope: "world",
        config: true,
        default: "icons/svg/book.svg",
        type: String,
        filePicker: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "noteGM", {
        name: `pin-cushion.Settings.noteGM.Name`,
        hint: `pin-cushion.Settings.noteGM.Hint`,
        scope: "world",
        config: true,
        default: false,
        type: Boolean,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "revealedNotes", {
        name: `pin-cushion.Settings.revealedNotes.Name`,
        hint: `pin-cushion.Settings.revealedNotes.Hint`,
        scope: "world",
        config: true,
        default: false,
        type: Boolean,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "revealedNotesTintColorLink", {
        name: `pin-cushion.Settings.revealedNotesTintColorLink.Name`,
        hint: `pin-cushion.Settings.revealedNotesTintColorLink.Hint`,
        scope: "world",
        type: String,
        default: "#7CFC00",
        config: true,
        onChange: () => {
            if (canvas?.ready) {
                canvas.notes.placeables.forEach((note) => note.draw());
                //for (let note of canvas.notes.objects) note.draw();
            }
        },
    });

    game.settings.register(CONSTANTS.MODULE_ID, "revealedNotesTintColorNotLink", {
        name: `pin-cushion.Settings.revealedNotesTintColorNotLink.Name`,
        hint: `pin-cushion.Settings.revealedNotesTintColorNotLink.Hint`,
        scope: "world",
        type: String,
        default: "#c000c0",
        config: true,
        onChange: () => {
            if (canvas?.ready) {
                canvas.notes.placeables.forEach((note) => note.draw());
                //for (let note of canvas.notes.objects) note.draw();
            }
        },
    });

    game.settings.register(CONSTANTS.MODULE_ID, "revealedNotesTintColorRevealed", {
        name: `pin-cushion.Settings.revealedNotesTintColorRevealed.Name`,
        hint: `pin-cushion.Settings.revealedNotesTintColorRevealed.Hint`,
        scope: "world",
        type: String,
        default: "#ffff00",
        config: true,
        onChange: () => { for (const note of canvas.notes?.placeables ?? []) note.renderFlags.set({redraw: true}); },
    });

    game.settings.register(CONSTANTS.MODULE_ID, "revealedNotesTintColorNotRevealed", {
        name: `pin-cushion.Settings.revealedNotesTintColorNotRevealed.Name`,
        hint: `pin-cushion.Settings.revealedNotesTintColorNotRevealed.Hint`,
        scope: "world",
        type: String,
        default: "#ff0000",
        config: true,
        onChange: () => { for (const note of canvas.notes?.placeables ?? []) note.renderFlags.set({redraw: true}); },
    });

    const refreshJournalThumbnails = () => {
        game.journal?.render();
        PinCushion._refreshCompendiumThumbnails();
    };
    game.settings.register(CONSTANTS.MODULE_ID, "enableCompendiumJournalThumbnails", {
        name: "pin-cushion.CompendiumThumbnails.Name",
        hint: "pin-cushion.CompendiumThumbnails.Hint",
        scope: "world", config: true, type: Boolean, default: true,
        onChange: () => PinCushion._refreshCompendiumThumbnails(),
    });
    game.settings.register(CONSTANTS.MODULE_ID, "enableJournalThumbnailForGMs", {
        name: `pin-cushion.Settings.enableJournalThumbnailForGMs.Name`,
        hint: `pin-cushion.Settings.enableJournalThumbnailForGMs.Hint`,
        scope: "world",
        type: Boolean,
        default: true,
        config: true,
        onChange: refreshJournalThumbnails,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "enableJournalThumbnailForPlayers", {
        name: `pin-cushion.Settings.enableJournalThumbnailForPlayers.Name`,
        hint: `pin-cushion.Settings.enableJournalThumbnailForPlayers.Hint`,
        scope: "world",
        type: Boolean,
        default: true,
        config: true,
        onChange: refreshJournalThumbnails,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "journalThumbnailPosition", {
        name: `pin-cushion.Settings.journalThumbnailPosition.Name`,
        hint: `pin-cushion.Settings.journalThumbnailPosition.Hint`,
        scope: "world",
        config: true,
        default: "right",
        type: String,
        choices: {
            right: "Right",
            left: "Left",
        },
        onChange: refreshJournalThumbnails,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "fontSize", {
        name: `pin-cushion.Settings.fontSize.Name`,
        hint: `pin-cushion.Settings.fontSize.Hint`,
        scope: "world",
        type: String,
        default: "",
        config: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "maxWidth", {
        name: `pin-cushion.Settings.maxWidth.Name`,
        hint: `pin-cushion.Settings.maxWidth.Hint`,
        scope: "world",
        type: Number,
        default: 800,
        config: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "tooltipUseMousePositionForCoordinates", {
        name: `pin-cushion.Settings.tooltipUseMousePositionForCoordinates.Name`,
        hint: `pin-cushion.Settings.tooltipUseMousePositionForCoordinates.Hint`,
        scope: "world",
        config: true,
        default: true,
        type: Boolean,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "personalPreviewDelay", {
        name: "pin-cushion.Defaults.PersonalDelay", hint: "pin-cushion.Defaults.PersonalDelayHint",
        scope: "user", config: true, type: Number, default: 0, range: {min: 0, max: 3000, step: 100},
    });
    game.settings.register(CONSTANTS.MODULE_ID, "personalPreviewAnchor", {
        name: "pin-cushion.Defaults.PersonalAnchor", hint: "pin-cushion.Defaults.PersonalAnchorHint",
        scope: "user", config: true, type: String, default: "inherit",
        choices: {inherit: "pin-cushion.NoteProfiles.Inherit", mouse: "pin-cushion.Defaults.Mouse", pin: "pin-cushion.Defaults.Pin"},
    });

    // DEPRECATED ON V11
    //   game.settings.register(CONSTANTS.MODULE_ID, "oneClickNoteCreation", {
    //     name: `pin-cushion.Settings.oneClickNoteCreation.Name`,
    //     hint: `pin-cushion.Settings.oneClickNoteCreation.Hint`,
    //     scope: "world",
    //     config: true,
    //     default: false,
    //     type: Boolean,
    //   });

    game.settings.register(CONSTANTS.MODULE_ID, "enableJournalAnchorLink", {
        name: `pin-cushion.Settings.enableJournalAnchorLink.Name`,
        hint: `pin-cushion.Settings.enableJournalAnchorLink.Hint`,
        scope: "world",
        config: true,
        default: true,
        type: Boolean,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "enableJournalDirectoryPages", {
        name: `pin-cushion.Settings.enableJournalDirectoryPages.Name`,
        hint: `pin-cushion.Settings.enableJournalDirectoryPages.Hint`,
        scope: "world",
        config: true,
        default: false,
        type: Boolean,
    });

    // ============================================
    // Pin Players Default
    // =============================================

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsEnabled", {
        name: `pin-cushion.Settings.playerPinDefaults.enable.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.enable.Hint`,
        scope: "world",
        config: true,
        default: false,
        type: Boolean,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsGlobal", {
        name: `pin-cushion.Settings.playerPinDefaults.global.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.global.Hint`,
        scope: "world",
        config: true,
        type: Boolean,
        default: true,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsPinImage", {
        name: `pin-cushion.Settings.playerPinDefaults.pinImage.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.pinImage.Hint`,
        scope: "world",
        config: true,
        type: String,
        default: "",
        filePicker: "imagevideo",
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsPlayerColorImage", {
        name: `pin-cushion.Settings.playerPinDefaults.playerColorImage.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.playerColorImage.Hint`,
        scope: "world",
        config: true,
        type: Boolean,
        default: false,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsPlayerToken", {
        name: `pin-cushion.Settings.playerPinDefaults.playerToken.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.playerToken.Hint`,
        scope: "world",
        config: true,
        type: Boolean,
        default: false,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsImageSize", {
        name: `pin-cushion.Settings.playerPinDefaults.imageSize.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.imageSize.Hint`,
        scope: "world",
        config: true,
        type: Number,
        default: 100,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsFontSize", {
        name: `pin-cushion.Settings.playerPinDefaults.fontSize.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.fontSize.Hint`,
        scope: "world",
        config: true,
        type: Number,
        default: 32,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsAnchorPoint", {
        name: `pin-cushion.Settings.playerPinDefaults.anchorPoint.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.anchorPoint.Hint`,
        scope: "world",
        config: true,
        type: Number,
        default: 1,
        choices: {
            0: "Center",
            1: "Bottom",
            2: "Top",
            3: "Left",
            4: "Right",
        },
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsAddPlayerName", {
        name: `pin-cushion.Settings.playerPinDefaults.addPlayerName.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.addPlayerName.Hint`,
        scope: "world",
        config: true,
        type: Boolean,
        default: false,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "playerPinDefaultsPlayerColorText", {
        name: `pin-cushion.Settings.playerPinDefaults.playerColorText.Name`,
        hint: `pin-cushion.Settings.playerPinDefaults.playerColorText.Hint`,
        scope: "world",
        config: true,
        type: Boolean,
        default: false,
    });

    game.settings.register(CONSTANTS.MODULE_ID, "debug", {
        name: `pin-cushion.Settings.debug.Name`,
        hint: `pin-cushion.Settings.debug.Hint`,
        scope: "world",
        config: true,
        type: Boolean,
        default: false,
    });
};
/** Reset Pin Cushion world settings to their registered defaults. */
export async function resetWorldSettings() {
    if (!game.user.isGM) throw new Error("Resetting Pin Cushion world settings requires a GM.");
    const settings = game.settings.storage.get("world").filter(setting =>
        setting.key.startsWith(`${CONSTANTS.MODULE_ID}.`) && !setting.user);
    for (const setting of settings) await setting.delete();
    for (const note of canvas.notes?.placeables ?? []) note.renderFlags.set({redraw:true});
}

class ResetSettingsDialog extends foundry.applications.api.DialogV2 {
    /** @param {object} [options] - Options passed through to Foundry for this operation. */
    constructor(options = {}) {
        super({
            ...options,
            window: { title: game.i18n.localize(`${CONSTANTS.MODULE_ID}.Settings.dialogs.resetSettings.Title`) },
            content: `<p>${game.i18n.localize(`${CONSTANTS.MODULE_ID}.Settings.dialogs.resetSettings.Content`)}</p>`,
            buttons: [
                {
                    action: "confirm",
                    label: game.i18n.localize(`${CONSTANTS.MODULE_ID}.Settings.dialogs.resetSettings.Confirm`),
                    callback: resetWorldSettings,
                },
                {
                    action: "cancel",
                    label: game.i18n.localize(`${CONSTANTS.MODULE_ID}.Settings.dialogs.resetSettings.Cancel`),
                    default: true,
                },
            ],
        });
    }
}
