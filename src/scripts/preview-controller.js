/**
 * Manage hover timing, cancellation and visibility for native pin previews.
 * @module
 */

/** @import { PinRef } from "./pin-api.js" */

import { pinStyle } from "./appearance.js";
import CONSTANTS from "./constants.js";
import { AdvancedPins } from "./advanced-pins.js";
import { SimpleFog } from "./simple-fog.js";
import { PinCushionHUD } from "./applications/pin-cushion-hud.js";
import { showsPreview } from "./note-defaults.js";
import Logger from "./logger.js";

/**
 * Owns delayed previews, including renders which finish after their pin is no longer hovered.
 * @param {object} state - Shared Pin Cushion state that owns the pending hover timer and current HUD.
 * @returns Controls to show a permitted preview or dismiss the current HUD.
 */
export function registerPreviewHooks(state) {
  let generation = 0;
  let currentNote;
  let access = false;
  let hideTimer;
  const cancelDismiss = () => {
    clearTimeout(hideTimer);
    hideTimer = undefined;
  };
  const close = () => {
    generation++;
    currentNote = undefined;
    access = false;
    clearTimeout(state.hoverTimer);
    state.hoverTimer = undefined;
    cancelDismiss();
    const hud = state.hud;
    state.hud = null;
    if (hud) void hud.close({ animate: false }).catch((error) => Logger.error(error.message, false));
  };
  const dismiss = (note) => {
    cancelDismiss();
    if (currentNote !== note) return;
    const hud = state.hud;
    if (!hud?.data?.interactive) return close();
    if (hud.element?.matches(":hover") || hud.element?.contains(document.activeElement)) return;
    // Give the pointer time to cross the gap between a pin and its ordinary journal preview.
    const delay =
      !access && AdvancedPins.overlay(note)
        ? Math.max(0, Math.min(5000, Number(pinStyle(note.document, "overlayHideDelay"))))
        : 300;
    hideTimer = setTimeout(close, delay);
  };
  Hooks.on("canvasTearDown", close);
  for (const hook of ["activateNotesLayer", "deactivateNotesLayer"]) {
    Hooks.on(hook, () => {
      if (currentNote && game.user.isGM) close();
    });
  }
  Hooks.on(`${CONSTANTS.MODULE_ID}.openNavigation`, close);
  Hooks.on(`${CONSTANTS.MODULE_ID}.categoryFilterChanged`, close);
  Hooks.on("deleteNote", (doc) => {
    if (currentNote?.document === doc) close();
  });
  Hooks.on("updateNote", (doc) => {
    if (currentNote?.document === doc) close();
  });
  for (const hook of [
    "updateJournalEntry",
    "updateJournalEntryPage",
    "deleteJournalEntry",
    "deleteJournalEntryPage",
    "createUser",
    "deleteUser",
    "updateUser",
  ])
    Hooks.on(hook, close);
  // Real-time clocks persist world time every second, even while a reader is hovering.
  Hooks.on("updateSetting", (setting) => {
    if (setting.key !== CONSTANTS.WORLD_TIME_SETTING) close();
  });
  Hooks.on("updateScene", (scene, changes) => {
    if (currentNote?.document.parent !== scene) return;
    if (!currentNote.isVisible) return close();
    const flags = changes.flags?.[CONSTANTS.MODULE_ID];
    if (access) {
      if (flags || changes.grid) close();
      return;
    }
    if (flags && !AdvancedPins.overlay(currentNote) && !showsPreview(currentNote.document)) return close();
    if (flags && ["previewFontSize", "previewMaxWidth"].some((key) => key in flags || `-=${key}` in flags)) {
      if (state.hud?.rendered) void state.hud.render().catch((error) => Logger.error(error.message, false));
    }
  });
  for (const hook of ["sightRefresh", "canvasPan", SimpleFog.changed])
    Hooks.on(hook, () => {
      if (currentNote && !currentNote.isVisible) close();
    });
  for (const hook of ["updateToken", "createToken", "deleteToken", "updateActor"]) {
    Hooks.on(hook, () => {
      if (currentNote && !currentNote.isVisible) close();
    });
  }
  function hover(note, hovered, showAccess = false) {
    const flags = note.document.flags[CONSTANTS.MODULE_ID] ?? {};
    if (!hovered) {
      dismiss(note);
      return;
    }
    if (currentNote === note && state.hud && access === showAccess) {
      cancelDismiss();
      return;
    }
    close();
    if (!note.isVisible || note.isPreview) return;
    if (!showAccess) {
      if (AdvancedPins.overlay(note)) {
        if (flags.overlayGMOnly && !AdvancedPins.privateOverlayPage(note)) return;
      } else if (!showsPreview(note.document)) return;
    }
    access = showAccess;
    currentNote = note;
    const requested = generation;
    state.hoverTimer = setTimeout(
      async () => {
        if (requested !== generation || note.destroyed || !note.isVisible) return;
        const hud = new PinCushionHUD(note, { access });
        hud.cancelDismiss = cancelDismiss;
        hud.dismiss = () => dismiss(note);
        state.hud = hud;
        try {
          await hud.render({ force: true });
          if (requested !== generation || !note.isVisible) await hud.close({ animate: false });
        } catch (error) {
          if (state.hud === hud) close();
          Logger.error(error.message, false);
        }
      },
      game.settings.get(CONSTANTS.MODULE_ID, "personalPreviewDelay") ||
        game.settings.get(CONSTANTS.MODULE_ID, "previewDelay"),
    );
  }
  // Only pointer hovers on Map Notes request the GM guide. API calls keep the saved tooltip.
  Hooks.on("hoverNote", (note, hovered) => hover(note, hovered, game.user.isGM && canvas.notes.active));
  return {
    /**
     * Schedule a preview if the saved note is visible on the current map.
     * @param {PinRef} ref - Saved note UUID, NoteDocument or Note placeable on the viewed scene.
     * @returns {boolean} Whether a preview was scheduled.
     */
    show(ref) {
      const doc = typeof ref === "string" ? foundry.utils.fromUuidSync(ref) : (ref?.document ?? ref);
      const note = doc?.object;
      if (
        !canvas.ready ||
        !canvas.notes.objects?.worldVisible ||
        doc?.documentName !== "Note" ||
        doc.parent !== canvas.scene ||
        !note?.visible ||
        !note.isVisible ||
        note.isPreview
      )
        return false;
      hover(note, true);
      return currentNote === note;
    },
    /** Dismiss the active preview and invalidate pending renders. */
    close,
  };
}
