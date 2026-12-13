/**
 * Pin Cushion actions exposed through native Foundry v14 queries.
 * @module
 */

import CONSTANTS from "../constants.js";
import { moduleSocket } from "./module-socket.js";

/**
 * Create or find the requesting GM's root journal folder.
 * @param {{action: string}} message - GM request object with action set to createFolder.
 * @param {import("../types.js").QueryUser} [user] - Foundry user whose permissions and owned tokens apply.
 * @returns {Promise<object>} The local Folder document; query handlers serialize it.
 */
export async function requestEvent(message, user = globalThis.game?.user) {
  if (!message || Array.isArray(message) || message.action !== "createFolder") {
    throw new TypeError("Only the createFolder action is supported.");
  }
  if (user?.isGM !== true || globalThis.game?.user?.isGM !== true) {
    throw new Error("Creating a journal folder through Pin Cushion requires a GM sender and recipient.");
  }
  if (typeof user.name !== "string" || !user.name.length) throw new Error("The requesting GM has no name.");
  const existing = game.folders.find(
    (folder) =>
      folder.type === "JournalEntry" && !folder.folder && folder.name.toLowerCase() === user.name.toLowerCase(),
  );
  return existing ?? (await foundry.documents.Folder.create({ name: user.name, type: "JournalEntry", folder: null }));
}

/**
 * Set reveal flags on note data without writing a scene document.
 * @param {Record<string, import("../types.js").JsonValue>} notedata - Mutable note source data whose reveal flags will be updated.
 * @param {boolean} [visible] - Requested reveal state. Omit to use the existing flag.
 * @returns {Record<string, import("../types.js").JsonValue>}
 */
export function setNoteRevealed(notedata, visible) {
  if (!notedata || typeof notedata !== "object" || Array.isArray(notedata)) {
    throw new TypeError("Note data must be an object.");
  }
  const path = `flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.PIN_IS_REVEALED}`;
  const revealed = visible ?? foundry.utils.getProperty(notedata, path);
  if (revealed !== undefined && typeof revealed !== "boolean") throw new TypeError("Visibility must be a boolean.");
  if (game.settings.get(CONSTANTS.MODULE_ID, "revealedNotes") && typeof revealed === "boolean") {
    foundry.utils.setProperty(notedata, `flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.USE_PIN_REVEALED}`, true);
    foundry.utils.setProperty(notedata, path, revealed);
  }
  return notedata;
}

/**
 * Register native actions and the corresponding positional compatibility calls.
 * Both transports authorize authenticated GMs; no player workflow currently uses these actions.
 * @param {import("./module-socket.js").ModuleSocket} [socket] - Pin Cushion native query service supplied during setup.
 * @returns {void}
 */
export function registerSocketHandlers(socket = moduleSocket) {
  const createFolder = async (payload, { user }) => {
    const folder = await requestEvent(payload, user);
    return folder.toObject();
  };
  const reveal = (payload) => {
    if (!payload || Array.isArray(payload) || typeof payload.visible !== "boolean") {
      throw new TypeError("A note and boolean visibility are required.");
    }
    return setNoteRevealed(payload.notedata, payload.visible);
  };
  socket.register("requestEvent", createFolder);
  socket.register("setNoteRevealed", reveal);
  socket.compat.register("requestEvent", function (message) {
    return createFolder(message, { user: game.users.get(this.socketdata.userId) });
  });
  socket.compat.register("setNoteRevealed", (notedata, visible) => reveal({ notedata, visible }));
}
