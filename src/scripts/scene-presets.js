/**
 * Local presets remember overrides. Only an explicit set of visual fields can travel between worlds.
 * @module
 */
import { MODULE_ID as id } from "./constants.js";
import { initialStyle, worldStyle } from "./appearance.js";
import { iconStyle } from "./icon-style.js";
import { appearanceFields, iconStyleFields, optionChanges, record, sceneOptions } from "./pin-options.js";
import { applyControl, controlFor, styleLabel, tr } from "./style-controls.js";

const library = "scenePresets";
const format = "pin-cushion.scene-style";
const portableKeys = [
  "frameMode",
  "frameColor",
  "frameWidth",
  "frameOpacity",
  "backgroundMode",
  "backgroundColor",
  "backgroundOpacity",
  "iconTint",
  "labelFont",
  "labelFontSize",
  "labelColor",
  "labelAnchor",
  "labelVisibility",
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
  "labelScaleMode",
  "labelMinSize",
  "labelMaxSize",
  "previewMode",
  "previewFontSize",
  "previewMaxWidth",
  "tooltipPlacement",
  "tooltipSmartPlacement",
  "tooltipColor",
  "tooltipShowTitle",
  "tooltipShowDescription",
  "previewMaxLength",
  "overlayPosition",
  "overlayBackground",
  "overlayMaxWidth",
  "overlayHideDelay",
];
const portableFields = Object.fromEntries(portableKeys.map((key) => [key, sceneOptions[key]]));

/** Register the world library independently of the files that GMs exchange. */
export function registerPresets() {
  game.settings.register(id, library, { scope: "world", config: false, type: Array, default: [] });
}

/** Check the whole file before presenting or applying any settings.
 * @param {object} file - Parsed JSON document.
 */
export function validatePreset(file) {
  record(file, "preset");
  if (file.format !== format || file.version !== 1 || Object.keys(file).length !== 3)
    throw new TypeError("Unsupported preset format.");
  const style = record(file.style, "style");
  if (
    Object.keys(style).length !== portableKeys.length ||
    Object.values(style).some((value) => value == null || value === "inherit")
  )
    throw new TypeError("Incomplete style.");
  optionChanges(style, portableFields, "style");
  if (typeof style.labelFont !== "string" || style.labelFont.length > 128 || /[<>\\/{};:\p{Cc}]/u.test(style.labelFont))
    throw new TypeError("Invalid font.");
  if (style.labelMinSize > style.labelMaxSize) throw new RangeError("Invalid size bounds.");
  return Object.fromEntries(portableKeys.map((key) => [key, style[key]]));
}

/** Resolve the original world's visual inheritance at export time.
 * @param {object} overrides - Local settings on the source scene.
 * @param {number} gridSize - Source map grid size for automatic preview text.
 */
export function portablePreset(overrides, gridSize) {
  const scene = { flags: { [id]: overrides } };
  const base = {
    ...iconStyle(scene),
    labelScaleMode: "world",
    labelMinSize: 12,
    labelMaxSize: 48,
    previewMode: game.settings.get(id, "enableTooltipByDefault") ? "show" : "hide",
    previewFontSize: Math.max(1, Math.round(Number(game.settings.get(id, "fontSize")) || (gridSize || 100) / 5)),
    previewMaxWidth: Math.max(1, Math.round(Number(game.settings.get(id, "maxWidth")) || 400)),
  };
  const style = {};
  for (const key of portableKeys) {
    if (Object.hasOwn(appearanceFields, key)) style[key] = overrides[key] ?? worldStyle(key);
    else if (key.startsWith("frame") || key.startsWith("background")) style[key] = base[key];
    else style[key] = overrides[key] ?? base[key];
    if (style[key] === "inherit") style[key] = base[key] ?? worldStyle(key);
  }
  const file = { format, version: 1, style };
  validatePreset(file);
  return file;
}

/** @param {HTMLElement} root - Scene tab. */
function snapshot(root) {
  const read = (key, field) => {
    const el = controlFor(root, key);
    if (!el || el.dataset.pcInherited === "true") return undefined;
    if (field.type === "boolean") return el.checked;
    if (field.type === "number") return el.value === "" ? undefined : Number(el.value);
    return String(el.value ?? "");
  };
  const style = {};
  for (const [key, field] of Object.entries(sceneOptions)) {
    if (key === "labelsAlwaysVisible") continue;
    if (key === "pinZoom") {
      style[key] = Object.fromEntries(Object.entries(field.fields).map(([k, f]) => [k, read(key + "." + k, f)]));
      continue;
    }
    const control = controlFor(root, key);
    if (Object.hasOwn(iconStyleFields, key) && control?.disabled && !control.dataset.pcPresetValue) continue;
    const value = read(key, field);
    if (value != null && value !== "inherit") style[key] = value;
  }
  optionChanges(style, sceneOptions, "preset");
  return style;
}

/** Fill the draft. Foundry's normal Save button commits all changes together.
 * @param {HTMLElement} root - Scene tab.
 * @param {object} preset - Saved local override set or validated portable style.
 */
function apply(root, preset) {
  const { style, portable } = preset;
  if (portable) validatePreset({ format, version: 1, style });
  else optionChanges(style, sceneOptions, "preset");
  const fallback = {
    noteConfigProfile: "inherit",
    previewMode: "inherit",
    frameMode: "inherit",
    backgroundMode: "inherit",
    labelScaleMode: "world",
    labelMinSize: 12,
    labelMaxSize: 48,
    lockPinDrag: false,
  };
  for (const key of portable ? portableKeys : Object.keys(sceneOptions)) {
    if (key === "labelsAlwaysVisible") continue;
    if (key === "pinZoom") {
      for (const part of Object.keys(sceneOptions.pinZoom.fields)) {
        const control = controlFor(root, "pinZoom." + part);
        const fallback = part === "enable" ? false : Number(control.dataset.pcZoomDefault);
        control.dataset.pcPresetZoom = part;
        applyControl(control, style.pinZoom?.[part] ?? fallback);
      }
      continue;
    }
    const control = controlFor(root, key);
    if (!control) continue;
    if (key === "labelFont" && style[key] && !Object.hasOwn(CONFIG.fontDefinitions, style[key])) continue;
    const value = style[key] ?? fallback[key] ?? null;
    // Inactive frame and background fields are disabled by the sheet. Keep an
    // imported color for the next time a GM switches back to Custom.
    if (Object.hasOwn(iconStyleFields, key)) {
      if (value == null) {
        delete control.dataset.pcPresetValue;
        continue;
      }
      control.dataset.pcPresetValue = key;
    }
    applyControl(control, value);
  }
}

/** @param {string} key - Portable field name. */
function title(key) {
  if (Object.hasOwn(initialStyle, key)) return styleLabel(key);
  const names = {
    previewFontSize: "PreviewSize.Font",
    previewMaxWidth: "PreviewSize.Width",
    noteConfigProfile: "NoteProfiles.Title",
  };
  if (names[key]) return game.i18n.localize(id + "." + names[key]);
  if (key.startsWith("pinZoom.")) return game.i18n.localize(id + ".PinZoom." + key.slice(8));
  const scope = key.startsWith("frame") || key.startsWith("background") ? "IconStyle" : "Defaults";
  const text = game.i18n.localize(id + "." + scope + "." + key);
  return text.startsWith(id + ".") ? key : text;
}

/** Preview data as text. Never insert an imported value into a template.
 * @param {object} preset - Preset to inspect.
 */
function preview(preset) {
  const panel = document.createElement("section");
  panel.className = "pc-preset-review";
  const intro = document.createElement("p");
  intro.textContent = tr(preset.portable ? "portableHint" : "localHint");
  panel.append(intro);
  const missing = preset.style.labelFont && !Object.hasOwn(CONFIG.fontDefinitions, preset.style.labelFont);
  if (missing) {
    const warning = document.createElement("p");
    warning.textContent = tr("missingFont");
    panel.append(warning);
  }
  const list = document.createElement("dl");
  const rows = Object.entries(preset.style).flatMap(([key, value]) =>
    key === "pinZoom" ? Object.entries(value).map(([field, v]) => ["pinZoom." + field, v]) : [[key, value]],
  );
  for (const [key, value] of rows) {
    const label = document.createElement("dt");
    label.textContent = title(key);
    const detail = document.createElement("dd");
    detail.textContent = typeof value === "boolean" ? (value ? "✓" : "✗") : String(value === "" ? "—" : value);
    if (/^#[a-f0-9]{6}$/i.test(String(value))) detail.style.borderInlineStart = "1em solid " + value;
    list.append(label, detail);
  }
  panel.append(list);
  return panel.outerHTML;
}

/** Connect the world library and file operations to the active scene draft.
 * @param {object} app - Foundry scene sheet.
 * @param {HTMLElement} root - Pin Cushion tab.
 */
export function renderPresets(app, root) {
  const section = root.querySelector(".pc-presets");
  if (!game.user.isGM || !app.isEditable) {
    section.remove();
    return;
  }
  const Dialog = foundry.applications.api.DialogV2;
  const select = section.querySelector("[data-pc-library]");
  const feedback = section.querySelector("[data-pc-feedback]");
  const entries = () => game.settings.get(id, library);
  const populate = (selected) => {
    select.replaceChildren(new Option(tr("current"), ""));
    for (const entry of entries()) select.add(new Option(entry.name, entry.id));
    select.value = selected ?? "";
    for (const action of ["delete", "apply"])
      section.querySelector('[data-pc-preset="' + action + '"]').disabled = !select.value;
  };
  populate();
  select.addEventListener("change", () => populate(select.value));
  const confirm = (label, content) =>
    Dialog.confirm({ window: { title: tr(label) }, content, rejectClose: false, defaultYes: false });
  const save = async (preset) => {
    const name = await Dialog.prompt({
      window: { title: tr(preset.portable ? "import" : "save") },
      rejectClose: false,
      content:
        "<label>" +
        tr("name") +
        '<input name="name" type="text" required maxlength="64" autocomplete="off"></label>' +
        preview(preset),
      ok: { label: tr("save"), callback: (_event, button) => button.form.elements.namedItem("name").value.trim() },
    });
    if (!name) return;
    const existing = entries().find((e) => e.name.toLowerCase() === name.toLowerCase());
    if (existing && !(await confirm("save", tr("replace")))) return;
    const entry = { ...preset, name, id: existing?.id ?? foundry.utils.randomID() };
    await game.settings.set(id, library, [...entries().filter((e) => e.id !== entry.id), entry]);
    populate(entry.id);
    feedback.textContent = tr("saved");
  };
  const run = async (action) => {
    const entry = entries().find((e) => e.id === select.value);
    feedback.textContent = "";
    if (action === "save" || (action === "export" && !entry)) {
      for (const el of root.querySelectorAll("input,select"))
        if (!el.checkValidity()) {
          const details = el.closest("details");
          if (details) details.open = true;
          el.reportValidity();
          return;
        }
    }
    if (action === "save") return save({ portable: false, style: snapshot(root) });
    if (action === "delete") {
      if (!entry || !(await confirm("delete", tr("confirmDelete")))) return;
      await game.settings.set(
        id,
        library,
        entries().filter((e) => e.id !== entry.id),
      );
      populate();
      return;
    }
    if (action === "export") {
      const file = entry?.portable
        ? { format, version: 1, style: entry.style }
        : portablePreset(entry?.style ?? snapshot(root), app.document.grid.size);
      validatePreset(file);
      const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "pin-cushion-style.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      feedback.textContent = tr("portableHint");
      return;
    }
    if (action === "import") {
      const file = await Dialog.prompt({
        window: { title: tr("import") },
        rejectClose: false,
        content:
          "<p>" + tr("portableHint") + '</p><input type="file" name="preset" accept=".json,application/json" required>',
        ok: { label: tr("review"), callback: (_event, button) => button.form.elements.preset.files[0] },
      });
      if (!file) return;
      if (file.size > 32768) throw new RangeError("File too large.");
      const style = validatePreset(JSON.parse(await file.text()));
      return save({ portable: true, style });
    }
    if (action === "apply" && entry && (await confirm("apply", preview(entry)))) apply(root, entry);
    else if (action === "resetScene" && (await confirm("resetScene", tr("resetHint"))))
      apply(root, { style: {}, portable: false });
    else return;
    feedback.textContent = tr("draft");
  };
  section.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-pc-preset]");
    if (!button) return;
    button.disabled = true;
    try {
      await run(button.dataset.pcPreset);
    } catch (error) {
      feedback.textContent = tr("invalid");
      ui.notifications.error(tr("invalid"));
      console.warn("Pin Cushion | Scene preset", error);
    } finally {
      button.disabled = false;
      populate(select.value);
    }
  });
}
