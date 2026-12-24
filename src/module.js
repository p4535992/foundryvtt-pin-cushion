/**
 * Initialize Pin Cushion and connect its lifecycle, note sheets and canvas events to Foundry.
 * @module
 */

import "./styles/module.scss";
/* ------------------------------------ */
/* Other Hooks							*/
/* ------------------------------------ */
import API from "./scripts/api.js";
import { AdvancedPins } from "./scripts/advanced-pins.js";
import { sceneStyle } from "./scripts/appearance.js";
import { registerReferences } from "./scripts/journals/reference-hooks.js";
import { renderPinPresets } from "./scripts/pin-presets.js";
import { registerLivePreview, mountPreview } from "./scripts/live-preview.js";
import { renderPinPalette } from "./scripts/pin-palette.js";
import { bindPinAppearance, normalizeStyleForm } from "./scripts/style-controls.js";
import { renderIconStyle } from "./scripts/icon-style.js";
import { TextPins } from "./scripts/text-pins.js";
import { PinCategories } from "./scripts/pin-categories.js";
import { notePreviewMode, scenePreview, outlineMode, sceneOutline, scaleMode, sceneScale, shadowEnabled, sceneCreationDefaults } from "./scripts/note-defaults.js";
import { PinZoom } from "./scripts/pin-zoom.js";
import { PinStatus } from "./scripts/pin-status.js";
import { SimpleFog } from "./scripts/simple-fog.js";
import { SceneNavigation } from "./scripts/scene-navigation.js";
import { JournalTools } from "./scripts/journals/journal-tools.js";
import { pageOutline } from "./scripts/journals/page-preview.js";
import { prepareJournalLinkPicker } from "./scripts/journals/link-picker.js";
import { updatePresetLabel } from "./scripts/journals/pin-link.js";
import CONSTANTS from "./scripts/constants.js";
import { retrieveFirstImageFromJournalId } from "./scripts/lib/lib.js";
import { registerSettings } from "./scripts/settings.js";
import { registerNoteKeybindings } from "./scripts/note-keybindings.js";
import { registerSocketHandlers } from "./scripts/socket/handlers.js";
import { moduleSocket } from "./scripts/socket/module-socket.js";
import { registerModuleApi, registerModuleSocket } from "./scripts/module-registry.js";
import { registerPreviewHooks } from "./scripts/preview-controller.js";
import { PinCushion } from "./scripts/applications/pin-cushion.js";
import { getLabelOffsets } from "./scripts/label-offsets.js";
import { prepareFontIconPicker } from "./scripts/font-icons.js";
import { addNoteFieldHint, choosePageArtwork, filterNativeNoteFields, layoutNoteEditor, noteProfile, placeNativeNoteSections, prepareNotePanel, refreshArtworkThumbnail, renderNotePanel } from "./scripts/note-config-panel.js";
import Logger from "./scripts/logger.js";
import { registerHandlebarsHelpers } from "./scripts/handlebars-helpers.js";
Hooks.once("init", () => {
    globalThis.PinCushion = PinCushion;
    registerSettings();
    registerNoteKeybindings();
    PinCategories.registerHooks();
    PinZoom.registerHooks();
    registerLivePreview();
    PinStatus.registerHooks();
    SimpleFog.registerHooks();
    AdvancedPins.registerHooks();
    SceneNavigation.registerHooks();
    JournalTools.registerHooks();
    Hooks.on("dropCanvasData", PinCushion.relinkDroppedJournal);
    Hooks.on("preUpdateNote", updatePresetLabel);
    registerHandlebarsHelpers();
    registerSocketHandlers();
    registerReferences();
    if (!game.modules.get("lib-wrapper")?.active) throw Logger.error("Requires the libWrapper module.");
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.canvas.layers.NotesLayer.prototype._onClickLeft2", PinCushion._onDoubleClick, "OVERRIDE");
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.canvas.layers.NotesLayer.prototype._onDropData", PinCushion._onDropData, "WRAPPER");
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.applications.sheets.journal.JournalEntrySheet.prototype._onDragStart", PinCushion._onJournalHeadingDrag, "WRAPPER");
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.canvas.layers.NotesLayer.prototype.paletteCreateData", function(wrapped) {
        const palette = wrapped();
        const fields = CONFIG.Note.documentClass.schema.fields;
        // The v14 palette supplies schema defaults even before anyone edits it.
        const explicit = {
            iconSize: palette.iconSize === fields.iconSize.getInitialValue() ? undefined : palette.iconSize,
            texture: {src: palette.texture?.src === fields.texture.fields.src.getInitialValue() ? undefined : palette.texture?.src},
        };
        const defaults = sceneCreationDefaults(canvas.scene, explicit);
        return Object.keys(defaults).length ? foundry.utils.mergeObject(palette, defaults, {inplace: false}) : palette;
    }, "WRAPPER");
    Hooks.on("preCreateNote", (doc, data) => {
        const defaults = sceneCreationDefaults(doc.parent, data);
        if (Object.keys(defaults).length) doc.updateSource(defaults);
    });
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.documents.NoteDocument.prototype.prepareData", PinCushion._onPrepareNoteData, "WRAPPER");
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.applications.sheets.NoteConfig.prototype._prepareContext", PinCushion._noteConfigGetData, "WRAPPER");
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.applications.sheets.NoteConfig.prototype._processFormData", PinCushion._noteConfigGetSubmitData, "WRAPPER");
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.documents.NoteDocument.prototype.label", PinCushion._labelWithNoteGM, "WRAPPER");
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.applications.sheets.SceneConfig.prototype._processFormData", function(wrapped, ...args) {
        const data = wrapped(...args);
        normalizeStyleForm(this, data);
        return data;
    }, "WRAPPER");
    const note = "foundry.canvas.placeables.Note.prototype";
    libWrapper.register(CONSTANTS.MODULE_ID, "foundry.canvas.layers.NotesLayer.prototype.controlled", PinCushion._dragSelection, "WRAPPER");
    libWrapper.register(CONSTANTS.MODULE_ID, `${note}._onClickRight`, PinCushion._onClickRight, "MIXED");
    for (const [method, handler] of [
        ["bounds", TextPins.bounds],
        ["center", TextPins.center],
        ["_refreshTooltip", PinCushion._addDrawTooltip2],
        ["_getTextStyle", PinCushion._getTextStyle],
        ["_applyRenderFlags", PinCushion._applyRenderFlags],
        ["_onUpdate", PinCushion._noteUpdate],
        ["isVisible", PinCushion._isVisible],
        ["_drawControlIcon", PinCushion._drawControlIcon],
        ["_canControl", PinCushion._canControl],
        ["_canDrag", PinCushion._canDrag],
        ["_initializeDragLeft", PinCushion._initializeDragLeft],
        ["_canHUD", PinCushion._canHUD],
    ]) libWrapper.register(CONSTANTS.MODULE_ID, `${note}.${method}`, handler, "WRAPPER");
});

Hooks.once("setup", function () {
    registerModuleApi(API);
});

/* ------------------------------------ */
/* When ready							*/
/* ------------------------------------ */

Hooks.once("ready", function () {
    if (!game.modules.get("lib-wrapper")?.active && game.user?.isGM) {
        let word = "install and activate";
        if (game.modules.get("lib-wrapper")) word = "activate";
        throw Logger.error(`Requires the 'libWrapper' module. Please ${word} it.`);
    }
    moduleSocket.activate();
    try {
        registerModuleSocket(moduleSocket);
    } catch (error) {
        // The canonical API remains available if a Foundry build cannot expose the legacy alias safely.
        Logger.warn(`Use api.socket on this Foundry build: ${error.message}`);
    }

});

Hooks.on("renderNotePalette", (app, root) => renderPinPalette(app, root, mountPreview));

/** Extend the v14 form using its draft context; opening or cancelling never updates the document. */
Hooks.on("renderNoteConfig", async (app, html, context) => {
    const root = html instanceof HTMLElement ? html : html[0];
    const body = root.querySelector(".form-body");
    if (!body) return;
    const doc = app.document;
    const profile = noteProfile(doc.parent);
    const compact = profile !== "full";
    filterNativeNoteFields(body, profile);
    const settings = key => game.settings.get(CONSTANTS.MODULE_ID, key);
    const flags = context.source.flags?.[CONSTANTS.MODULE_ID] ?? doc.flags[CONSTANTS.MODULE_ID] ?? {};
    let icon = context.icon.selected || context.icon.custom || context.source.texture.src;
    if (!doc.id && !doc.parent?.getFlag(CONSTANTS.MODULE_ID, "newPinIcon") && settings("showJournalImageByDefault") && !flags.cushionIcon) {
        icon = retrieveFirstImageFromJournalId(doc.entryId, doc.pageId, false) || icon;
    }
    if (!doc.id && !doc.parent?.getFlag(CONSTANTS.MODULE_ID, "newPinIcon") && icon === "icons/svg/book.svg") icon = settings("defaultNoteImageOnCreate") || icon;
    icon = flags.cushionIcon || icon;
    PinCushion._replaceIconSelector(app, root, context, icon);
    if (!compact && settings("noteGM")) PinCushion._addNoteGM(app, root, context);

    body.querySelector(".pin-cushion-anchor")?.remove();
    if (!compact && settings("enableJournalAnchorLink")) {
        const group = document.createElement("div");
        group.className = "form-group pin-cushion-anchor";
        const label = document.createElement("label");
        label.textContent = Logger.i18n("pin-cushion.PageSection");
        const select = document.createElement("select");
        select.name = "flags.anchor.slug";
        const populate = (selected = "") => {
            const page = game.journal.get(root.querySelector('[name="entryId"]').value)?.pages.get(root.querySelector('[name="pageId"]').value);
            select.replaceChildren(new Option("", ""));
            for (const heading of pageOutline(page)?.headings ?? []) {
                if (!page.isOwner && heading.element.closest(".secret:not(.revealed)")) continue;
                select.add(new Option(heading.text, heading.slug, false, heading.slug === selected));
            }
        };
        // Core updates page choices on the same bubbling change; refresh afterwards.
        root.addEventListener("change", event => {
            if (["entryId", "pageId"].includes(event.target.name)) queueMicrotask(populate);
        });
        group.append(label, select);
        addNoteFieldHint(app, group, select, "pageSection");
        root.querySelector('[name="pageId"]').closest(".form-group").after(group);
        populate(context.source.flags?.anchor?.slug ?? doc.flags.anchor?.slug);
    }
    if (!app.isEditable) return;
    prepareJournalLinkPicker(body.closest("form"), PinCushion._addJournalThumbnail);
    const canManage = game.user.isGM;
    const sortGroup = body.querySelector('[name="sort"]')?.closest(".form-group");
    if (canManage && !compact && sortGroup && !sortGroup.querySelector(".pin-cushion-priority")) {
        const hint = document.createElement("p");
        hint.className = "hint pin-cushion-priority";
        hint.textContent = Logger.i18n("pin-cushion.TextPins.PriorityHint");
        sortGroup.append(hint);
    }
    const offset = getLabelOffsets(flags);
    const data = {
        textOnly: false, textWidth: 0, textBend: 0, textRotation: 0,
        ratio: 1, fontIconColor: "#ffffff",
        pinIsRevealed: true, tooltipPlacement: "e", tooltipColor: "",
        tooltipShowTitle: true, tooltipShowDescription: true,
        visibilityMode: "all", overlayPosition: "se", overlayBackground: "#171923",
        overlayHideDelay: 300, labelMinSize: 12, labelMaxSize: 48, visibleDistance: 0,
        labelStrokeColor: "#000000", labelStrokeAlpha: 1, labelStrokeThickness: 4,
        labelShadowColor: "#000000", labelShadowAlpha: 0.8, labelShadowDistance: 4,
        labelShadowBlur: 2, labelShadowAngle: 45,
        ...flags, canManage,
        labelVisibility: AdvancedPins.labelMode(flags, doc.parent),
        previewMode: notePreviewMode(flags),
        outlineMode: outlineMode(flags),
        labelShadowEnabled: shadowEnabled(flags),
        labelScaleMode: scaleMode(flags),
        pinZoomEnabled: PinZoom.settings(doc.parent).enable,
        minZoomLevel: flags.minZoomLevel ?? 0,
        maxZoomLevel: flags.maxZoomLevel ?? 0,
        labelOffsetX: offset.x, labelOffsetY: offset.y,
        labelAnchors: ["TOP", "LEFT", "CENTER", "RIGHT", "BOTTOM"].map(name => ({
            name,
            label: context.textAnchors?.[CONST.TEXT_ANCHOR_POINTS[name]] ?? Logger.i18n(`JOURNAL.Anchor${name[0]}${name.slice(1).toLowerCase()}`),
            selected: context.source.textAnchor === CONST.TEXT_ANCHOR_POINTS[name],
        })),
        playerIconState: flags.PlayerIconState ?? settings("playerIconAutoOverride"),
        playerIconPath: flags.PlayerIconPath ?? settings("playerIconPathDefault"),
        yesUploadFile: game.user.can("FILES_BROWSE"), noUploadFile: !game.user.can("FILES_BROWSE"),
        enablePlayerIcon: settings("playerIconAutoOverride"), enableNoteTintColorLink: settings("revealedNotes"),
        enableNoteGM: settings("noteGM"),
        enableAdvancedPins: settings("enableAdvancedPins"), enableSceneNavigation: settings("enableSceneNavigation") || (game.user.isGM && SceneNavigation.external),
        enableLabelEffects: settings("enableLabelEffects"),
        enableTextPins: settings("enableTextPins"),
        enableTagger: PinCategories.available,
    };
    data.textOnly = data.enableTextPins && Boolean(flags.textOnly);
    data.activeOverlay = data.enableAdvancedPins && data.overlayEnabled;
    const selectHtml = (name, choices, prefix) => {
        const select = document.createElement("select");
        select.name = `flags.${CONSTANTS.MODULE_ID}.${name}`;
        for (const [value, key] of Object.entries(choices)) {
            const option = new Option(Logger.i18n(`${prefix}.${key}`), value);
            if (value === data[name]) option.setAttribute("selected", "");
            select.add(option);
        }
        return select.outerHTML;
    };
    data.tooltipPlacementHtml = selectHtml("tooltipPlacement", {
        "nw-alt": "north-west-alt", nw: "north-west", n: "north", ne: "north-east", "ne-alt": "north-east-alt",
        w: "west", e: "east", "sw-alt": "south-west-alt", sw: "south-west", s: "south", se: "south-east", "se-alt": "south-east-alt",
    }, "pin-cushion.Tooltip.Placement.choices");
    data.tooltipColorHtml = selectHtml("tooltipColor", Object.fromEntries(
        ["", "blue", "dark", "green", "light", "orange", "purple", "red", "yellow"].map(key => [key, key || "default"])
    ), "pin-cushion.Tooltip.Color.choices");
    if (!compact && canManage) {
        data.sceneChoices = game.scenes.filter(scene => SceneNavigation.canView(scene)).map(scene => ({id: scene.id, name: scene.name, selected: data.destinationSceneId === scene.id}));
        data.userChoices = game.users.filter(user => !user.isGM).map(user => ({id: user.id, name: user.name, selected: data.visibleUsers?.includes(user.id)}));
    }
    data.advancedVisibilityModes = Object.fromEntries(["all", "selected", "except"].map(key => [key, `pin-cushion.Advanced.Visibility.${key}`]));
    data.overlayPositions = Object.fromEntries(["n", "s", "e", "w", "ne", "nw", "se", "sw"].map(key => [key, `pin-cushion.Advanced.Position.${key}`]));
    const t = key => game.i18n.localize(`pin-cushion.Defaults.${key}`);
    const inherited = value => game.i18n.format("pin-cushion.Defaults.Inherited", {value});
    const options = keys => Object.fromEntries(keys.map(key => [key, t(key)]));
    const outline = sceneOutline(doc.parent);
    const scale = sceneScale(doc.parent);
    data.scenePreview = scenePreview(doc.parent);
    data.previewModes = {inherit: inherited(t(data.scenePreview ? "show" : "hide")), ...options(["show", "hide"])};
    const sceneLabel = sceneStyle(doc.parent, "labelVisibility");
    data.labelModes = {inherit: inherited(t(sceneLabel)), ...options(["hover", "always", "away", "never"])};
    data.outlineModes = {inherit: inherited(outline.mode === "custom" ? `${outline.color} · ${outline.width} px` : t(outline.mode)), ...options(["native", "none", "custom"])};
    const worldScale = t(settings("enableAutoScaleNamePlatesNote") ? "autoScale" : "native");
    const sceneScaleLabel = scale.mode === "bounded" ? `${scale.min}–${scale.max} px` : scale.mode === "world" ? worldScale : t("native");
    data.scaleModes = {inherit: inherited(sceneScaleLabel), world: game.i18n.format("pin-cushion.Defaults.WorldValue", {value: worldScale}), ...options(["native", "bounded"])};
    // Players edit their own note's appearance. GM-only sharing and management controls stay on GM sheets.
    const layout = !canManage && !compact ? "appearance" : profile;
    const content = await renderNotePanel(layout, data);
    if (!body.isConnected || body.closest("form")?.dataset.pcNoteProfile !== profile) return;
    const panel = document.createElement("fieldset");
    panel.className = "pin-cushion-options";
    panel.innerHTML = content;
    renderIconStyle(app, panel, flags);
    const previousPanel = body.querySelector(".pin-cushion-options");
    placeNativeNoteSections(body, panel, previousPanel);
    const tagSection = panel.querySelector('[data-section="tagger"]');
    if (tagSection) {
        // Tagger's synchronous renderNoteConfig hook creates its editor before our awaited template is ready.
        // On a partial render prefer the new editor; otherwise keep the existing controls and listeners.
        const editors = Array.from(root.querySelectorAll('fieldset.tagger')).filter(editor => editor.querySelector('[name="flags.tagger.tags"]'));
        const editor = editors.findLast(candidate => !previousPanel?.contains(candidate)) ?? editors.at(-1);
        if (editor) {
            const hint = tagSection.querySelector(".hint");
            hint.before(editor);
            hint.id = `${app.id}-tagger-help`;
            const input = editor.querySelector('input[type="text"]');
            if (input) {
                if (!input.hasAttribute("aria-label")) input.setAttribute("aria-label", "Tagger");
                input.setAttribute("aria-describedby", hint.id);
            }
        } else tagSection.remove();
    } else if (previousPanel?.querySelector("fieldset.tagger")) {
        previousPanel.before(previousPanel.querySelector("fieldset.tagger"));
    }
    previousPanel?.remove();
    body.append(panel);
    bindPinAppearance(app, panel, flags);
    prepareNotePanel(app, panel);
    refreshArtworkThumbnail(panel);
    prepareFontIconPicker(panel);
    if (canManage && layout !== "essentials") renderPinPresets(app, flags);
    mountPreview(body, doc);
    const anchorSelect = root.querySelector('select[name="textAnchor"]');
    // Keep the native field for submission and preview; the preset buttons are its visible control.
    const presets = panel.querySelector(".pin-cushion-label-presets");
    if (anchorSelect) anchorSelect.closest(".form-group").hidden = !!presets;
    else if (presets) presets.hidden = true;
    panel.addEventListener("change", event => {
        const field = event.target;
        if (field.name === "flags.pin-cushion.textOnly") {
            for (const button of panel.querySelectorAll("[data-label-anchor]")) button.disabled = field.checked;
            panel.querySelector(".pin-cushion-label-icon-hint").hidden = field.checked;
            panel.querySelector(".pin-cushion-label-text-hint").hidden = !field.checked;
        }
        if (["flags.pin-cushion.showImageExplicitSource", "flags.pin-cushion.PlayerIconPath"].includes(field.name)) {
            const image = field.closest(".form-fields")?.querySelector("img");
            if (image) {
                if (field.value) image.src = field.value;
                else image.removeAttribute("src");
                image.hidden = !field.value;
            }
            if (field.name === "flags.pin-cushion.showImageExplicitSource") {
                const selection = panel.querySelector("[data-page-artwork]");
                if (selection) {
                    selection.value = "";
                    refreshArtworkThumbnail(panel);
                }
            }
        } else if (field.matches("[data-page-artwork]")) refreshArtworkThumbnail(panel);
    });
    panel.addEventListener("click", event => {
        if (event.target.closest("[data-choose-artwork]")) {
            void choosePageArtwork(panel);
            return;
        }
        const positionButton = event.target.closest("[data-label-offset], [data-label-anchor]");
        if (positionButton) {
            const x = panel.querySelector('[name="flags.pin-cushion.labelOffsetX"]');
            const y = panel.querySelector('[name="flags.pin-cushion.labelOffsetY"]');
            const preset = positionButton.dataset.labelAnchor;
            const direction = positionButton.dataset.labelOffset;
            if (preset || direction === "reset") x.value = y.value = "0";
            else {
                const delta = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]}[direction];
                const step = event.shiftKey ? 1 : 5;
                x.value = String(Number(x.value) + delta[0] * step);
                y.value = String(Number(y.value) + delta[1] * step);
            }
            if (preset) {
                anchorSelect.value = String(CONST.TEXT_ANCHOR_POINTS[preset]);
                for (const button of panel.querySelectorAll("[data-label-anchor]"))
                    button.setAttribute("aria-pressed", String(button === positionButton));
            }
            panel.querySelector(".pin-cushion-label-offset-value").textContent = `X: ${x.value} px / Y: ${y.value} px`;
            // One native change event previews both offsets together; the source document stays untouched.
            (preset ? anchorSelect : x).dispatchEvent(new Event("change", {bubbles: true}));
            return;
        }
    });
    layoutNoteEditor(app, body, panel, layout);
});

/**
 * Hook on render HUD
 */
const previews = registerPreviewHooks(API.pinCushion);
API.view.showPreview = previews.show;
API.view.closePreview = previews.close;
Hooks.on("updateNote", (doc, changes) => {
    const flags = changes.flags?.[CONSTANTS.MODULE_ID];
    if (flags && CONSTANTS.FLAGS.SHOW_ONLY_TO_GM in flags) doc.object?.renderFlags.set({refreshVisibility: true});
    if (!doc.text && ("entryId" in changes || "pageId" in changes)) doc.object?.renderFlags.set({refreshTooltip: true});
});

/**
 * Hook on render Journal Directory
 */
Hooks.on("renderJournalDirectory", (app, html, data) => {
    PinCushion._addJournalThumbnail(app, html);
    PinCushion._addJournalDirectoryPages(app, html, data);
});

Hooks.on("renderCompendium", (app, html) => {
    if (app.collection.documentName === "JournalEntry") PinCushion._addJournalThumbnail(app, html);
});
Hooks.on("closeCompendium", app => PinCushion._stopCompendiumThumbnails(app));

// An embedded page can change without Foundry rendering the parent pack window.
/** @param {object} page - Foundry JournalEntryPage document supplying the content. */
function refreshPageThumbnails(page) {
    const pack = page.parent?.compendium;
    if (pack) PinCushion._refreshCompendiumThumbnails([pack]);
}
Hooks.on("updateJournalEntryPage", (page, changes) => {
    if (["src", "type", "sort", "ownership"].some(key => key in changes)) refreshPageThumbnails(page);
});
Hooks.on("deleteJournalEntryPage", page => {
    refreshPageThumbnails(page);
    PinCushion._deleteJournalDirectoryPagesEntry();
});

Hooks.on("createJournalEntryPage", page => {
    refreshPageThumbnails(page);
    PinCushion._createJournalDirectoryPagesEntry();
});

Hooks.on("renderJournalEntrySheet", (app, html) => {
    PinCushion._renderJournalThumbnail(app, html);
    if (!game.settings.get(CONSTANTS.MODULE_ID, "enableJournalAnchorLink")) return;
    // A page-only render rebuilds the heading rows after Foundry bound the sidebar's drag handlers.
    const root = html instanceof HTMLElement ? html : html[0];
    for (const heading of root.querySelectorAll(".toc [data-page-id][draggable=true] [data-anchor]:not([draggable])")) {
        const page = heading.closest("[data-page-id]");
        if (!page.ondragstart) continue;
        heading.draggable = true;
        heading.ondragstart = page.ondragstart;
        heading.ondragend = page.ondragend;
    }
});

Hooks.on("renderSettingsConfig", (_app, html) => {
    const root = html instanceof HTMLElement ? html : html[0];
    for (const suffix of ["Link", "NotLink", "Revealed", "NotRevealed"]) {
        const field = root.querySelector(`input[name="${CONSTANTS.MODULE_ID}.revealedNotesTintColor${suffix}"]`);
        if (!field) continue;
        const picker = document.createElement("input");
        picker.type = "color";
        picker.value = field.value || "#ffffff";
        picker.addEventListener("input", () => { field.value = picker.value; field.dispatchEvent(new Event("change", {bubbles: true})); });
        field.addEventListener("change", () => { if (/^#[0-9a-f]{6}$/i.test(field.value)) picker.value = field.value; });
        field.after(picker);
    }
});

Hooks.on("activateNote", (note, options) => {
    if (game.settings.get(CONSTANTS.MODULE_ID, "enableJournalAnchorLink") && note.document.flags.anchor?.slug) {
        options.anchor = note.document.flags.anchor.slug;
    }
});
