import CONSTANTS from "./constants.js";
import { TextPins } from "./text-pins.js";
import { scaleMode, sceneScale } from "./note-defaults.js";

/** Independent implementation of per-user pin display and bounded label scaling. */
export class AdvancedPins {
  static #originalScale = new WeakMap();

  static get enabled() {
    return game.settings.get(CONSTANTS.MODULE_ID, "enableAdvancedPins");
  }

  static allowsUser(note, user = game.user) {
    if (!this.enabled || user.isGM) return true;
    const flags = note.document.flags[CONSTANTS.MODULE_ID] ?? {};
    const selected = Array.isArray(flags.visibleUsers) && flags.visibleUsers.includes(user.id);
    if (flags.visibilityMode === "selected" && !selected) return false;
    if (flags.visibilityMode === "except" && selected) return false;
    const distance = Number(flags.visibleDistance);
    if (distance > 0 && canvas.scene.grid.type !== CONST.GRID_TYPES.GRIDLESS) {
      return canvas.tokens.ownedTokens.some(
        (token) => canvas.grid.measurePath([token.center, note.center]).distance <= distance,
      );
    }
    return true;
  }

  static grantsVisibility(note) {
    if (!this.enabled) return false;
    return ["selected", "except"].includes(note.document.getFlag(CONSTANTS.MODULE_ID, "visibilityMode"));
  }

  static overlay(note) {
    return this.enabled && Boolean(note.document.getFlag(CONSTANTS.MODULE_ID, "overlayEnabled"));
  }

  static labelMode(flags, scene) {
    if (flags.labelVisibility) return flags.labelVisibility;
    if (flags.hideLabel) return "never";
    const mode =
      flags.labelMode ??
      (typeof flags.textAlwaysVisible === "boolean" ? (flags.textAlwaysVisible ? "always" : "hover") : "inherit");
    if (this.enabled && flags.hideLabelOnHover) {
      return mode === "always" || (mode === "inherit" && scene?.getFlag(CONSTANTS.MODULE_ID, "labelsAlwaysVisible"))
        ? "away"
        : "never";
    }
    return mode;
  }

  static privatePageAvailable(page) {
    if (!game.user.isGM || !["text", "image"].includes(page?.type)) return false;
    const journal = page.parent;
    if (journal.ownership.default > 0 || page.ownership.default > 0) return false;
    return !game.users.some(
      (user) => !user.isGM && (journal.testUserPermission(user, "LIMITED") || page.testUserPermission(user, "LIMITED")),
    );
  }

  static privateOverlayPage(note) {
    if (!game.user.isGM) return null;
    const uuid = note.document.getFlag(CONSTANTS.MODULE_ID, "overlayPage");
    if (!/^JournalEntry\.[^.]+\.JournalEntryPage\.[^.]+$/.test(uuid)) return null;
    const page = foundry.utils.fromUuidSync(uuid);
    return this.privatePageAvailable(page) ? page : null;
  }

  static applyAppearance(note) {
    const flags = note.document.flags[CONSTANTS.MODULE_ID] ?? {};
    if (note.tooltip) {
      const scene = note.document.parent;
      const defaults = sceneScale(scene);
      const override = scaleMode(flags);
      const mode = this.enabled ? (override === "inherit" ? defaults.mode : override) : "world";
      const zoom = canvas.stage.scale.x;
      let scale;
      if (mode === "bounded") {
        const base = note.document.fontSize || 32;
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
    if (this.enabled && note.controlIcon) {
      if (flags.hideBorder) note.controlIcon.border.alpha = 0;
      if (flags.hideIconForPlayers) {
        note.controlIcon.icon.alpha = game.user.isGM ? 0.4 : 0;
        note.controlIcon.bg.alpha = 0;
        note.controlIcon.border.alpha = 0;
      }
    }
    TextPins.applyAppearance(note);
  }

  static registerHooks() {
    Hooks.on("canvasPan", () => {
      for (const note of canvas.notes?.placeables ?? []) this.applyAppearance(note);
    });
    const refresh = () => {
      if (!this.enabled) return;
      for (const note of canvas.notes?.placeables ?? []) note.renderFlags.set({ refreshVisibility: true });
    };
    for (const hook of ["updateToken", "createToken", "deleteToken", "updateActor", "updateUser"])
      Hooks.on(hook, refresh);
  }
}
