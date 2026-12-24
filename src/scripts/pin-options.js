/**
 * Map authoring controls to Foundry document fields and validate their values.
 * @module
 */

// Public control names and the corresponding native fields or Pin Cushion flags.
/** @typedef {{type: string, choices?: string[], min?: number, max?: number, integer?: boolean, fields?: Record<string, OptionField>}} OptionField */
/** @typedef {{key: string, type: OptionField, flag: boolean}} NoteBinding */
const bool = { type: "boolean" };
const string = { type: "string" };
const strings = { type: "strings" };
const color = { type: "color" };
const number = (min, max, integer = false) => ({ type: "number", min, max, integer });
const choice = (...choices) => ({ type: "choice", choices });
const preview = choice("inherit", "show", "hide");
const outline = choice("native", "none", "custom");
const scale = choice("world", "native", "bounded");
const labelSize = number(4, 256, true);
const pixels = number(1, undefined, true);

/**
 * Shared validation for the icon styles on notes and scenes.
 * @type {Record<string, OptionField>}
 */
export const iconStyleFields = {
  frameMode: choice("inherit", "native", "none", "custom"),
  frameShape: choice("rounded", "square", "circle", "hexFlat", "hexPoint", "diamond", "ellipse"),
  framePadding: number(0, 100, true),
  frameColor: color,
  frameWidth: number(1, 10, true),
  frameOpacity: number(0, 100, true),
  backgroundMode: choice("inherit", "native", "none", "custom"),
  backgroundColor: color,
  backgroundOpacity: number(0, 100, true),
  interactionMode: choice("inherit", "native", "frame", "custom"),
  interactionPadding: number(0, 100, true),
};

const flag = (key, type) => ({ key, type, flag: true });
const native = (key, type) => ({ key, type, flag: false });

// A single binding drives authoring, export, validation and the public field catalog.
/** @type {Record<string, Record<string, NoteBinding>>} */
export const noteGroups = {
  icon: {
    image: native("texture.src", string),
    tint: native("texture.tint", color),
    size: native("iconSize", number(32, undefined, true)),
    font: flag("fontIcon", string),
    color: flag("fontIconColor", color),
    ratio: flag("ratio", number(1, 10)),
    background: flag("hasBackground", bool),
    transparent: flag("pinIsTransparent", bool),
    hideBorder: flag("hideBorder", bool),
    ...Object.fromEntries(Object.entries(iconStyleFields).map(([key, type]) => [key, flag(key, type)])),
    hideForPlayers: flag("hideIconForPlayers", bool),
    usePlayerImage: flag("PlayerIconState", bool),
    playerImage: flag("PlayerIconPath", string),
  },
  label: {
    text: native("text", string),
    font: native("fontFamily", string),
    size: native("fontSize", number(8, 128, true)),
    color: native("textColor", color),
    anchor: native("textAnchor", choice("top", "bottom", "left", "right", "center")),
    gmText: flag("gmNote", string),
    textOnly: flag("textOnly", bool),
    width: flag("textWidth", number(0, 4000)),
    bend: flag("textBend", number(-2000, 2000)),
    rotation: flag("textRotation", number(-180, 180)),
    offsetX: flag("labelOffsetX", number()),
    offsetY: flag("labelOffsetY", number()),
    visibility: flag("labelVisibility", choice("inherit", "hover", "always", "away", "never")),
    scale: flag("labelScaleMode", choice("inherit", ...scale.choices)),
    minSize: flag("labelMinSize", labelSize),
    maxSize: flag("labelMaxSize", labelSize),
  },
  outline: {
    mode: flag("outlineMode", choice("inherit", ...outline.choices)),
    color: flag("labelStrokeColor", color),
    opacity: flag("labelStrokeAlpha", number(0, 1)),
    width: flag("labelStrokeThickness", number(0, 32)),
  },
  shadow: {
    enabled: flag("labelShadowEnabled", bool),
    color: flag("labelShadowColor", color),
    opacity: flag("labelShadowAlpha", number(0, 1)),
    distance: flag("labelShadowDistance", number(0, 64)),
    blur: flag("labelShadowBlur", number(0, 32)),
    angle: flag("labelShadowAngle", number(0, 360)),
  },
  visibility: {
    global: native("global", bool),
    gmOnly: flag("showOnlyToGM", bool),
    useReveal: flag("usePinIsRevealed", bool),
    revealed: flag("pinIsRevealed", bool),
    mode: flag("visibilityMode", choice("all", "selected", "except")),
    users: flag("visibleUsers", strings),
    distance: flag("visibleDistance", number(0)),
    minZoom: flag("minZoomLevel", number(0)),
    maxZoom: flag("maxZoomLevel", number(0)),
  },
  preview: {
    mode: flag("previewMode", preview),
    showImage: flag("showImage", bool),
    image: flag("showImageExplicitSource", string),
    artwork: flag("previewArtwork", string),
    linkedSection: flag("previewLinkedSection", bool),
    description: flag("tooltipCustomDescription", string),
    textSnippet: flag("previewAsTextSnippet", bool),
    maxLength: flag("previewMaxLength", number(0, 100000, true)),
    placement: flag(
      "tooltipPlacement",
      choice("nw-alt", "nw", "n", "ne", "ne-alt", "w", "e", "sw-alt", "sw", "s", "se", "se-alt"),
    ),
    smartPlacement: flag("tooltipSmartPlacement", bool),
    fontSize: flag("previewFontSize", pixels),
    maxWidth: flag("previewMaxWidth", pixels),
    showTitle: flag("tooltipShowTitle", bool),
    preferLabel: flag("tooltipPreferNoteLabel", bool),
    showDescription: flag("tooltipShowDescription", bool),
    theme: flag("tooltipColor", choice("", "blue", "dark", "green", "light", "orange", "purple", "red", "yellow")),
    forceClose: flag("tooltipForceRemove", bool),
  },
  overlay: {
    enabled: flag("overlayEnabled", bool),
    gmOnly: flag("overlayGMOnly", bool),
    page: flag("overlayPage", string),
    html: flag("overlayHtml", string),
    image: flag("overlayImage", string),
    position: flag("overlayPosition", choice("n", "s", "e", "w", "ne", "nw", "se", "sw")),
    background: flag("overlayBackground", color),
    hideDelay: flag("overlayHideDelay", number(0, 5000)),
    maxWidth: flag("overlayMaxWidth", number(150, 1200, true)),
  },
  reference: {
    enabled: flag("referenceCards", bool),
    openOnActivate: flag("referenceOpen", bool),
    previewButton: flag("referenceButton", bool),
    linkedSection: flag("referenceSection", bool),
  },
  navigation: {
    destination: flag("destinationSceneId", string),
  },
};

/** @type {Record<string, OptionField>} */
export const pinOptions = Object.fromEntries(
  Object.values(noteGroups).flatMap((group) =>
    Object.values(group)
      .filter((field) => field.flag)
      .map((field) => [field.key, field.type]),
  ),
);

export const referenceKeys = Object.values(noteGroups.reference).map((field) => field.key);

/** @type {Record<string, OptionField>} */
export const appearanceFields = {
  iconTint: color,
  labelFont: string,
  labelColor: color,
  labelFontSize: noteGroups.label.size.type,
  labelAnchor: noteGroups.label.anchor.type,
  labelVisibility: pinOptions.labelVisibility,
  labelStrokeThickness: number(0, 32, true),
  outlineMode: choice("inherit", ...outline.choices),
  ...Object.fromEntries(
    [
      "labelStrokeColor",
      "labelStrokeAlpha",
      "labelShadowEnabled",
      "labelShadowColor",
      "labelShadowAlpha",
      "labelShadowDistance",
      "labelShadowBlur",
      "labelShadowAngle",
      ...referenceKeys,
      "tooltipPlacement",
      "tooltipSmartPlacement",
      "tooltipColor",
      "tooltipShowTitle",
      "tooltipShowDescription",
      "previewMaxLength",
      "overlayPosition",
      "overlayBackground",
      "overlayHideDelay",
      "overlayMaxWidth",
      "visibleDistance",
      "minZoomLevel",
      "maxZoomLevel",
      "PlayerIconState",
      "PlayerIconPath",
    ].map((key) => [key, pinOptions[key]]),
  ),
};

// These are the module-specific controls available on an editable player's sheet.
export const playerOptions = new Set(["fontIcon", "fontIconColor", "labelVisibility"]);
/** @type {Record<string, OptionField>} */
export const sceneOptions = {
  ...iconStyleFields,
  ...appearanceFields,
  noteConfigProfile: choice("inherit", "essentials", "appearance", "standard", "full"),
  newPinIcon: string,
  newPinSize: number(32, undefined, true),
  lockPinDrag: bool,
  labelsAlwaysVisible: bool,
  previewMode: preview,
  previewFontSize: pixels,
  previewMaxWidth: pixels,
  labelScaleMode: scale,
  labelMinSize: labelSize,
  labelMaxSize: labelSize,
  pinZoom: {
    type: "object",
    fields: {
      enable: bool,
      minScale: number(0.01),
      maxScale: number(0.01),
      zoomFloor: number(0.01),
      zoomCeil: number(0.01),
      hudScale: number(0.01),
    },
  },
};

/**
 * Require a plain object before enumerating its own option keys.
 * @param {unknown} value - Value supplied by the caller.
 * @param {string} label - Human-readable field name included in validation errors.
 */
export function record(value, label) {
  if (!value || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    throw new TypeError(`${label} must be a plain object.`);
  return value;
}

/**
 * Validate a partial patch and emit only the changed paths, including native Foundry deletion keys.
 * @param {object} input - Partial option values supplied by the caller.
 * @param {Record<string, OptionField>} fields - Supported field names and their runtime validation descriptors.
 * @param {string} prefix - Foundry dotted flag path under which changed fields are written.
 * @param {Set<string> | null} allowed - Editable field names for this caller. Null allows all defined fields.
 */
export function optionChanges(input, fields, prefix, allowed) {
  const result = {};
  for (const [key, value] of Object.entries(record(input, "options"))) {
    if (!Object.hasOwn(fields, key)) throw new TypeError(`Unknown option: ${key}`);
    if (allowed && !allowed.has(key)) throw new Error(`The ${key} option requires a GM.`);
    const field = fields[key];
    if (value === null) {
      result[`${prefix}.${key}`] = new foundry.data.operators.ForcedDeletion();
      continue;
    }
    const path = `${prefix}.${key}`;
    if (field.type === "object") {
      Object.assign(result, optionChanges(value, field.fields, path));
      continue;
    }
    let valid;
    switch (field.type) {
      case "choice":
        valid = field.choices.includes(value);
        break;
      case "color":
        valid = typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
        break;
      case "strings":
        valid = Array.isArray(value) && value.every((item) => typeof item === "string");
        break;
      case "number":
        valid =
          Number.isFinite(value) &&
          (!field.integer || Number.isInteger(value)) &&
          !(value < field.min || value > field.max);
        break;
      default:
        valid = typeof value === field.type;
    }
    if (!valid) throw new TypeError(`Invalid value for ${path}.`);
    result[path] = Array.isArray(value) ? [...new Set(value)] : value;
  }
  return result;
}
