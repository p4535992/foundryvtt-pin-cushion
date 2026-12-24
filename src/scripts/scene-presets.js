/**
 * Store local overrides and transfer versioned styles between worlds.
 * @module
 */
import { MODULE_ID as id } from "./constants.js";
import { initialStyle, worldStyle } from "./appearance.js";
import { iconStyle } from "./icon-style.js";
import {
  appearanceFields,
  iconStyleFields,
  optionChanges,
  record,
  referenceKeys,
  sceneOptions,
} from "./pin-options.js";
import { applyControl, controlFor, styleChoice, styleLabel, tr } from "./style-controls.js";

const library = "scenePresets";
const format = "pin-cushion.scene-style";
const visualKeys = [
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
const geometryKeys = ["frameShape", "framePadding", "interactionMode", "interactionPadding"];
export const transferKeys = [
  ...referenceKeys,
  "visibleDistance",
  "minZoomLevel",
  "maxZoomLevel",
  "PlayerIconState",
  "PlayerIconPath",
];
export const portableKeys = [...visualKeys, ...geometryKeys, ...transferKeys];
const portableFields = Object.fromEntries(
  [...portableKeys, "newPinIcon", "pinZoom"].map((key) => [key, sceneOptions[key]]),
);
const imageKeys = ["newPinIcon", "image", "PlayerIconPath"];

/** Accept only image paths relative to the Foundry data directory.
 * @param {string} path - Foundry asset path.
 */
export function localImage(path) {
  if (typeof path !== "string" || path.length > 2048 || path !== path.trim()) return false;
  try {
    const decoded = decodeURIComponent(path);
    return (
      !/[\\:?#<>"\p{Cc}]|%[a-f\d]{2}/iu.test(decoded) &&
      !decoded.split("/").some((part) => !part.trim() || part === "." || part === "..") &&
      /\.(?:avif|apng|bmp|gif|jpe?g|png|svg|webp)$/i.test(path)
    );
  } catch {
    return false;
  }
}

/** Whether this world offers the scene, note and selection preset tools. */
export function presetsEnabled() {
  return game.settings.get(id, "enablePresets");
}

function showPresetPanels(enabled) {
  // Keep the open forms and their unsaved edits intact.
  for (const panel of document.querySelectorAll(".pc-presets, .pc-pin-palette")) panel.hidden = !enabled;
}

/** Register both libraries even when the GM turns off their controls. */
export function registerPresets() {
  game.settings.register(id, "enablePresets", {
    name: id + ".Styles.enablePresets",
    hint: id + ".Styles.enablePresetsHint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: showPresetPanels,
  });
  Hooks.on("deleteSetting", (setting) => {
    if (setting.key === id + ".enablePresets") showPresetPanels(true);
  });
  for (const key of [library, "pinPresets"])
    game.settings.register(id, key, {
      scope: "world",
      config: false,
      type: Array,
      default: [],
      onChange: () => {
        // A GM can keep both source and destination sheets open.
        for (const select of document.querySelectorAll('[data-pc-library="' + key + '"]'))
          select.dispatchEvent(new Event("pc-library-changed"));
      },
    });
}

/** Check the whole file before presenting or applying any settings.
 * @param {object} file - Parsed JSON document.
 */
export function validatePreset(file) {
  record(file, "preset");
  if (file.format !== format || ![1, 2].includes(file.version) || Object.keys(file).length !== 3)
    throw new TypeError("Unsupported preset format.");
  const style = record(file.style, "style");
  if (
    (file.version === 1 && Object.keys(style).length !== visualKeys.length) ||
    visualKeys.some((key) => !Object.hasOwn(style, key)) ||
    Object.values(style).some((value) => value == null || value === "inherit")
  )
    throw new TypeError("Incomplete style.");
  if (Object.hasOwn(style, "pinZoom")) {
    const zoom = record(style.pinZoom, "zoom");
    if (
      Object.values(zoom).some((value) => value == null) ||
      (zoom.minScale ?? 1) > (zoom.maxScale ?? 1) ||
      (zoom.zoomFloor ?? 0.1) > zoom.zoomCeil
    )
      throw new RangeError("Invalid zoom settings.");
  }
  optionChanges(style, portableFields, "style");
  for (const key of ["newPinIcon", "PlayerIconPath"])
    if (Object.hasOwn(style, key) && !localImage(style[key])) throw new TypeError("Invalid image path.");
  if (style.PlayerIconState && !style.PlayerIconPath) throw new TypeError("Missing player image.");
  if (style.maxZoomLevel > 0 && style.minZoomLevel > style.maxZoomLevel) throw new RangeError("Invalid zoom range.");
  if (typeof style.labelFont !== "string" || style.labelFont.length > 128 || /[<>\\/{};:\p{Cc}]/u.test(style.labelFont))
    throw new TypeError("Invalid font.");
  if (style.labelMinSize > style.labelMaxSize) throw new RangeError("Invalid size bounds.");
  return { ...style };
}

/** Resolve the original world's visual inheritance at export time.
 * @param {object} overrides - Local settings on the source scene.
 * @param {number} gridSize - Source map grid size for automatic preview text.
 */
export function resolvedStyle(overrides, gridSize) {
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
  for (const key of visualKeys) {
    if (Object.hasOwn(appearanceFields, key)) style[key] = overrides[key] ?? worldStyle(key);
    else if (key.startsWith("frame") || key.startsWith("background")) style[key] = base[key];
    else style[key] = overrides[key] ?? base[key];
    if (style[key] === "inherit") style[key] = base[key] ?? worldStyle(key);
  }
  for (const key of geometryKeys) style[key] = base[key];
  for (const key of referenceKeys) {
    const value = overrides[key] ?? worldStyle(key);
    if (overrides[key] != null || value !== initialStyle[key]) style[key] = value;
  }
  // Keep explicit zeroes but avoid clearing limits on the destination for a plain style.
  for (const key of ["visibleDistance", "minZoomLevel", "maxZoomLevel"]) {
    const value = overrides[key] ?? worldStyle(key);
    if (overrides[key] != null || value > 0) style[key] = value;
  }
  if ("minZoomLevel" in style || "maxZoomLevel" in style) {
    style.minZoomLevel ??= 0;
    style.maxZoomLevel ??= 0;
  }
  const enabled = overrides.PlayerIconState ?? worldStyle("PlayerIconState");
  const path = overrides.PlayerIconPath ?? worldStyle("PlayerIconPath");
  if (enabled || overrides.PlayerIconPath || overrides.PlayerIconState != null) {
    if (localImage(path)) style.PlayerIconPath = path;
    if (style.PlayerIconPath || !enabled) style.PlayerIconState = enabled;
  }
  return style;
}

/** Add only scene-specific defaults that can be used on another map.
 * @param {object} overrides - Scene draft or named preset.
 * @param {number} gridSize - Source map grid size.
 */
export function portablePreset(overrides, gridSize) {
  const style = resolvedStyle(overrides, gridSize);
  if (localImage(overrides.newPinIcon)) style.newPinIcon = overrides.newPinIcon;
  if (overrides.pinZoom) {
    style.pinZoom = Object.fromEntries(
      Object.keys(sceneOptions.pinZoom.fields)
        .filter((key) => overrides.pinZoom[key] != null)
        .map((key) => [key, overrides.pinZoom[key]]),
    );
  }
  const file = { format, version: 2, style };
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

/** Resolve the same scene fields for the preview and the editable form.
 * @param {HTMLElement} root - Scene tab.
 * @param {object} preset - Saved local override set or validated portable style.
 */
function sceneValues(root, preset) {
  const values = {};
  const { style, portable } = preset;
  if (portable) validatePreset({ format, version: 2, style });
  else optionChanges(style, sceneOptions, "preset");
  const fallback = {
    noteConfigProfile: "inherit",
    previewMode: "inherit",
    frameMode: "inherit",
    interactionMode: "inherit",
    backgroundMode: "inherit",
    labelScaleMode: "world",
    labelMinSize: 12,
    labelMaxSize: 48,
    lockPinDrag: false,
  };
  for (const key of portable ? Object.keys(style) : Object.keys(sceneOptions)) {
    if (key === "labelsAlwaysVisible") continue;
    if (key === "pinZoom") {
      for (const part of Object.keys(sceneOptions.pinZoom.fields)) {
        if (portable && !Object.hasOwn(style.pinZoom, part)) continue;
        const control = controlFor(root, "pinZoom." + part);
        const fallback = part === "enable" ? false : Number(control.dataset.pcZoomDefault);
        values["pinZoom." + part] = style.pinZoom?.[part] ?? fallback;
      }
      continue;
    }
    const control = controlFor(root, key);
    if (!control) continue;
    if (key === "labelFont" && style[key] && !Object.hasOwn(CONFIG.fontDefinitions, style[key])) continue;
    values[key] = style[key] ?? fallback[key] ?? null;
  }
  return values;
}

/** Fill the scene draft. Foundry's normal Save button commits all changes together. */
function apply(root, preset) {
  for (const [key, value] of Object.entries(sceneValues(root, preset))) {
    const control = controlFor(root, key);
    if (key.startsWith("pinZoom.")) control.dataset.pcPresetZoom = key.slice(8);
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
  if (
    [
      "iconSize",
      "fontIconColor",
      "fontIcon",
      "image",
      "ratio",
      "textOnly",
      "textWidth",
      "textBend",
      "textRotation",
      "labelOffsetX",
      "labelOffsetY",
    ].includes(key)
  )
    return tr(key);
  const scope = Object.hasOwn(iconStyleFields, key) ? "IconStyle" : "Defaults";
  const text = game.i18n.localize(id + "." + scope + "." + key);
  return text.startsWith(id + ".") ? key : text;
}

/** Check imported paths again when applying, so that installing a missing file fixes the saved preset.
 * @param {object} preset - Library entry or validated import.
 */
export async function unavailableImages(preset) {
  if (!preset.portable) return [];
  return missingImages(preset.style, imageKeys);
}

/** Check local assets independently of the field group that uses them.
 * @param {object} values - User supplied asset paths.
 * @param {string[]} fields - Allowed image field names.
 */
export async function missingImages(values, fields) {
  const keys = fields.filter((key) => values[key]);
  const available = await Promise.all(
    keys.map(async (key) => {
      const path = values[key];
      if (!localImage(path)) return false;
      let url;
      try {
        const response = await fetch(path, {
          mode: "same-origin",
          redirect: "error",
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) return false;
        url = URL.createObjectURL(await response.blob());
        const image = new Image();
        image.src = url;
        await image.decode();
        return true;
      } catch {
        return false;
      } finally {
        if (url) URL.revokeObjectURL(url);
      }
    }),
  );
  return keys.filter((_, index) => !available[index]);
}

/** Preview data as text. Never insert an imported value into a template.
 * @param {boolean} pin - Whether the preset belongs to the note library.
 * @param {object} preset - Preset to inspect.
 * @param {string[]} unavailable - Image fields that will be skipped.
 * @param {object} [review] - Resolved public content and missing document references.
 * @param {boolean} [applying] - Offer an independent confirmation to replace content.
 */
function preview(preset, pin, unavailable, review, applying = false) {
  const panel = document.createElement("section");
  panel.className = "pc-preset-review";
  if (review) panel.classList.add("pc-with-content");
  const intro = document.createElement("p");
  intro.textContent = tr(
    pin ? (preset.portable ? "pinPortableHint" : "pinLocalHint") : preset.portable ? "portableHint" : "localHint",
  );
  if (!review) panel.append(intro);
  if (unavailable.length) {
    const warning = document.createElement("p");
    warning.className = "notification warning";
    warning.textContent = tr("missingImage") + " " + unavailable.map((key) => preset.style[key]).join(", ");
    panel.append(warning);
  }
  const missing = preset.style.labelFont && !Object.hasOwn(CONFIG.fontDefinitions, preset.style.labelFont);
  if (missing) {
    const warning = document.createElement("p");
    warning.textContent = tr("missingFont");
    panel.append(warning);
  }
  const list = document.createElement("dl");
  if (review) {
    const message = (text, warning = false) => {
      const row = document.createElement("p");
      if (warning) row.className = "notification warning";
      row.textContent = text;
      panel.append(row);
    };
    if (review.missing.length) {
      const references = review.missing.map((ref) =>
        ref
          .replace(/^(JournalEntry|Scene)\./, (_, type) => game.i18n.localize("DOCUMENT." + type) + " ")
          .replace(".JournalEntryPage.", " / " + game.i18n.localize("DOCUMENT.JournalEntryPage") + " "),
      );
      message([tr("missingLinks"), ...references.map((ref) => "• " + ref)].join("\n"), true);
    }
    if (review.protectedOverlay && applying) message(tr("keepPrivate"));
    if (!applying) message(tr("contentHint"));
    else if (Object.keys(review.values).length) {
      const option = document.createElement("label");
      const check = document.createElement("input");
      check.type = "checkbox";
      check.dataset.pcApplyContent = "";
      option.append(check, " " + tr("applyContent"));
      panel.append(option);
    } else message(tr("onlyStyle"));
    for (const [name, value] of review.rows) {
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      term.textContent = name;
      detail.textContent = value;
      list.append(term, detail);
    }
  }
  const rows = Object.entries(preset.style).flatMap(([key, value]) =>
    key === "pinZoom" ? Object.entries(value).map(([field, v]) => ["pinZoom." + field, v]) : [[key, value]],
  );
  for (const [key, value] of rows) {
    const label = document.createElement("dt");
    label.textContent = title(key);
    const detail = document.createElement("dd");
    if (portableFields[key]?.type === "choice") detail.textContent = styleChoice(key, value);
    else detail.textContent = typeof value === "boolean" ? (value ? "✓" : "✗") : String(value === "" ? "—" : value);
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
  bindPresetLibrary(app, root, {
    library,
    capture: () => ({ portable: false, style: snapshot(root) }),
    encode: (entry) =>
      entry.portable ? { format, version: 2, style: entry.style } : portablePreset(entry.style, app.document.grid.size),
    decode: (file) => ({ portable: true, style: validatePreset(file) }),
    apply: (entry) => apply(root, entry),
    previewStyle: (entry) => sceneValues(root, entry),
    filename: "pin-cushion-style.json",
  });
}

/** Bind the common save, preview, export and import operations to one draft editor.
 * @param {object} app - Foundry sheet.
 * @param {HTMLElement} root - Form containing the preset controls.
 * @param {object} editor - Library key and callbacks for this sheet's data format.
 */
export function bindPresetLibrary(app, root, editor) {
  const section = root.querySelector(".pc-presets");
  const pin = editor.library === "pinPresets";
  if (!game.user.isGM || !app.isEditable) {
    section.remove();
    return;
  }
  section.hidden = !presetsEnabled();
  const canEdit = () => presetsEnabled() && game.user.isGM && app.isEditable;
  const Dialog = foundry.applications.api.DialogV2;
  const select = section.querySelector("[data-pc-library]");
  const feedback = section.querySelector("[data-pc-feedback]");
  const entries = () => game.settings.get(id, editor.library);
  const populate = (selected) => {
    select.replaceChildren(new Option(tr("current"), ""));
    for (const entry of entries())
      select.add(new Option(entry.content ? entry.name + " (" + tr("content") + ")" : entry.name, entry.id));
    select.value = selected ?? "";
    for (const action of ["delete", "apply"])
      section.querySelector('[data-pc-preset="' + action + '"]').disabled = !select.value;
  };
  populate();
  select.dataset.pcLibrary = editor.library;
  for (const event of ["change", "pc-library-changed"]) select.addEventListener(event, () => populate(select.value));
  const confirm = (label, content, render = undefined) =>
    Dialog.confirm({ window: { title: tr(label) }, content, rejectClose: false, defaultYes: false, render });
  const illustration =
    (entry, missing = []) =>
    (_event, dialog) => {
      const panel = dialog.element.querySelector(".pc-preset-review");
      if (!panel) return;
      const style = editor.previewStyle(entry);
      for (const key of missing) delete style[key];
      if (missing.includes("PlayerIconPath")) delete style.PlayerIconState;
      section.dispatchEvent(new CustomEvent("pc-review", { bubbles: true, detail: { panel, style } }));
    };
  const review = (entry) => entry.content && editor.review?.(entry.content);
  const save = async (preset) => {
    const missing = await unavailableImages(preset);
    const name = await Dialog.prompt({
      window: { title: tr(preset.portable ? "import" : "save") },
      ...(preset.content ? { position: { width: 520 } } : {}),
      render: illustration(preset, missing),
      rejectClose: false,
      content:
        "<label>" +
        tr("name") +
        '<input name="name" type="text" required maxlength="64" autocomplete="off"></label>' +
        preview(preset, pin, missing, await review(preset)),
      ok: { label: tr("save"), callback: (_event, button) => button.form.elements.namedItem("name").value.trim() },
    });
    if (!name || !canEdit()) return;
    const existing = entries().find((e) => e.name.toLowerCase() === name.toLowerCase());
    if (existing && (!(await confirm("save", tr("replace"))) || !canEdit())) return;
    const entry = { ...preset, name, id: existing?.id ?? foundry.utils.randomID() };
    await game.settings.set(id, editor.library, [...entries().filter((e) => e.id !== entry.id), entry]);
    populate(entry.id);
    feedback.textContent = tr("saved");
  };
  const run = async (action) => {
    const entry = entries().find((e) => e.id === select.value);
    feedback.textContent = "";
    if (!pin && (action === "save" || (action === "export" && !entry))) {
      for (const el of root.querySelectorAll("input,select"))
        if (!el.checkValidity()) {
          const details = el.closest("details");
          if (details) details.open = true;
          el.reportValidity();
          return;
        }
    }
    if (action === "save") return save(editor.capture());
    if (action === "copy" || action === "paste") {
      feedback.textContent = tr(editor[action]());
      return;
    }
    if (action === "delete") {
      if (!entry || !(await confirm("delete", tr("confirmDelete"))) || !canEdit()) return;
      await game.settings.set(
        id,
        editor.library,
        entries().filter((e) => e.id !== entry.id),
      );
      populate();
      return;
    }
    if (action === "export") {
      const file = editor.encode(entry ?? editor.capture());
      editor.decode(file);
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
      if (blob.size > 32768) throw new RangeError("File too large.");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = editor.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      feedback.textContent = tr(pin ? "pinPortableHint" : "portableHint");
      return;
    }
    if (action === "import") {
      const file = await Dialog.prompt({
        window: { title: tr("import") },
        rejectClose: false,
        content:
          "<p>" +
          tr(pin ? "pinPortableHint" : "portableHint") +
          '</p><input type="file" name="preset" accept=".json,application/json" required>',
        ok: { label: tr("review"), callback: (_event, button) => button.form.elements.preset.files[0] },
      });
      if (!file || !canEdit()) return;
      if (file.size > 32768) throw new RangeError("File too large.");
      return save(editor.decode(JSON.parse(await file.text())));
    }
    if (action === "apply" && entry) {
      const unavailable = await unavailableImages(entry);
      const checked = await review(entry);
      const html = preview(entry, pin, unavailable, checked, true);
      const decision = checked
        ? await Dialog.confirm({
            window: { title: tr("apply") },
            position: { width: 520 },
            content: html,
            render: illustration(entry, unavailable),
            rejectClose: false,
            yes: {
              callback: (_event, button) =>
                button.form.querySelector("[data-pc-apply-content]")?.checked ? "content" : "style",
            },
          })
        : await confirm("apply", html, illustration(entry, unavailable));
      if (!decision) return;
      let content;
      if (decision === "content") {
        const latest = await review(entry);
        if (JSON.stringify(checked) !== JSON.stringify(latest)) {
          feedback.textContent = tr("reviewAgain");
          return;
        }
        content = latest.values;
      }
      const style = { ...entry.style };
      for (const key of unavailable) delete style[key];
      if (unavailable.includes("PlayerIconPath")) delete style.PlayerIconState;
      if (!canEdit()) return;
      await editor.apply({ ...entry, style, content });
    } else if (action === "resetScene" && (await confirm("resetScene", tr("resetHint"))) && canEdit())
      editor.apply({ style: {}, portable: false });
    else return;
    feedback.textContent = tr(pin ? "pinDraft" : "draft");
  };
  section.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-pc-preset]");
    if (!button || !canEdit()) return;
    button.disabled = true;
    try {
      await run(button.dataset.pcPreset);
    } catch (error) {
      feedback.textContent = tr("invalid");
      ui.notifications.error(tr("invalid"));
      console.warn("Pin Cushion | " + editor.library, error);
    } finally {
      button.disabled = false;
      populate(select.value);
    }
  });
}
