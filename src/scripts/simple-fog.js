/**
 * Apply the Simple Fog scene mask to player note visibility.
 * @module
 */

import CONSTANTS from "./constants.js";

/** Read the Simple Fog 1.5.10 mask on the player's client, in scene coordinates. */
export class SimpleFog {
  static changed = `${CONSTANTS.MODULE_ID}.simpleFogChanged`;
  static #active = false;
  static #samples;
  static #frame;

  /**
   * Sample the Simple Fog mask at the note's position to decide player visibility.
   * @param {object} doc - Foundry NoteDocument whose position is sampled against the current scene mask.
   */
  static allows(doc) {
    if (!this.#active || game.user.isGM || doc.parent !== canvas.scene || !doc.parent?.flags.simplefog?.visible)
      return true;
    const texture = canvas.simplefog?.maskTexture;
    const renderer = canvas.app?.renderer;
    if (!canvas.ready || !texture?.valid || !renderer || renderer.context.isLost) return false;

    // The mask covers the padded canvas, including on maps for which Simple Fog lowers its resolution.
    const { resolution, realWidth, realHeight } = texture.baseTexture;
    const x = Math.max(0, Math.min(realWidth - 1, Math.floor(doc.x * resolution)));
    const y = Math.max(0, Math.min(realHeight - 1, Math.floor(doc.y * resolution)));
    const samples = (this.#samples ??= new WeakMap());
    const cached = samples.get(doc);
    if (cached?.texture === texture && cached.x === x && cached.y === y) return cached.clear;

    const frame = new PIXI.Rectangle(x / resolution, y / resolution, 1 / resolution, 1 / resolution);
    const targets = renderer.renderTexture;
    const previous = targets.current;
    const source = targets.sourceFrame.clone();
    const destination = targets.destinationFrame.clone();
    let pixel;
    try {
      pixel = renderer.extract.pixels(texture, frame);
    } finally {
      targets.bind(previous, source, destination);
    }
    // The sprite mask uses red multiplied by alpha. A black brush reveals even at full alpha.
    const clear = pixel[0] === 0 || pixel[3] === 0;
    samples.set(doc, { texture, x, y, clear });
    return clear;
  }

  static #invalidate() {
    this.#samples = undefined;
    if (this.#frame !== undefined) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = undefined;
      if (!canvas.ready) return;
      for (const note of canvas.notes?.controlled ?? []) {
        if (!this.allows(note.document)) note.release();
      }
      canvas.notes?.setAllRenderFlags({ refreshVisibility: true });
      for (const tab of [ui.placeables?.tab, ui.placeables?.popout?.tab]) {
        if (tab?.rendered && tab.collectionName === "notes") tab._applyFilters();
      }
      Hooks.callAll(this.changed);
    });
  }

  /** Track fog updates and invalidate cached visibility samples on player clients. */
  static registerHooks() {
    Hooks.once("setup", () => {
      if (!game.modules.get("simplefog")?.active || game.user.isGM) return;
      this.#active = true;
      // Paint, erase, undo, reset and level changes all update the same render texture through composite.
      libWrapper.register(
        CONSTANTS.MODULE_ID,
        "CONFIG.Canvas.layers.simplefog.layerClass.prototype.composite",
        function (wrapped, ...args) {
          const result = wrapped(...args);
          SimpleFog.#invalidate();
          return result;
        },
        "WRAPPER",
      );
      libWrapper.register(
        CONSTANTS.MODULE_ID,
        "foundry.applications.sidebar.tabs.NoteTab.prototype._matchesFilter",
        function (wrapped, entry) {
          return wrapped(entry) && SimpleFog.allows(entry);
        },
        "WRAPPER",
      );
      Hooks.on("canvasReady", () => this.#invalidate());
      Hooks.on("updateScene", (scene, changes) => {
        if (scene === canvas.scene && changes.flags?.simplefog) this.#invalidate();
      });
      Hooks.on("canvasTearDown", () => {
        cancelAnimationFrame(this.#frame);
        this.#frame = undefined;
        this.#samples = undefined;
      });
    });
  }
}
