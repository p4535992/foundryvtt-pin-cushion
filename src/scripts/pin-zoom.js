/**
 * Manage scene-level zoom, icon scaling, drag locks and note settings.
 * @module
 */

import { renderSceneAppearance } from "./style-controls.js";
import { renderPresets } from "./scene-presets.js";
import { pinStyle, refreshPlayerIcon } from "./appearance.js";
import CONSTANTS from "./constants.js";
import { noteProfiles } from "./note-config-panel.js";
import { renderIconStyle } from "./icon-style.js";
import { sceneScale } from "./note-defaults.js";

const t = (key) => game.i18n.localize(`pin-cushion.PinZoom.${key}`);
const positive = (value, fallback) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback);
// Foundry v14 can leave CONFIG.Canvas.maxZoom unset and derive the limit for each viewport.
const defaultCeiling = (scene) =>
  Math.max(
    0.1,
    Math.round(100 * positive(scene === canvas.scene ? canvas.dimensions?.scale?.max : CONFIG.Canvas.maxZoom, 3)) / 100,
  );

/** Scene settings for zoom-dependent icon scale, note visibility and drag locks. */
export class PinZoom {
  /**
   * Read the scene's saved zoom options.
   * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
   */
  static settings(scene) {
    return scene?.flags?.[CONSTANTS.MODULE_ID]?.pinZoom ?? {};
  }

  /**
   * Resolve the scene drag lock, including the legacy zoom lock flag.
   * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
   */
  static dragLocked(scene) {
    const zoom = this.settings(scene);
    return scene?.getFlag(CONSTANTS.MODULE_ID, "lockPinDrag") ?? Boolean(zoom.enable && zoom.pinLocker);
  }

  /**
   * Calculate the icon scale at the current canvas zoom.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   * @param {number} [zoom] - Canvas or simulated zoom.
   */
  static iconScale(note, zoom = canvas.stage.scale.x) {
    const config = this.settings(note.document.parent);
    if (!config.enable) return 1;
    const floor = positive(config.zoomFloor, 0.1);
    const ceiling = Math.max(floor, positive(config.zoomCeil, defaultCeiling(note.document.parent)));
    const from = positive(config.minScale, 1);
    const to = Math.max(from, positive(config.maxScale, 1));
    const progress =
      ceiling === floor ? Number(zoom >= ceiling) : Math.min(1, Math.max(0, (zoom - floor) / (ceiling - floor)));
    return (from + (to - from) * progress) / zoom;
  }

  /**
   * Check zoom visibility bounds outside the active Map Notes layer.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   */
  static allows(note) {
    if (note.isPreview || note.layer.active || !this.settings(note.document.parent).enable) return true;
    const min = positive(pinStyle(note.document, "minZoomLevel"), 0);
    const max = positive(pinStyle(note.document, "maxZoomLevel"), Infinity);
    return canvas.stage.scale.x >= min && canvas.stage.scale.x <= Math.max(min, max);
  }

  /**
   * Return the scene's configured multiplier for the navigation HUD.
   * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
   */
  static hudScale(scene) {
    const config = this.settings(scene);
    return config.enable ? positive(config.hudScale, 1) : 1;
  }

  /** @param {object} hud - Beneos navigation HUD whose CSS scale should follow the scene. */
  static #scaleBeneosHud(hud) {
    if (!hud?.rendered || !hud.object) return;
    const config = this.settings(hud.object.document.parent);
    if (config.enable) hud.element.style.scale = String(positive(config.hudScale, 1) / canvas.stage.scale.x);
    else hud.element.style.removeProperty("scale");
  }

  /**
   * Populate the Pin Cushion scene tab and initialize its editable defaults.
   * @param {object} app - Foundry application whose document or rendered interface is being updated.
   * @param {HTMLElement} root - Root element of the rendered application.
   */
  static renderSceneConfig(app, root) {
    const profile = root.querySelector('[name="flags.pin-cushion.noteConfigProfile"]');
    if (profile?.options.length === 1) {
      const current = app.document.getFlag(CONSTANTS.MODULE_ID, "noteConfigProfile");
      for (const [value, key] of Object.entries(noteProfiles))
        profile.add(new Option(game.i18n.localize(key), value, false, value === current));
    }
    const group = root.querySelector(".pin-cushion-zoom");
    if (!group || group.querySelector("input")) return;
    this.#sceneDefaults(app, root);
    const config = this.settings(app.document);
    const fields = {};
    for (const [key, fallback] of Object.entries({
      enable: false,
      minScale: 1,
      maxScale: 1,
      zoomFloor: 0.1,
      zoomCeil: defaultCeiling(app.document),
      hudScale: 1,
    })) {
      const field =
        typeof fallback === "boolean"
          ? new foundry.data.fields.BooleanField()
          : new foundry.data.fields.NumberField({ min: 0.01, step: 0.01, required: true });
      const row = field.toFormGroup(
        { label: t(key), hint: t(`${key}Hint`) },
        {
          id: `${app.id}-pin-zoom-${key}`,
          name: `flags.${CONSTANTS.MODULE_ID}.pinZoom.${key}`,
          value: config[key] ?? fallback,
        },
      );
      fields[key] = row.querySelector("input");
      fields[key].dataset.pcZoomDefault = String(fallback);
      group.append(row);
    }
    const refresh = () => {
      for (const [key, input] of Object.entries(fields)) {
        if (key === "enable") continue;
        input.closest(".form-group").hidden = !fields.enable.checked;
        input.disabled = !fields.enable.checked || !app.isEditable;
      }
      for (const [min, max] of [
        ["minScale", "maxScale"],
        ["zoomFloor", "zoomCeil"],
      ])
        fields[max].setCustomValidity(fields[max].valueAsNumber < fields[min].valueAsNumber ? t("RangeError") : "");
    };
    group.addEventListener("input", refresh);
    refresh();
    renderPresets(app, root.querySelector(".pc-scene-tab"));
  }

  /**
   * @param {object} app - Foundry application whose document or rendered interface is being updated.
   * @param {HTMLElement} root - Root element of the rendered application.
   */
  static #sceneDefaults(app, root) {
    const id = CONSTANTS.MODULE_ID;
    const scene = app.document;
    const flags = scene.flags[id] ?? {};
    renderIconStyle(app, root, flags);
    renderSceneAppearance(app, root.querySelector(".pc-scene-tab"), flags);
    const F = foundry.data.fields;
    const tr = (key) => game.i18n.localize(`pin-cushion.Defaults.${key}`);
    const add = (section, key, field, value) => {
      const group = field.toFormGroup(
        { label: tr(key), hint: tr(key + "Hint") },
        {
          id: `${app.id}-pc-${key}`,
          name: `flags.${id}.${key}`,
          value,
          disabled: !app.isEditable,
          ...(field instanceof F.NumberField ? { type: "number" } : {}),
        },
      );
      root.querySelector(`[data-pc-defaults="${section}"]`).append(group);
      return group;
    };
    const select = (section, key, keys, value, inherited) => {
      const choices = Object.fromEntries(keys.map((k) => [k, tr(k)]));
      if (inherited) choices[keys[0]] = game.i18n.format("pin-cushion.Defaults.WorldValue", { value: inherited });
      return add(section, key, new F.StringField({ required: true, choices }), value);
    };
    const number = (min, max) => new F.NumberField({ min, max, integer: true, nullable: true });
    const reveal = (selectGroup, value, groups) => {
      const control = selectGroup.querySelector("select");
      const refresh = () => {
        for (const group of groups) group.hidden = control.value !== value;
      };
      control.addEventListener("change", refresh);
      refresh();
    };
    select(
      "preview",
      "previewMode",
      ["inherit", "show", "hide"],
      flags.previewMode ?? "inherit",
      tr(game.settings.get(id, "enableTooltipByDefault") ? "show" : "hide"),
    );
    add("creation", "newPinIcon", new F.FilePathField({ categories: ["IMAGE"] }), flags.newPinIcon ?? "");
    add("creation", "newPinSize", number(32, undefined), flags.newPinSize ?? null);
    add("interaction", "lockPinDrag", new F.BooleanField(), this.dragLocked(scene));

    {
      const scale = sceneScale(scene);
      const mode = select(
        "label",
        "labelScaleMode",
        ["world", "native", "bounded"],
        scale.mode,
        tr(game.settings.get(id, "enableAutoScaleNamePlatesNote") ? "autoScale" : "native"),
      );
      const min = add("label", "labelMinSize", number(4, 256), scale.min);
      const max = add("label", "labelMaxSize", number(4, 256), scale.max);
      reveal(mode, "bounded", [min, max]);
      const validate = () => {
        const upper = max.querySelector("input");
        upper.setCustomValidity(
          !max.hidden && upper.valueAsNumber < min.querySelector("input").valueAsNumber ? t("RangeError") : "",
        );
      };
      for (const field of [mode, min, max]) field.addEventListener("input", validate);
      mode.addEventListener("change", validate);
    }
  }

  /** Install the scene configuration tab and update the canvas when its settings change. */
  static registerHooks() {
    const sheet = foundry.applications.sheets.SceneConfig;
    const id = CONSTANTS.MODULE_ID;
    sheet.TABS.sheet.tabs.push({ id, label: CONSTANTS.MODULE_TITLE, icon: "fa-solid fa-map-pin" });
    const { footer, ...parts } = sheet.PARTS;
    sheet.PARTS = { ...parts, [id]: { template: `modules/${id}/templates/scene-pins.hbs`, scrollable: [""] }, footer };
    Hooks.on("renderSceneConfig", (app, root) => this.renderSceneConfig(app, root));
    const refresh = () => {
      canvas.notes?.setAllRenderFlags({ refreshState: true, refreshVisibility: true });
      this.#scaleBeneosHud(canvas.hud?.poiTp);
    };
    let lastZoom;
    Hooks.on("canvasPan", (_canvas, { scale }) => {
      if (scale === lastZoom) return;
      lastZoom = scale;
      if (this.settings(canvas.scene).enable) refresh();
    });
    Hooks.on("activateCanvasLayer", () => {
      if (this.settings(canvas.scene).enable) refresh();
    });
    Hooks.on("updateScene", (scene, changes) => {
      if (scene !== canvas.scene || !changes.flags) return;
      refresh();
      const patch = changes.flags[id] ?? {};
      if (
        "-=" + id in changes.flags ||
        ["PlayerIconState", "PlayerIconPath"].some((key) => key in patch || "-=" + key in patch)
      )
        refreshPlayerIcon();
      else if (changes.flags[id]) canvas.notes?.setAllRenderFlags({ refreshTooltip: true });
    });
    Hooks.on("renderPoiTpHUD", (hud) => this.#scaleBeneosHud(hud));
  }
}
