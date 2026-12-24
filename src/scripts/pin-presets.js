/**
 * Transfer styles and optional public content between editable note drafts. Never serialize a note document.
 * @module
 */
import { applyContent, captureContent, reviewContent, validateContent } from "./pin-content.js";
import { MODULE_ID as id } from "./constants.js";
import { AdvancedPins } from "./advanced-pins.js";
import { nativeStyle, sceneStyle } from "./appearance.js";
import { iconStyle } from "./icon-style.js";
import { getLabelOffsets } from "./label-offsets.js";
import { notePreviewMode, outlineMode, scaleMode } from "./note-defaults.js";
import { noteGroups, optionChanges, pinOptions, record, sceneOptions } from "./pin-options.js";
import {
  bindPresetLibrary,
  localImage,
  portableKeys,
  resolvedStyle,
  transferKeys,
  validatePreset,
} from "./scene-presets.js";
import { applyControl, controlFor, pendingPinStyles } from "./style-controls.js";

const format = "pin-cushion.pin-style";
const pinFields = {
  iconSize: { ...noteGroups.icon.size.type, max: 4096 },
  ratio: pinOptions.ratio,
  fontIconColor: pinOptions.fontIconColor,
  textOnly: pinOptions.textOnly,
  textWidth: pinOptions.textWidth,
  textBend: pinOptions.textBend,
  textRotation: pinOptions.textRotation,
  labelOffsetX: pinOptions.labelOffsetX,
  labelOffsetY: pinOptions.labelOffsetY,
  fontIcon: pinOptions.fontIcon,
};
const common = Object.fromEntries(portableKeys.map((key) => [key, sceneOptions[key]]));
const fields = { ...common, ...pinFields };
const localFields = { ...fields, image: { type: "string" } };
const modes = [
  "frameMode",
  "interactionMode",
  "backgroundMode",
  "outlineMode",
  "labelScaleMode",
  "labelVisibility",
  "previewMode",
];
let copied;

/** Get the last style copied in this browser session. */
export function copiedPinStyle() {
  return copied;
}

/** Reuse the same field mask for the sheet and the palette. Local presets can
 * restore links, while a portable file leaves any omitted fields untouched.
 * @param {object} entry - Saved preset or clipboard entry.
 */
function styleValues({ style, portable }) {
  checkStyle(style, !portable);
  const values = { ...style };
  if (!portable) {
    for (const key of portableKeys) if (!Object.hasOwn(style, key) && !transferKeys.includes(key)) values[key] = null;
  }
  return values;
}

const styleKeys = Object.fromEntries(Object.entries(nativeStyle).map(([name, path]) => [path, name]));
styleKeys["texture.src"] = "image";
const sections = { outline: "effects", shadow: "effects", overlay: "preview" };
const artwork = new Set(["image", "fontIcon", "PlayerIconPath", "PlayerIconState"]);

/** Build a partial pin API specification. A reset only affects inheritable fields.
 * @param {object | null} entry - Preset, or null to restore the scene style.
 * @param {Set<string>} groups - Appearance sections chosen in the palette.
 * @param {string[]} skip - Unavailable resources whose destination values must be preserved.
 */
export function pinStylePatch(entry, groups, skip = []) {
  const values = entry ? styleValues(entry) : Object.fromEntries(portableKeys.map((key) => [key, null]));
  const patch = {};
  for (const [group, bindings] of Object.entries(noteGroups)) {
    for (const [name, field] of Object.entries(bindings)) {
      const key = styleKeys[field.key] ?? field.key;
      const section = artwork.has(key) ? "artwork" : (sections[group] ?? group);
      if (!groups.has(section) || !Object.hasOwn(values, key) || skip.includes(key)) continue;
      if (key === "PlayerIconState" && skip.includes("PlayerIconPath")) continue;
      (patch[group] ??= {})[name] = values[key];
    }
  }
  return patch;
}

/** Reject keys outside the visual schema, even for an entry from the world library.
 * @param {object} style - Flattened pin appearance.
 * @param {boolean} local - Whether paths originate in this world.
 */
function checkStyle(style, local) {
  record(style, "pin style");
  if (Object.values(style).some((v) => v == null || v === "inherit")) throw new TypeError("Invalid pin style.");
  optionChanges(style, localFields, "pin style");
  if (!local && "image" in style && !localImage(style.image)) throw new TypeError("Invalid pin image.");
  if (style.fontIcon != null && (!/^(solid|regular|brands):[a-z0-9-]{1,96}$/.test(style.fontIcon) || "image" in style))
    throw new TypeError("Invalid glyph.");
  if (style.labelMinSize > style.labelMaxSize) throw new RangeError("Invalid label size range.");
}

/** Accept both portable scene styles and pin styles. Extra fields are rejected before showing a preview.
 * @param {object} file - Parsed preset JSON.
 */
export function readPinPreset(file) {
  record(file, "pin preset");
  if (file.format !== format) {
    const style = validatePreset(file);
    // Applying a scene preset to one note must never edit the scene's zoom configuration.
    delete style.pinZoom;
    if (style.newPinIcon) style.image = style.newPinIcon;
    delete style.newPinIcon;
    return { portable: true, style };
  }
  const withContent = file.version === 3;
  if (![1, 2, 3].includes(file.version) || Object.keys(file).length !== (withContent ? 4 : 3))
    throw new TypeError("Unsupported pin preset.");
  const style = record(file.style, "pin style");
  if (file.version === 1 && "image" in style) throw new TypeError("Unsupported pin image.");
  checkStyle(style, false);
  const shared = Object.fromEntries(
    portableKeys.filter((key) => Object.hasOwn(style, key)).map((key) => [key, style[key]]),
  );
  validatePreset({ format: "pin-cushion.scene-style", version: withContent ? 2 : file.version, style: shared });
  return { portable: true, style: { ...style }, ...(withContent ? { content: validateContent(file.content) } : {}) };
}

/** Take a portable snapshot of inherited values using the scene open in this editor.
 * @param {object} entry - Saved pin preset or draft.
 * @param {object} scene - Current scene.
 */
export function exportPinPreset(entry, scene) {
  const { style, portable } = entry;
  checkStyle(style, !portable);
  const flags = scene?.flags?.[id] ?? {};
  const resolved = portable
    ? { ...style }
    : resolvedStyle(
        {
          ...flags,
          labelVisibility: sceneStyle(scene, "labelVisibility"),
          ...style,
          ...iconStyle(scene, style),
        },
        scene?.grid?.size,
      );
  for (const key of Object.keys(pinFields)) if (Object.hasOwn(style, key)) resolved[key] = style[key];
  if (localImage(style.image)) resolved.image = style.image;
  const file = {
    format,
    version: entry.content ? 3 : 2,
    style: resolved,
    ...(entry.content ? { content: validateContent(entry.content) } : {}),
  };
  readPinPreset(file);
  return file;
}

/** @param {HTMLFormElement} form - Native note editor.
 * @param {string} key - Shared or pin-only style field.
 */
function control(form, key) {
  const native = nativeStyle[key] ?? (key === "iconSize" ? "iconSize" : null);
  return native ? form.elements.namedItem(native) : controlFor(form, key);
}

/** @param {HTMLFormElement} form - Editable note sheet.
 * @param {object} doc - Underlying note.
 * @param {object} draft - Current Pin Cushion flags.
 */
function snapshot(form, doc, draft) {
  const flags = { ...draft, ...pendingPinStyles.get(form) };
  const { x, y } = getLabelOffsets(flags);
  const values = {
    ratio: 1,
    textOnly: false,
    textWidth: 0,
    textBend: 0,
    textRotation: 0,
    fontIconColor: "#ffffff",
    ...flags,
    labelOffsetX: x,
    labelOffsetY: y,
    labelVisibility: AdvancedPins.labelMode(flags, doc.parent),
    outlineMode: outlineMode(flags),
    labelScaleMode: scaleMode(flags),
    previewMode: notePreviewMode(flags),
  };
  const style = {};
  for (const [key, field] of Object.entries(fields)) {
    if (key === "fontIcon") continue;
    const input = control(form, key);
    let value = values[key];
    if (input) {
      if (input.disabled || input.dataset.pcInherited === "true") continue;
      if (input.checkValidity && !input.checkValidity()) throw new RangeError("Invalid " + key);
      if (field.type === "boolean") value = input.checked;
      else if (field.type === "number") value = input.value === "" ? undefined : Number(input.value);
      else if (key === "labelAnchor")
        value = Object.keys(CONST.TEXT_ANCHOR_POINTS)
          .find((name) => CONST.TEXT_ANCHOR_POINTS[name] === Number(input.value))
          ?.toLowerCase();
      else value = input.value;
    }
    if (value != null && value !== "inherit") style[key] = value;
  }
  // The full sheet displays fallback bounds even when the scene supplies the scale.
  if (style.labelScaleMode !== "bounded") {
    delete style.labelMinSize;
    delete style.labelMaxSize;
  }
  if (form.querySelector("[data-pc-artwork]").checked) {
    const glyph = controlFor(form, "fontIcon").value;
    const path = form.elements.namedItem("icon.custom")?.value || form.elements.namedItem("icon.selected")?.value;
    if (glyph) style.fontIcon = glyph;
    else if (path) style.image = path;
  }
  checkStyle(style, true);
  return { portable: false, style };
}

/** Apply only the selected visual fields. Store controls absent from compact profiles in this draft.
 * @param {HTMLFormElement} form - Editable note sheet.
 * @param {object} entry - Selected preset.
 */
function apply(form, entry) {
  const style = styleValues(entry);
  const pending = { ...pendingPinStyles.get(form) };
  const updates = [];
  for (const key of Object.keys(fields)) {
    if (key === "fontIcon" || !Object.hasOwn(style, key)) continue;
    const value = style[key] ?? (modes.includes(key) ? "inherit" : null);
    const input = control(form, key);
    if (!input) {
      if (Object.hasOwn(pinOptions, key)) pending[key] = value;
      continue;
    }
    if (key === "labelFont" && value && !Array.from(input.options).some((option) => option.value === value)) continue;
    if (value == null && !input.dataset.pcStyleKey && !["previewFontSize", "previewMaxWidth"].includes(key)) continue;
    updates.push([input, value]);
  }
  pendingPinStyles.set(form, pending);
  if (style.image) {
    const glyph = controlFor(form, "fontIcon");
    if (glyph?.value) updates.push([glyph, ""]);
    updates.push([form.elements.namedItem("icon.custom"), style.image]);
  }
  if (style.fontIcon) updates.push([controlFor(form, "fontIcon"), style.fontIcon]);
  for (const [input, value] of updates) {
    applyControl(input, value);
    // Mass Edit listens to native input events but misses Foundry file pickers.
    if (input.matches("file-picker")) {
      const checkbox = input.closest(".form-group")?.querySelector(".mass-edit-checkbox input");
      if (checkbox && !checkbox.checked) checkbox.click();
    }
  }
  const output = form.querySelector(".pin-cushion-label-offset-value");
  if (output)
    output.textContent =
      "X: " + controlFor(form, "labelOffsetX").value + " px / Y: " + controlFor(form, "labelOffsetY").value + " px";
}

/** Connect the pin library and session copy/paste actions to a non-minimal GM sheet.
 * @param {object} app - Foundry note editor.
 * @param {object} flags - Note draft from the render hook.
 */
export function renderPinPresets(app, flags) {
  const form = app.form;
  if (!form.querySelector("[data-pc-pin-presets]")) return;
  const multiple = () => Boolean(form.querySelector(".mass-edit-checkbox"));
  const include = form.querySelector("[data-pc-content]");
  if (multiple()) include.closest("label").hidden = true;
  include.addEventListener("change", () => {
    form.querySelector("[data-pc-content-hint]").hidden = !include.checked;
  });
  const capture = () => {
    const entry = snapshot(form, app.document, flags);
    if (include.checked && !multiple()) {
      const content = captureContent(form, app.document, flags);
      if (content) entry.content = content;
    }
    return entry;
  };
  const encode = (entry) => exportPinPreset(entry, app.document.parent);
  bindPresetLibrary(app, form, {
    library: "pinPresets",
    filename: "pin-cushion-pin-style.json",
    capture,
    encode,
    decode: readPinPreset,
    previewStyle: styleValues,
    review: (content) =>
      reviewContent(content, controlFor(form, "overlayGMOnly")?.checked ?? flags.overlayGMOnly, multiple()),
    async apply(entry) {
      apply(form, entry);
      if (entry.content && !multiple()) await applyContent(form, entry.content);
    },
    copy() {
      const entry = snapshot(form, app.document, flags);
      const resolved = encode(entry).style;
      if (entry.style.image) resolved.image = entry.style.image;
      copied = { portable: false, style: resolved };
      document.querySelectorAll("[data-pc-batch=paste]").forEach((button) => {
        button.disabled = false;
      });
      return "copied";
    },
    paste() {
      if (!copied) return "empty";
      apply(form, copied);
      return "pinDraft";
    },
  });
}
