/**
 * Common world and scene appearance controls and draft-only inheritance on both document sheets.
 * @module
 */
import { MODULE_ID as id } from "./constants.js";
import { iconChoice } from "./icon-style.js";
import { appearanceFields, iconStyleFields, referenceKeys } from "./pin-options.js";
import {
  nativeStyle,
  nativeOverride,
  initialStyle,
  refreshAppearance,
  refreshPlayerIcon,
  sceneStyle,
  worldStyle,
} from "./appearance.js";

const prefix = "flags." + id + ".";
/** Localize a preset or appearance control. */
export const tr = (key) => game.i18n.localize(id + ".Styles." + key);
const translate = (key) => game.i18n.localize(id + "." + key);

const groups = {
  icon: ["iconTint", "PlayerIconState", "PlayerIconPath"],
  label: ["labelFont", "labelFontSize", "labelColor", "labelAnchor", "labelVisibility"],
  effects: [
    "outlineMode",
    "labelStrokeColor",
    "labelStrokeThickness",
    "labelStrokeAlpha",
    "labelShadowEnabled",
    "labelShadowColor",
    "labelShadowAlpha",
    "labelShadowDistance",
    "labelShadowBlur",
    "labelShadowAngle",
  ],
  preview: [
    "tooltipColor",
    "tooltipPlacement",
    "tooltipSmartPlacement",
    "tooltipShowTitle",
    "tooltipShowDescription",
    "previewMaxLength",
  ],
  reference: referenceKeys,
  overlay: ["overlayPosition", "overlayBackground", "overlayMaxWidth", "overlayHideDelay"],
  visibility: ["minZoomLevel", "maxZoomLevel", "visibleDistance"],
};
const labels = {
  PlayerIconState: "UsePlayerIcon",
  PlayerIconPath: "NoteConfig.PlayerIcon",
  labelVisibility: "Defaults.labelVisibility",
  outlineMode: "Defaults.outlineMode",
  tooltipColor: "Tooltip.Color.title",
  tooltipPlacement: "Tooltip.Placement.title",
  tooltipSmartPlacement: "Tooltip.SmartPlacement.title",
  tooltipShowTitle: "TooltipShowTitle",
  tooltipShowDescription: "TooltipShowDescription",
  previewMaxLength: "Settings.previewMaxLength.Name",
  overlayPosition: "Advanced.OverlayPosition",
  overlayBackground: "Advanced.OverlayBackground",
  overlayMaxWidth: "Advanced.OverlayMaxWidth",
  overlayHideDelay: "Advanced.OverlayHideDelay",
  visibleDistance: "Advanced.Distance",
  minZoomLevel: "PinZoom.minZoomLevel",
  maxZoomLevel: "PinZoom.maxZoomLevel",
};
const directions = [
  "north-west-alt",
  "north-west",
  "north",
  "north-east",
  "north-east-alt",
  "west",
  "east",
  "south-west-alt",
  "south-west",
  "south",
  "south-east",
  "south-east-alt",
];

/** Return the label shared by the style editors and the import preview.
 * @param {string} key - Style property. */
export function styleLabel(key) {
  if (/^label(Shadow|Stroke)/.test(key)) return translate("LabelEffects." + key.slice(5));
  return labels[key] ? translate(labels[key]) : tr(key);
}

/** Use the same localized choice text in a preset preview and on the sheet.
 * @param {string} key - Appearance property.
 * @param {string} value - Stored choice.
 */
export function styleChoice(key, value) {
  if (key === "labelAnchor") return game.i18n.localize("JOURNAL.Anchor" + value[0].toUpperCase() + value.slice(1));
  if (key === "tooltipColor") return translate("Tooltip.Color.choices." + (value || "default"));
  if (key === "tooltipPlacement")
    return translate("Tooltip.Placement.choices." + directions[appearanceFields[key].choices.indexOf(value)]);
  if (key === "overlayPosition") return translate("Advanced.Position." + value);
  if (Object.hasOwn(iconStyleFields, key)) return iconChoice(key, value);
  return translate("Defaults." + value);
}

/** @param {string} key - Style property. */
function fieldFor(key) {
  const F = foundry.data.fields;
  const { type, min, max, integer, choices } = appearanceFields[key];
  const initial = initialStyle[key];
  if (type === "color") return new F.ColorField({ nullable: false, initial });
  if (type === "boolean") return new F.BooleanField({ initial });
  if (type === "number")
    return new F.NumberField({ min, max, integer, step: integer ? 1 : 0.01, initial, nullable: false, required: true });
  if (key === "PlayerIconPath") return new F.FilePathField({ categories: ["IMAGE"] });
  const options = {};
  if (key === "labelFont") {
    options[""] = translate("Defaults.native");
    for (const font of Object.keys(CONFIG.fontDefinitions)) options[font] = font;
  } else for (const value of choices) if (value !== "inherit") options[value] = styleChoice(key, value);
  return new F.StringField({ choices: options, required: true, blank: initial === "", initial });
}

/** Group the style controls in the native settings panel without changing their setting keys. */
export function registerAppearance() {
  for (const key of Object.keys(appearanceFields)) {
    if (["PlayerIconPath", "previewMaxLength", "overlayMaxWidth"].includes(key)) continue;
    game.settings.register(id, key, {
      name: styleLabel(key),
      scope: "world",
      config: true,
      type: fieldFor(key),
      default: initialStyle[key],
      onChange: key === "PlayerIconState" ? refreshPlayerIcon : refreshAppearance,
    });
  }
  Hooks.on("deleteSetting", (setting) => {
    if (!setting.key.startsWith(id + ".")) return;
    const key = setting.key.slice(id.length + 1);
    if (["PlayerIconState", "playerIconAutoOverride", "playerIconPathDefault"].includes(key)) refreshPlayerIcon();
    else if (Object.hasOwn(appearanceFields, key)) refreshAppearance();
  });
  Hooks.on("renderSettingsConfig", (_app, root) => {
    for (const [section, keys] of Object.entries(groups)) {
      const rows = keys
        .map((key) => root.querySelector('[name="' + id + "." + key + '"]')?.closest(".form-group"))
        .filter(Boolean);
      if (!rows.length || rows[0].closest(".pc-style-section")) continue;
      const details = document.createElement("details");
      details.className = "pc-style-section";
      const title = document.createElement("summary");
      title.textContent = tr(section);
      rows[0].before(details);
      details.append(title, ...rows);
    }
    const min = root.querySelector('[name="' + id + '.minZoomLevel"]');
    const max = root.querySelector('[name="' + id + '.maxZoomLevel"]');
    if (min && max) validateZoom(min, max);
  });
}

/** @param {HTMLInputElement} min - Lower limit.
 * @param {HTMLInputElement} max - Upper limit.
 */
function validateZoom(min, max) {
  const check = () =>
    max.setCustomValidity(
      Number(max.value) > 0 && Number(max.value) < Number(min.value) ? translate("PinZoom.RangeError") : "",
    );
  for (const el of [min, max]) el.addEventListener("input", check);
  max.addEventListener("invalid", () => {
    const parent = max.closest("details");
    if (parent) parent.open = true;
  });
  check();
}

/** Find the scene or note input bound to an option.
 * @param {HTMLElement} root - Form containing the control.
 * @param {string} key - Style flag.
 */
export function controlFor(root, key) {
  return root.querySelector('[name="' + prefix + key + '"]');
}

/** Notify the native sheet after a preset changes a field.
 * @param {HTMLInputElement} el - Form control.
 * @param {unknown} value - Value to display.
 */
export function setControl(el, value) {
  if (el.type === "checkbox") el.checked = Boolean(value);
  else el.value = value == null ? "" : String(value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

const bindings = new WeakMap();
// Unrendered fields from a preset belong only to the current compact sheet draft.
export const pendingPinStyles = new WeakMap();

/**
 * Editing a control makes it local. Its link button can follow the parent again.
 * @param {object} app - Foundry sheet.
 * @param {HTMLElement} root - Sheet part.
 * @param {string} key - Appearance property.
 * @param {object} flags - Draft flags.
 */
function bind(app, root, key, flags) {
  const note = app.document.documentName === "Note";
  const native = note && nativeStyle[key];
  const el = native ? root.querySelector('[name="' + native + '"]') : controlFor(root, key);
  if (!el) return;
  const row = el.closest(".form-group");
  if (!row) return;
  const inherited = note ? sceneStyle(app.document.parent, key) : worldStyle(key);
  const external = (value) => (native === "textAnchor" ? CONST.TEXT_ANCHOR_POINTS[value.toUpperCase()] : value);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pc-style-link icon";
  button.disabled = !app.isEditable;
  const local = native ? nativeOverride(app.document, key) : flags[key] != null && flags[key] !== "inherit";
  const setState = (linked) => {
    el.dataset.pcInherited = String(linked);
    button.className = "pc-style-link icon fa-solid " + (linked ? "fa-link" : "fa-link-slash");
    button.setAttribute("aria-pressed", String(linked));
    button.title = tr(linked ? "linked" : "override") + " · " + styleLabel(key);
    button.setAttribute("aria-label", button.title);
  };
  const old = bindings.get(el);
  old?.destroy();
  const controller = new AbortController();
  let syncing = false;
  const edit = () => {
    if (!syncing) setState(false);
  };
  for (const event of ["input", "change"])
    el.addEventListener(event, edit, { capture: true, signal: controller.signal });
  const apply = (value, dispatch = true) => {
    const linked = value == null || value === "inherit";
    const next = external(linked ? inherited : value);
    if (el.type === "checkbox") el.checked = Boolean(next);
    else el.value = String(next);
    setState(linked);
    if (native === "textAnchor") {
      for (const b of root.querySelectorAll("[data-label-anchor]"))
        b.setAttribute("aria-pressed", String(CONST.TEXT_ANCHOR_POINTS[b.dataset.labelAnchor] === next));
    }
    if (dispatch) {
      syncing = true;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      syncing = false;
    }
  };
  const container =
    (native === "textAnchor" && root.querySelector(".pin-cushion-label-presets")) ||
    row.querySelector(".form-fields") ||
    row;
  container.append(button);
  button.addEventListener("click", () => {
    if (el.dataset.pcInherited === "true") setState(false);
    else apply(null);
  });
  bindings.set(el, {
    apply,
    destroy: () => {
      controller.abort();
      button.remove();
    },
  });
  el.dataset.pcStyleKey = key;
  if (local) {
    setState(false);
    return;
  }
  // Foundry pickers emit input and change even for programmatic assignments.
  // Keep the initial inherited value from marking untouched fields in Mass Edit.
  const stop = (event) => event.stopPropagation();
  for (const event of ["input", "change"]) el.addEventListener(event, stop);
  try {
    apply(null, false);
  } finally {
    for (const event of ["input", "change"]) el.removeEventListener(event, stop);
  }
}

/** Update a control and its inheritance link together.
 * @param {HTMLElement} el - Bound control.
 * @param {unknown} value - Override or null to inherit.
 */
export function applyControl(el, value) {
  const binding = bindings.get(el);
  if (binding) binding.apply(value);
  else setControl(el, value);
}

/** Remove inherited properties from submissions so edits never freeze parent styles.
 * @param {object} app - Native sheet.
 * @param {object} data - Expanded form data.
 */
export function normalizeStyleForm(app, data) {
  const flags = data.flags?.[id];
  if (!flags) return;
  const note = app.document.documentName === "Note";
  const old = app.document.flags[id] ?? {};
  for (const el of app.form.querySelectorAll("[data-pc-style-key]")) {
    const key = el.dataset.pcStyleKey;
    const native = note && nativeStyle[key];
    const linked = el.dataset.pcInherited === "true";
    if (native) {
      if (linked)
        foundry.utils.setProperty(
          data,
          native,
          key === "labelAnchor" ? CONST.TEXT_ANCHOR_POINTS.BOTTOM : initialStyle[key],
        );
      if (!linked || old.nativeOverrides?.[key]) (flags.nativeOverrides ??= {})[key] = !linked;
    } else if (linked) {
      if (old[key] != null) flags[key] = null;
      else delete flags[key];
    }
  }
  if (note && game.user.isGM && app.form.querySelector("[data-pc-pin-presets]")) {
    Object.assign(flags, pendingPinStyles.get(app.form));
  }
  if (!note) {
    if ("labelsAlwaysVisible" in flags) flags.labelsAlwaysVisible = flags.labelVisibility === "always";
    for (const el of app.form.querySelectorAll("[data-pc-preset-zoom]:disabled")) {
      if (
        flags.pinZoom &&
        ["minScale", "maxScale", "zoomFloor", "zoomCeil", "hudScale"].includes(el.dataset.pcPresetZoom)
      )
        flags.pinZoom[el.dataset.pcPresetZoom] = Number(el.value);
    }
    for (const el of app.form.querySelectorAll("[data-pc-preset-value]:disabled")) {
      const key = el.dataset.pcPresetValue;
      if (Object.hasOwn(iconStyleFields, key))
        flags[key] = iconStyleFields[key].type === "number" ? Number(el.value) : el.value;
    }
  }
}

/** Add a reset action and per-field inheritance controls to the GM sheet.
 * @param {object} app - Note sheet.
 * @param {HTMLElement} panel - Pin Cushion section.
 * @param {object} flags - Current note flags.
 */
export function bindPinAppearance(app, panel, flags) {
  if (!game.user.isGM || !panel.querySelector('[data-section="icon"]')) return;
  for (const key of Object.keys(appearanceFields)) {
    if (!["labelVisibility", "outlineMode"].includes(key)) bind(app, app.form, key, flags);
  }
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "pc-style-reset";
  reset.textContent = tr("resetPin");
  reset.addEventListener("click", () => {
    pendingPinStyles.delete(app.form);
    for (const el of app.form.querySelectorAll("[data-pc-style-key]")) applyControl(el, null);
    for (const key of [
      "frameMode",
      "interactionMode",
      "backgroundMode",
      "labelVisibility",
      "outlineMode",
      "labelScaleMode",
      "previewMode",
    ]) {
      const el = controlFor(panel, key);
      if (el) setControl(el, "inherit");
    }
    for (const key of ["previewFontSize", "previewMaxWidth"]) {
      const el = controlFor(panel, key);
      if (el) setControl(el, "");
    }
  });
  const actions = panel.querySelector(".pc-note-presets .pc-preset-actions:last-of-type");
  if (actions) actions.append(reset);
  else panel.prepend(reset);
}

/** Render the appearance controls into the corresponding scene sections.
 * @param {object} app - Scene sheet.
 * @param {HTMLElement} root - Scene tab.
 * @param {object} flags - Saved overrides.
 */
export function renderSceneAppearance(app, root, flags) {
  for (const [section, keys] of Object.entries(groups)) {
    const slot = root.querySelector('[data-pc-defaults="' + section + '"]');
    for (const key of keys) {
      const field = fieldFor(key);
      const value = sceneStyle(app.document, key);
      const row = field.toFormGroup(
        { label: styleLabel(key) },
        {
          id: app.id + "-pc-" + key,
          name: prefix + key,
          value,
          disabled: !app.isEditable,
          ...(appearanceFields[key].type === "number" ? { type: "number" } : {}),
        },
      );
      slot.append(row);
      const legacy = key === "labelVisibility" && flags.labelVisibility == null && flags.labelsAlwaysVisible;
      bind(app, root, key, legacy ? { labelVisibility: "always" } : flags);
    }
  }
  const field = (key) => controlFor(root, key);
  const visibility = field("labelVisibility");
  const always = field("labelsAlwaysVisible");
  always.checked = visibility.value === "always";
  always.addEventListener("change", () => applyControl(visibility, always.checked ? "always" : "hover"));
  const refresh = () => {
    always.checked = visibility.value === "always";
    for (const key of groups.effects) {
      if (key.startsWith("labelStroke"))
        field(key).closest(".form-group").hidden = field("outlineMode").value !== "custom";
      if (key.startsWith("labelShadow") && key !== "labelShadowEnabled")
        field(key).closest(".form-group").hidden = !field("labelShadowEnabled").checked;
    }
  };
  root.addEventListener("change", refresh);
  refresh();
  validateZoom(field("minZoomLevel"), field("maxZoomLevel"));
}
