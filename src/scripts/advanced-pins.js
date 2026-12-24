/**
 * Resolve pin audiences, overlays and label scaling on the viewed canvas.
 * @module
 */

import { pinStyle, sceneStyle } from "./appearance.js";
import CONSTANTS from "./constants.js";
import { TextPins } from "./text-pins.js";
import { scaleMode, sceneScale } from "./note-defaults.js";
import { refreshFrame } from "./pin-frame.js";
import { iconStyle } from "./icon-style.js";

/** Independent implementation of per-user pin display and bounded label scaling. */
export class AdvancedPins {
  static #originalScale = new WeakMap();

  /** Whether advanced visibility and overlays are enabled in this world. */
  static get enabled() {
    return game.settings.get(CONSTANTS.MODULE_ID, "enableAdvancedPins");
  }

  /**
   * Whether this pin explicitly includes or excludes individual players.
   * @param {object} flags - Pin Cushion flags saved on the note.
   */
  static hasPlayerSelection(flags) {
    return ["selected", "except"].includes(flags.visibilityMode);
  }

  /**
   * Test the saved player list independently of the current client's token positions.
   * @param {object} flags - Pin Cushion flags saved on the note.
   * @param {string} userId - Player whose eligibility is being checked.
   */
  static includesPlayer(flags, userId) {
    const listed = Array.isArray(flags.visibleUsers) && flags.visibleUsers.includes(userId);
    if (flags.visibilityMode === "selected") return listed;
    return flags.visibilityMode !== "except" || !listed;
  }

  /**
   * Check the pin's player selection and distance from an owned token.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   * @param {object} [user] - Foundry user whose permissions and owned tokens apply.
   */
  static allowsUser(note, user = game.user) {
    if (!this.enabled || user.isGM) return true;
    const flags = note.document.flags[CONSTANTS.MODULE_ID] ?? {};
    if (!this.includesPlayer(flags, user.id)) return false;
    const distance = Number(pinStyle(note.document, "visibleDistance"));
    if (distance > 0 && canvas.scene.grid.type !== CONST.GRID_TYPES.GRIDLESS) {
      return canvas.tokens.ownedTokens.some(
        (token) => canvas.grid.measurePath([token.center, note.center]).distance <= distance,
      );
    }
    return true;
  }

  /**
   * Determine whether the pin defines an explicit player audience.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   */
  static grantsVisibility(note) {
    if (!this.enabled) return false;
    return this.hasPlayerSelection(note.document.flags[CONSTANTS.MODULE_ID] ?? {});
  }

  /**
   * Check the world switch and the pin's overlay flag.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   */
  static overlay(note) {
    return this.enabled && Boolean(note.document.getFlag(CONSTANTS.MODULE_ID, "overlayEnabled"));
  }

  /**
   * Resolve label visibility from pin overrides, older flags and the scene default.
   * @param {Record<string, unknown>} flags - Saved Pin Cushion flags from the note document.
   * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
   */
  static labelMode(flags, scene) {
    if (flags.labelVisibility) return flags.labelVisibility;
    if (flags.hideLabel) return "never";
    const mode =
      flags.labelMode ??
      (typeof flags.textAlwaysVisible === "boolean" ? (flags.textAlwaysVisible ? "always" : "hover") : "inherit");
    if (this.enabled && flags.hideLabelOnHover) {
      return mode === "always" || (mode === "inherit" && sceneStyle(scene, "labelVisibility") === "always")
        ? "away"
        : "never";
    }
    return mode;
  }

  /**
   * Require a GM and a text or image page inaccessible to every player.
   * @param {object} page - Foundry JournalEntryPage document supplying the content.
   */
  static privatePageAvailable(page) {
    if (!game.user.isGM || !["text", "image"].includes(page?.type)) return false;
    const journal = page.parent;
    if (journal.ownership.default > 0 || page.ownership.default > 0) return false;
    return !game.users.some(
      (user) => !user.isGM && (journal.testUserPermission(user, "LIMITED") || page.testUserPermission(user, "LIMITED")),
    );
  }

  /**
   * Resolve the private page UUID and recheck its permissions before display.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   */
  static privateOverlayPage(note) {
    if (!game.user.isGM) return null;
    const uuid = note.document.getFlag(CONSTANTS.MODULE_ID, "overlayPage");
    if (!/^JournalEntry\.[^.]+\.JournalEntryPage\.[^.]+$/.test(uuid)) return null;
    const page = foundry.utils.fromUuidSync(uuid);
    return this.privatePageAvailable(page) ? page : null;
  }

  /** Calculate the same label scale for the map and its isolated preview. */
  static labelScale(doc, base, zoom, world) {
    const flags = doc.flags[CONSTANTS.MODULE_ID] ?? {};
    const scene = doc.parent;
    const defaults = sceneScale(scene);
    const override = scaleMode(flags);
    const mode =
      (world?.enableAdvancedPins ?? this.enabled) ? (override === "inherit" ? defaults.mode : override) : "world";

    let scale;
    if (mode === "bounded") {
      const min = Math.max(4, Math.min(256, Number(override === "bounded" ? flags.labelMinSize : defaults.min) || 12));
      const max = Math.max(
        min,
        Math.min(256, Number(override === "bounded" ? flags.labelMaxSize : defaults.max) || 48),
      );
      scale = Math.max(min, Math.min(max, base * zoom)) / (base * zoom);
    } else if (
      mode === "world" &&
      (world?.enableAutoScaleNamePlatesNote ?? game.settings.get(CONSTANTS.MODULE_ID, "enableAutoScaleNamePlatesNote"))
    ) {
      scale = Math.max(0.8, scene.dimensions.size / (100 * Math.max(Number.EPSILON, zoom)));
    }
    return scale;
  }

  /**
   * Apply the icon style and rescale the label against the scene's zoom bounds.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   * @param {boolean} [zoomOnly] - Skip the icon style when only the viewport changed.
   */
  static applyAppearance(note, zoomOnly = false) {
    const flags = note.document.flags[CONSTANTS.MODULE_ID] ?? {};
    if (note.tooltip) {
      const scale = this.labelScale(
        note.document,
        note.tooltip.style?.fontSize || note.document.fontSize || 32,
        canvas.stage.scale.x,
      );
      if (scale !== undefined) {
        if (!this.#originalScale.has(note.tooltip)) this.#originalScale.set(note.tooltip, note.tooltip.scale.clone());
        note.tooltip.scale.set(scale);
      } else if (this.#originalScale.has(note.tooltip)) {
        note.tooltip.scale.copyFrom(this.#originalScale.get(note.tooltip));
        this.#originalScale.delete(note.tooltip);
      }
    }
    let resized = false;
    if (!zoomOnly && note.controlIcon) {
      const hidden = this.enabled && flags.hideIconForPlayers;
      resized = refreshFrame(note, iconStyle(note.document.parent, flags), hidden);
    }
    TextPins.applyAppearance(note);
    return resized;
  }

  /** Refresh pin appearance on canvas zoom and visibility when token positions change. */
  static registerHooks() {
    Hooks.on("canvasPan", () => {
      for (const note of canvas.notes?.placeables ?? []) this.applyAppearance(note, true);
    });
    const refresh = () => {
      if (!this.enabled) return;
      for (const note of canvas.notes?.placeables ?? []) note.renderFlags.set({ refreshVisibility: true });
    };
    for (const hook of ["updateToken", "createToken", "deleteToken", "updateActor", "updateUser"])
      Hooks.on(hook, refresh);
  }
}
