import CONSTANTS from "./constants.js";

const id = CONSTANTS.MODULE_ID;

export function scenePreview(scene) {
  const mode = scene?.getFlag(id, "previewMode");
  return mode === "show" || (mode !== "hide" && game.settings.get(id, "enableTooltipByDefault"));
}

export function notePreviewMode(flags) {
  if (flags.previewMode) return flags.previewMode;
  if (typeof flags.doNotShowJournalPreview === "boolean") return flags.doNotShowJournalPreview ? "hide" : "show";
  return "inherit";
}

export function showsPreview(doc) {
  const mode = notePreviewMode(doc.flags[id] ?? {});
  return mode === "show" || (mode === "inherit" && scenePreview(doc.parent));
}

export function outlineMode(flags) {
  return (
    flags.outlineMode ??
    (typeof flags.labelEffectsEnabled === "boolean" ? (flags.labelEffectsEnabled ? "custom" : "native") : "inherit")
  );
}

export function shadowEnabled(flags) {
  return Boolean(flags.labelShadowEnabled && (flags.outlineMode || flags.labelEffectsEnabled));
}

export function sceneOutline(scene) {
  const flags = scene?.flags?.[id] ?? {};
  return {
    mode: flags.outlineMode ?? "native",
    color: flags.labelStrokeColor ?? "#000000",
    width: flags.labelStrokeThickness ?? 4,
  };
}

export function scaleMode(flags) {
  return (
    flags.labelScaleMode ??
    (typeof flags.labelScaleEnabled === "boolean" ? (flags.labelScaleEnabled ? "bounded" : "world") : "inherit")
  );
}

export function sceneScale(scene) {
  const flags = scene?.flags?.[id] ?? {};
  return { mode: flags.labelScaleMode ?? "world", min: flags.labelMinSize ?? 12, max: flags.labelMaxSize ?? 48 };
}

/** Apply creation defaults before the sheet edits the draft. Explicit note and palette values win. */
export function sceneCreationDefaults(scene, data) {
  const flags = scene?.flags?.[id] ?? {};
  const defaults = {};
  if (flags.newPinIcon && !data.texture?.src && !data["texture.src"]) defaults.texture = { src: flags.newPinIcon };
  if (Number.isInteger(flags.newPinSize) && flags.newPinSize >= 32 && data.iconSize == null)
    defaults.iconSize = flags.newPinSize;
  return defaults;
}
