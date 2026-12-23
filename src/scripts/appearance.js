/**
 * Values shared by the world settings, scene sheet and individual map notes.
 * @module
 */
import { MODULE_ID as id } from "./constants.js";

export const nativeStyle = {
  iconTint: "texture.tint",
  labelFont: "fontFamily",
  labelFontSize: "fontSize",
  labelColor: "textColor",
  labelAnchor: "textAnchor",
};

export const initialStyle = {
  iconTint: "#ffffff",
  labelFont: "",
  labelFontSize: 32,
  labelColor: "#ffffff",
  labelAnchor: "bottom",
  labelVisibility: "hover",
  outlineMode: "native",
  labelStrokeColor: "#000000",
  labelStrokeThickness: 4,
  labelStrokeAlpha: 1,
  labelShadowEnabled: false,
  labelShadowColor: "#000000",
  labelShadowAlpha: 0.8,
  labelShadowDistance: 4,
  labelShadowBlur: 2,
  labelShadowAngle: 45,
  referenceCards: true,
  referenceOpen: false,
  referenceButton: true,
  referenceSection: true,
  tooltipPlacement: "se",
  tooltipSmartPlacement: false,
  tooltipColor: "",
  tooltipShowTitle: true,
  tooltipShowDescription: true,
  previewMaxLength: 500,
  overlayPosition: "se",
  overlayBackground: "#171923",
  overlayHideDelay: 300,
  overlayMaxWidth: 400,
  visibleDistance: 0,
  minZoomLevel: 0,
  maxZoomLevel: 0,
  PlayerIconState: false,
  PlayerIconPath: "icons/svg/book.svg",
};

const world = new Map();

/** Invalidate only the shared defaults, leaving document data untouched. */
export function refreshAppearance() {
  world.clear();
  const board = globalThis.canvas;
  if (!board?.ready) return;
  board.notes?.setAllRenderFlags({ refreshState: true, refreshVisibility: true, refreshTooltip: true });
}

/** Refresh prepared player textures when the GM changes the alternative artwork. */
export function refreshPlayerIcon() {
  refreshAppearance();
  if (!globalThis.canvas?.ready || game.user.isGM) return;
  for (const note of canvas.scene.notes) note.reset();
  canvas.notes?.setAllRenderFlags({ redraw: true });
}

/** Read a cached world default.
 * @param {string} key - Style field.
 */
export function worldStyle(key) {
  if (!world.has(key)) {
    const setting = key === "PlayerIconPath" ? "playerIconPathDefault" : key;
    const value = globalThis.game?.settings?.get(id, setting);
    world.set(key, value?.css ?? value ?? initialStyle[key]);
  }
  return world.get(key);
}

/**
 * Read a scene override. The old checkbox meant hover when left unchecked.
 * @param {object} scene - Scene document.
 * @param {string} key - Style field.
 */
export function sceneStyle(scene, key) {
  const flags = scene?.flags?.[id] ?? {};
  const value = flags[key];
  if (value != null && value !== "inherit") return value;
  if (key === "labelVisibility" && value == null && flags.labelsAlwaysVisible) return "always";
  return worldStyle(key);
}

/**
 * A v14 note always has native fields, even when the GM never touched them.
 * Treat the schema defaults as inherited until the GM pins a specific value.
 * @param {object} doc - Note document.
 * @param {string} key - Style field.
 */
export function nativeValue(doc, key) {
  const source = doc._source ?? doc;
  if (key === "labelAnchor")
    return Object.keys(CONST.TEXT_ANCHOR_POINTS)
      .find((name) => CONST.TEXT_ANCHOR_POINTS[name] === source.textAnchor)
      ?.toLowerCase();
  if (key === "iconTint") return source.texture?.tint ?? initialStyle.iconTint;
  return source[nativeStyle[key]];
}

/** Determine whether a pin supplies its own native style.
 * @param {object} doc - Note document.
 * @param {string} key - Style field.
 */
export function nativeOverride(doc, key) {
  const value = nativeValue(doc, key);
  return (
    doc.flags[id]?.nativeOverrides?.[key] === true ||
    (value != null && String(value).toLowerCase() !== initialStyle[key].toString().toLowerCase())
  );
}

/**
 * Resolve a single property without combining the journal content or permissions.
 * @param {object} doc - Note document.
 * @param {string} key - Style field.
 */
export function pinStyle(doc, key) {
  if (Object.hasOwn(nativeStyle, key)) {
    if (nativeOverride(doc, key)) return nativeValue(doc, key);
  } else {
    const value = doc.flags[id]?.[key];
    if (value != null && value !== "inherit") return value;
  }
  return sceneStyle(doc.parent, key);
}

/** Return the player artwork when the feature is enabled.
 * @param {object} doc - Note document.
 */
export function playerIcon(doc) {
  return !game.user.isGM && game.settings.get(id, "playerIconAutoOverride") && pinStyle(doc, "PlayerIconState")
    ? pinStyle(doc, "PlayerIconPath")
    : "";
}
