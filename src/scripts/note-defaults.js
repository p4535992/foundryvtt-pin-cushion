/**
 * Resolve pin overrides, legacy flags and inherited scene or world defaults.
 * @module
 */

import { sceneStyle } from "./appearance.js";
import CONSTANTS from "./constants.js";

const id = CONSTANTS.MODULE_ID;

/**
 * Resolve the scene's preview setting against the world default.
 * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
 */
export function scenePreview(scene) {
  const mode = scene?.getFlag(id, "previewMode");
  return mode === "show" || (mode !== "hide" && game.settings.get(id, "enableTooltipByDefault"));
}

/**
 * Read the current preview override or translate a legacy boolean flag.
 * @param {Record<string, unknown>} flags - Saved Pin Cushion flags from the note document.
 */
export function notePreviewMode(flags) {
  if (flags.previewMode) return flags.previewMode;
  if (typeof flags.doNotShowJournalPreview === "boolean") return flags.doNotShowJournalPreview ? "hide" : "show";
  return "inherit";
}

/**
 * Determine whether the note inherits or explicitly enables hover previews.
 * @param {object} doc - Foundry NoteDocument whose effective preview setting is being resolved.
 */
export function showsPreview(doc) {
  const mode = notePreviewMode(doc.flags[id] ?? {});
  return mode === "show" || (mode === "inherit" && scenePreview(doc.parent));
}

/**
 * Resolve the outline override, including the legacy effects switch.
 * @param {Record<string, unknown>} flags - Saved Pin Cushion flags from the note document.
 */
export function outlineMode(flags) {
  return (
    flags.outlineMode ??
    (typeof flags.labelEffectsEnabled === "boolean" ? (flags.labelEffectsEnabled ? "custom" : "native") : "inherit")
  );
}

/**
 * Determine whether the label's drop shadow should be rendered.
 * @param {Record<string, unknown>} flags - Saved Pin Cushion flags from the note document.
 */
export function shadowEnabled(flags) {
  return Boolean(flags.labelShadowEnabled && (flags.outlineMode || flags.labelEffectsEnabled));
}

/**
 * Read the scene's default label stroke, color and width.
 * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
 */
export function sceneOutline(scene) {
  return {
    mode: sceneStyle(scene, "outlineMode"),
    color: sceneStyle(scene, "labelStrokeColor"),
    width: sceneStyle(scene, "labelStrokeThickness"),
    alpha: sceneStyle(scene, "labelStrokeAlpha"),
  };
}

/**
 * Translate the current or legacy label scaling override.
 * @param {Record<string, unknown>} flags - Saved Pin Cushion flags from the note document.
 */
export function scaleMode(flags) {
  return (
    flags.labelScaleMode ??
    (typeof flags.labelScaleEnabled === "boolean" ? (flags.labelScaleEnabled ? "bounded" : "world") : "inherit")
  );
}

/**
 * Return the scene's label scaling mode and size bounds.
 * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
 */
export function sceneScale(scene) {
  const flags = scene?.flags?.[id] ?? {};
  return { mode: flags.labelScaleMode ?? "world", min: flags.labelMinSize ?? 12, max: flags.labelMaxSize ?? 48 };
}

/**
 * Apply creation defaults before the sheet edits the draft. Explicit note and palette values win.
 * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
 * @param {object} data - Draft note creation data. Explicit texture and size take precedence.
 */
export function sceneCreationDefaults(scene, data) {
  const flags = scene?.flags?.[id] ?? {};
  const defaults = {};
  if (flags.newPinIcon && !data.texture?.src && !data["texture.src"]) defaults.texture = { src: flags.newPinIcon };
  if (Number.isInteger(flags.newPinSize) && flags.newPinSize >= 32 && data.iconSize == null)
    defaults.iconSize = flags.newPinSize;
  return defaults;
}
