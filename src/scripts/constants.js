/**
 * Define module identity, bundled resources and persistent flag keys.
 * @module
 */

/** Module identity shared by runtime, build and release checks. */
export const MODULE_ID = "pin-cushion";
/** Display name of the module. */
export const MODULE_TITLE = "Pin Cushion";
/** Development version; keep synchronized with both JSON metadata files. */
export const MODULE_VERSION = "14.0.5";
/** Foundry-relative root of installed resources. */
export const MODULE_PATH = `modules/${MODULE_ID}`;

const CONSTANTS = {
  MODULE_ID,
  MODULE_VERSION,
  WORLD_TIME_SETTING: "core.time",
  PATH: `${MODULE_PATH}/`,
  MODULE_TITLE,
  PATH_TRANSPARENT: `${MODULE_PATH}/assets/transparent.png`,
  PATH_PDF_THUMBNAIL: "icons/svg/book.svg",
  FLAGS: {
    USE_PIN_REVEALED: "usePinIsRevealed",
    PIN_IS_REVEALED: "pinIsRevealed",
    PIN_GM_TEXT: "gmNote",
    HAS_BACKGROUND: "hasBackground",
    RATIO_WIDTH: "ratio",
    TEXT_ALWAYS_VISIBLE: "textAlwaysVisible",
    PLAYER_ICON_STATE: "PlayerIconState",
    PLAYER_ICON_PATH: "PlayerIconPath",
    CUSHION_ICON: "cushionIcon",
    SHOW_IMAGE: "showImage",
    SHOW_IMAGE_EXPLICIT_SOURCE: "showImageExplicitSource",
    HIDE_LABEL: "hideLabel",
    DO_NOT_SHOW_JOURNAL_PREVIEW: "doNotShowJournalPreview",
    TOOLTIP_PLACEMENT: "tooltipPlacement",
    TOOLTIP_COLOR: "tooltipColor",
    TOOLTIP_FORCE_REMOVE: "tooltipForceRemove",
    TOOLTIP_SMART_PLACEMENT: "tooltipSmartPlacement",
    TOOLTIP_FOLLOW_MOUSE: "tooltipFollowMouse",
    PREVIEW_AS_TEXT_SNIPPET: "previewAsTextSnippet",
    SHOW_ONLY_TO_GM: "showOnlyToGM",
    PIN_IS_TRANSPARENT: "pinIsTransparent",
    JAL_ANCHOR: "anchor",
    NUMBER_WS_SUFFIX_ON_NAMEPLATE: "numberWsSuffixOnNameplate",
    NUMBER_HS_SUFFIX_ON_NAMEPLATE: "numberHsSuffixOnNameplate",
    TOOLTIP_CUSTOM_DESCRIPTION: "tooltipCustomDescription",
    TOOLTIP_SHOW_DESCRIPTION: "tooltipShowDescription",
    TOOLTIP_SHOW_TITLE: "tooltipShowTitle",
    // Saved player-default fields from earlier Pin Cushion versions
    PLAYER_PIN_DEFAULTS_ORIGINAL_TEXT: "playerPinDefaultsOriginalText",
    PLAYER_PIN_DEFAULTS_IS_DEFAULTED: "playerPinDefaultsIsDefaulted",
    PLAYER_PIN_DEFAULTS_CHARACTER_NAME: "playerPinDefaultsCharacterName",
  },
};
export default CONSTANTS;
