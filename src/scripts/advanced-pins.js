/**
 * Resolve pin audiences, overlays and label scaling on the viewed canvas.
 * @module
 */

import { pinStyle, sceneStyle } from "./appearance.js";
import CONSTANTS from "./constants.js";
import { TextPins } from "./text-pins.js";
import { scaleMode, sceneScale } from "./note-defaults.js";
import { iconStyle } from "./icon-style.js";

/** Independent implementation of per-user pin display and bounded label scaling. */
export class AdvancedPins {
  static #originalScale = new WeakMap();
  static #hiddenBorders = new WeakSet();
  static #backgrounds = new WeakMap();
  static #frames = new WeakMap();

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

  /**
   * Keep the native border for interaction feedback. Custom strokes follow the icon's transform.
   * @param {object} control - Native Foundry control icon.
   * @param {object} style - Resolved background and frame.
   * @param {boolean} hidden - Whether the player-facing artwork is suppressed.
   */
  static #styleIcon(control, style, hidden) {
    const { bg, border } = control;
    const original = this.#backgrounds.get(bg);
    if (style.backgroundMode === "native" && !hidden) {
      if (original) {
        Object.assign(bg, original);
        this.#backgrounds.delete(bg);
      }
    } else {
      if (!original) this.#backgrounds.set(bg, { alpha: bg.alpha, tint: bg.tint });
      bg.alpha = hidden || style.backgroundMode === "none" ? 0 : style.backgroundOpacity / 100;
      if (style.backgroundMode === "custom") bg.tint = Number.parseInt(style.backgroundColor.slice(1), 16);
    }

    // Foundry v14 uses black at rest and colors the same border on hover, selection and preview.
    const replace = style.frameMode !== "native" && border.tint === 0x000000;
    if (replace) {
      if (border.renderable) this.#hiddenBorders.add(border);
      border.renderable = false;
    } else if (this.#hiddenBorders.delete(border)) border.renderable = true;

    let frame = this.#frames.get(control);
    if (!replace || hidden || style.frameMode !== "custom" || !this.#hiddenBorders.has(border)) {
      if (frame) frame.graphic.visible = false;
      return;
    }
    if (!frame) {
      const graphic = control.addChildAt(new PIXI.Graphics(), control.getChildIndex(border));
      graphic.name = "pin-cushion-frame";
      graphic.eventMode = "none";
      frame = { graphic };
      this.#frames.set(control, frame);
    }
    const { graphic } = frame;
    graphic.visible = border.visible;
    graphic.alpha = style.frameOpacity / 100;
    graphic.tint = Number.parseInt(style.frameColor.slice(1), 16);
    const size = control.size;
    if (frame.size !== size || frame.width !== style.frameWidth) {
      graphic.clear().lineStyle({ width: style.frameWidth, color: 0xffffff, alignment: 0.5 });
      // Leave room inside the curve so thick translucent strokes do not overlap at the corners.
      const radius = Math.max(5 * canvas.dimensions.uiScale, style.frameWidth / 2 + 2);
      graphic.drawRoundedRect(0, 0, size, size, radius);
      frame.size = size;
      frame.width = style.frameWidth;
    }
  }

  /**
   * Apply the icon style and rescale the label against the scene's zoom bounds.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   * @param {boolean} [zoomOnly] - Skip the icon style when only the viewport changed.
   */
  static applyAppearance(note, zoomOnly = false) {
    const flags = note.document.flags[CONSTANTS.MODULE_ID] ?? {};
    if (note.tooltip) {
      const scene = note.document.parent;
      const defaults = sceneScale(scene);
      const override = scaleMode(flags);
      const mode = this.enabled ? (override === "inherit" ? defaults.mode : override) : "world";
      const zoom = canvas.stage.scale.x;
      let scale;
      if (mode === "bounded") {
        const base = note.tooltip.style?.fontSize || note.document.fontSize || 32;
        const min = Math.max(
          4,
          Math.min(256, Number(override === "bounded" ? flags.labelMinSize : defaults.min) || 12),
        );
        const max = Math.max(
          min,
          Math.min(256, Number(override === "bounded" ? flags.labelMaxSize : defaults.max) || 48),
        );
        scale = Math.max(min, Math.min(max, base * zoom)) / (base * zoom);
      } else if (mode === "world" && game.settings.get(CONSTANTS.MODULE_ID, "enableAutoScaleNamePlatesNote")) {
        scale = Math.max(0.8, scene.dimensions.size / (100 * Math.max(Number.EPSILON, zoom)));
      }
      if (scale !== undefined) {
        if (!this.#originalScale.has(note.tooltip)) this.#originalScale.set(note.tooltip, note.tooltip.scale.clone());
        note.tooltip.scale.set(scale);
      } else if (this.#originalScale.has(note.tooltip)) {
        note.tooltip.scale.copyFrom(this.#originalScale.get(note.tooltip));
        this.#originalScale.delete(note.tooltip);
      }
    }
    if (!zoomOnly && note.controlIcon) {
      const hidden = this.enabled && flags.hideIconForPlayers;
      this.#styleIcon(note.controlIcon, iconStyle(note.document.parent, flags), hidden);
      if (hidden) {
        note.controlIcon.icon.alpha = game.user.isGM ? 0.4 : 0;
        note.controlIcon.border.alpha = 0;
      }
    }
    TextPins.applyAppearance(note);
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
