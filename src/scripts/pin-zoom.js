import CONSTANTS from "./constants.js";
import { noteProfiles } from "./note-config-panel.js";

const t = (key) => game.i18n.localize(`pin-cushion.PinZoom.${key}`);
const positive = (value, fallback) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback);
// Foundry v14 can leave CONFIG.Canvas.maxZoom unset and derive the limit for each viewport.
const defaultCeiling = (scene) =>
  Math.max(
    0.1,
    Math.round(100 * positive(scene === canvas.scene ? canvas.dimensions?.scale?.max : CONFIG.Canvas.maxZoom, 3)) / 100,
  );

export class PinZoom {
  static settings(scene) {
    return scene?.flags?.[CONSTANTS.MODULE_ID]?.pinZoom ?? {};
  }

  static iconScale(note) {
    const config = this.settings(note.document.parent);
    if (!config.enable) return 1;
    const zoom = canvas.stage.scale.x;
    const floor = positive(config.zoomFloor, 0.1);
    const ceiling = Math.max(floor, positive(config.zoomCeil, defaultCeiling(note.document.parent)));
    const from = positive(config.minScale, 1);
    const to = Math.max(from, positive(config.maxScale, 1));
    const progress =
      ceiling === floor ? Number(zoom >= ceiling) : Math.min(1, Math.max(0, (zoom - floor) / (ceiling - floor)));
    return (from + (to - from) * progress) / zoom;
  }

  static allows(note) {
    if (note.isPreview || note.layer.active || !this.settings(note.document.parent).enable) return true;
    const flags = note.document.flags[CONSTANTS.MODULE_ID];
    const min = positive(flags?.minZoomLevel, 0);
    const max = positive(flags?.maxZoomLevel, Infinity);
    return canvas.stage.scale.x >= min && canvas.stage.scale.x <= Math.max(min, max);
  }

  static hudScale(scene) {
    const config = this.settings(scene);
    return config.enable ? positive(config.hudScale, 1) : 1;
  }

  static #scaleBeneosHud(hud) {
    if (!hud?.rendered || !hud.object) return;
    const config = this.settings(hud.object.document.parent);
    if (config.enable) hud.element.style.scale = String(positive(config.hudScale, 1) / canvas.stage.scale.x);
    else hud.element.style.removeProperty("scale");
  }

  static renderSceneConfig(app, root) {
    const profile = root.querySelector('[name="flags.pin-cushion.noteConfigProfile"]');
    if (profile?.options.length === 1) {
      const current = app.document.getFlag(CONSTANTS.MODULE_ID, "noteConfigProfile");
      for (const [value, key] of Object.entries(noteProfiles))
        profile.add(new Option(game.i18n.localize(key), value, false, value === current));
    }
    const group = root.querySelector(".pin-cushion-zoom");
    if (!group || group.querySelector("input")) return;
    const config = this.settings(app.document);
    const fields = {};
    for (const [key, fallback] of Object.entries({
      enable: false,
      minScale: 1,
      maxScale: 1,
      zoomFloor: 0.1,
      zoomCeil: defaultCeiling(app.document),
      pinLocker: false,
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
  }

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
      if (scene === canvas.scene && changes.flags) refresh();
    });
    Hooks.on("renderPoiTpHUD", (hud) => this.#scaleBeneosHud(hud));
  }
}
