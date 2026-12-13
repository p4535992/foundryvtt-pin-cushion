/**
 * Register map-note shortcuts and synchronize client display controls.
 * @module
 */

import CONSTANTS, { MODULE_ID } from "./constants.js";
import Logger from "./logger.js";
import { noteAtScreenPoint } from "./note-hit-area.js";

const pending = new Set();
const prefix = MODULE_ID + ".Shortcuts.";

/**
 * Suppress a repeat keypress while its asynchronous action is still running.
 * @param {string | object} target - Action or target used to suppress a second shortcut while the first is running.
 * @param {() => Promise<unknown>} action - Asynchronous shortcut action to run.
 */
function runOnce(target, action) {
  if (!pending.has(target)) {
    pending.add(target);
    void action()
      .catch((error) => Logger.error(error.message))
      .finally(() => pending.delete(target));
  }
  return true;
}

/**
 * Set Foundry's client note display preference and synchronize the toolbar toggle.
 * @param {boolean} show - True to display map notes or false to hide the layer on this client.
 * @returns {Promise<boolean>} Saved display preference for this client.
 */
export async function setNotesDisplay(show) {
  if (!globalThis.canvas?.ready) throw new Error("The canvas is not ready.");
  if (typeof show !== "boolean") throw new TypeError("Expected a boolean display preference.");
  const setting = canvas.notes.constructor.TOGGLE_SETTING;
  await game.settings.set("core", setting, show);
  // Foundry refreshes the layer on setting change, but caches the toolbar toggle separately.
  const toggle = ui.controls.controls.notes?.tools.toggle;
  if (toggle && toggle.active !== show) {
    toggle.active = show;
    if (ui.controls.control?.name === "notes") await ui.controls.render({ parts: ["tools"] });
  }
  return show;
}

function toggleDisplay() {
  if (!globalThis.canvas?.ready) return false;
  const setting = canvas.notes.constructor.TOGGLE_SETTING;
  return runOnce(setting, () => setNotesDisplay(!game.settings.get("core", setting)));
}

function targetNote() {
  if (!globalThis.canvas?.ready || !canvas.app.view.matches(":hover") || !canvas.notes.objects.visible) return;
  const layer = canvas.notes;
  // Closing a sheet can leave layer.hover pointing at a pin the pointer has already left.
  const { x, y } = canvas.app.renderer.events.pointer.global;
  const hit = noteAtScreenPoint(x, y);
  const note = hit ?? (layer.active && layer.controlled.length === 1 ? layer.controlled[0] : null);
  if (note?.visible && note.isVisible && !note.isPreview && note.document.canUserModify(game.user, "update"))
    return note.document;
}

function toggleGMOnly() {
  const note = game.user.isGM && targetNote();
  if (!note) return false;
  return runOnce(note, async () => {
    const flag = CONSTANTS.FLAGS.SHOW_ONLY_TO_GM;
    const onlyGM = !note.getFlag(MODULE_ID, flag);
    await note.setFlag(MODULE_ID, flag, onlyGM);
    ui.notifications.info(prefix + (onlyGM ? "GMOnlyEnabled" : "GMOnlyDisabled"), { format: { name: note.label } });
  });
}

function editNote() {
  const note = targetNote();
  if (!note) return false;
  void note.sheet.render({ force: true }).catch((error) => Logger.error(error.message));
  return true;
}

/** Register editable shortcuts in Foundry's Configure Controls dialog. */
export function registerNoteKeybindings() {
  const register = (id, key, modifiers, onDown, restricted = false) =>
    game.keybindings.register(MODULE_ID, id, {
      name: prefix + id + ".Name",
      hint: prefix + id + ".Hint",
      editable: [{ key, modifiers }],
      onDown,
      restricted,
      repeat: false,
    });

  register("toggleNotesDisplay", "KeyN", ["Shift"], toggleDisplay);
  register("toggleGMOnly", "KeyG", ["Alt", "Shift"], toggleGMOnly, true);
  register("editNote", "KeyN", ["Alt", "Shift"], editNote);
}
