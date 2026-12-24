/**
 * Resolve icon frame and background settings and populate the corresponding Foundry controls.
 * @module
 */

import { MODULE_ID as id } from "./constants.js";
import { iconStyleFields } from "./pin-options.js";

const defaults = {
  frameMode: "native",
  frameShape: "rounded",
  framePadding: 0,
  interactionMode: "native",
  interactionPadding: 0,
  frameColor: "#000000",
  frameWidth: 2,
  frameOpacity: 100,
  backgroundMode: "none",
  backgroundColor: "#000000",
  backgroundOpacity: 40,
};
const keys = Object.keys(iconStyleFields);
const layers = ["frame", "background", "interaction"];
const properties = Object.fromEntries(
  layers.map((layer) => [layer, keys.filter((key) => key.startsWith(layer) && !key.endsWith("Mode"))]),
);
const text = (key) => game.i18n.localize(`${id}.IconStyle.${key}`);

/** Normalize stored values before sending them to PIXI or to a form field.
 * @param {string} key - Icon style property.
 * @param {unknown} value - Raw setting or flag.
 */
function normalize(key, value) {
  const field = iconStyleFields[key];
  if (field.type === "color") {
    const color = value?.css ?? value;
    return /^#[a-f\d]{6}$/i.test(color) ? color : defaults[key];
  }
  if (field.type === "choice") return field.choices.includes(value) ? value : defaults[key];
  if (value === "" || value == null || !Number.isFinite(Number(value))) return defaults[key];
  return Math.max(field.min, Math.min(field.max, Math.round(Number(value))));
}

/** Legacy sheets saved unchecked boxes even on unrelated edits. Only an opt-in overrides inheritance.
 * @param {object} flags - Note or scene flags.
 * @param {string} layer - Frame or background.
 */
function mode(flags, layer) {
  const key = layer + "Mode";
  if (iconStyleFields[key].choices.includes(flags[key])) return flags[key];
  if (layer === "frame" && flags.hideBorder) return "none";
  if (layer === "background" && flags.hasBackground) return "native";
  return "inherit";
}

// The same setting applies to every pin. Refresh the cache when world settings change.
let world;

/** Resolve one complete style per layer. Inactive custom values never override the inherited style.
 * @param {object} [scene] - Parent scene, or undefined for the world defaults.
 * @param {object} [flags] - Pin Cushion note flags.
 */
export function iconStyle(scene, flags = {}) {
  world ??= Object.fromEntries(keys.map((key) => [key, normalize(key, game.settings.get(id, key))]));
  const sceneFlags = scene?.flags?.[id] ?? {};
  const result = { ...world };
  for (const layer of layers) {
    for (const source of [flags, sceneFlags]) {
      const selected = mode(source, layer);
      if (selected === "inherit") continue;
      result[layer + "Mode"] = selected;
      for (const key of properties[layer]) result[key] = normalize(key, source[key]);
      break;
    }
  }
  return result;
}

/** Localized caption for an icon choice. */
export function iconChoice(key, value) {
  return text(key === "interactionMode" ? "interaction." + value : value);
}

/** Construct a native field for a setting or document flag.
 * @param {string} key - Icon style property.
 * @param {string} [inherit] - Description of the parent style on a scene or note.
 */
function styleField(key, inherit) {
  const F = foundry.data.fields;
  const field = iconStyleFields[key];
  if (field.type === "choice") {
    const choices = inherit ? { inherit } : {};
    for (const value of field.choices) if (value !== "inherit") choices[value] = iconChoice(key, value);
    return new F.StringField({ required: true, choices });
  }
  if (field.type === "color") return new F.ColorField({ nullable: false, initial: defaults[key] });
  return new F.NumberField({ required: true, nullable: false, integer: true, min: field.min, max: field.max, step: 1 });
}

/** Show only the settings for the selected mode and preserve unused values.
 * @param {HTMLElement} root - Form or container with the style fields.
 * @param {string} prefix - Settings namespace or document flag path.
 */
function bindControls(root, prefix) {
  const field = (key) => root.querySelector(`[name="${prefix}.${key}"]`);
  for (const layer of layers) {
    const select = field(layer + "Mode");
    if (!select || select.dataset.pcStyleBound) continue;
    select.dataset.pcStyleBound = "true";
    const controls = properties[layer].map(field).filter(Boolean);
    const refresh = () => {
      for (const control of controls) {
        const inactive = select.value !== "custom";
        control.closest(".form-group").classList.toggle("pin-cushion-style-inactive", inactive);
        control.disabled = select.disabled || inactive;
      }
    };
    select.addEventListener("change", refresh);
    refresh();
  }
}

/** Register the world style and translate the two previous switches without modifying any documents. */
export function registerIconStyle() {
  const refresh = () => {
    world = undefined;
    canvas.notes?.setAllRenderFlags({ refreshState: true, refreshTooltip: true });
  };
  const initial = { ...defaults };
  for (const [key, layer, enabled] of [
    ["hideBlackPinFrames", "frame", false],
    ["enableBackgroundlessPins", "background", true],
  ]) {
    const modeKey = layer + "Mode";
    const sync = (value) => {
      game.settings.settings.get(`${id}.${modeKey}`).default = value ? "none" : "native";
      refresh();
    };
    game.settings.register(id, key, { scope: "world", config: false, type: Boolean, default: enabled, onChange: sync });
    initial[modeKey] = game.settings.get(id, key) ? "none" : "native";
  }
  for (const key of keys) {
    game.settings.register(id, key, {
      name: `${id}.IconStyle.${key}`,
      hint: `${id}.IconStyle.${key}Hint`,
      scope: "world",
      config: true,
      type: styleField(key),
      default: initial[key],
      onChange: refresh,
    });
  }
  Hooks.on("renderSettingsConfig", (_app, root) => bindControls(root, id));
  Hooks.on("deleteSetting", (setting) => {
    if (setting.key === `${id}.hideBlackPinFrames`)
      game.settings.settings.get(`${id}.frameMode`).default = defaults.frameMode;
    else if (setting.key === `${id}.enableBackgroundlessPins`)
      game.settings.settings.get(`${id}.backgroundMode`).default = defaults.backgroundMode;
    else if (!keys.some((key) => setting.key === `${id}.${key}`)) return;
    refresh();
  });
}

/** Add identical overrides to the scene and note sheets, including each resolved parent mode.
 * @param {object} app - Scene or note sheet application.
 * @param {HTMLElement} root - Sheet part containing the style slot.
 * @param {object} flags - Current document draft.
 */
export function renderIconStyle(app, root, flags) {
  const slot = root.querySelector("[data-pc-icon-style]");
  if (!slot) return;
  const isNote = app.document.documentName === "Note";
  const parent = iconStyle(isNote ? app.document.parent : undefined);
  const prefix = `flags.${id}`;
  for (const key of keys) {
    const layer = layers.find((name) => key.startsWith(name));
    const isMode = key.endsWith("Mode");
    const inherited =
      isMode &&
      game.i18n.format(`${id}.Defaults.${isNote ? "Inherited" : "WorldValue"}`, {
        value: iconChoice(key, parent[key]),
      });
    const field = styleField(key, inherited);
    const value = isMode ? mode(flags, layer) : normalize(key, flags[key] ?? parent[key]);
    const row = field.toFormGroup(
      { label: text(key), hint: text(key + "Hint") },
      {
        id: `${app.id}-pc-${key}`,
        name: `${prefix}.${key}`,
        value,
        disabled: !app.isEditable,
        ...(iconStyleFields[key].type === "number" ? { type: "number" } : {}),
      },
    );
    slot.before(row);
  }
  bindControls(slot.parentElement, prefix);
  slot.remove();
}
