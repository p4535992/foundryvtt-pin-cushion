import { PinCushion } from "./applications/pin-cushion.js";
import { requestEvent, setNoteRevealed } from "./socket/handlers.js";
import { moduleSocket } from "./socket/module-socket.js";

const API = {
  pinCushion: new PinCushion(),
  socket: moduleSocket,

  /** Request a supported local GM action; the native socket authenticates remote callers. */
  async requestEventArr(...inAttributes) {
    return requestEvent(inAttributes[0]);
  },

  /** Preserve positional macro calls and return the updated data. */
  async setNoteRevealedArr(...inAttributes) {
    return this.setNoteRevealed(...inAttributes);
  },

  /** Set flags in data only; callers are responsible for persisting the result. */
  async setNoteRevealed(notedata, visible) {
    return setNoteRevealed(notedata, visible);
  },
};
export default API;
