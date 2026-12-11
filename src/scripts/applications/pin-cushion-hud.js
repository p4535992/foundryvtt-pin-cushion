import CONSTANTS from "../constants.js";
import { PinCushionPixiHelpers } from "../pixi/pin-cushion-pixi-helpers.js";

export class PinCushionHUD extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.api.ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "pin-cushion-hud",
    tag: "div",
    classes: ["pin-cushion-hud"],
    window: { frame: false, positioned: true },
    position: { width: 300, height: "auto" },
  };

  static PARTS = {
    preview: { template: `modules/${CONSTANTS.MODULE_ID}/templates/hud-content.hbs` },
  };

  constructor(note, options = {}) {
    super(options);
    this.object = note;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    this.data = await PinCushionPixiHelpers._manageContentHtmlFromNote(this.object);
    return { ...context, ...this.data };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    this.element.style.pointerEvents = "none";
    this.element.style.fontSize = `${this.data.fontSize}px`;
    this.element.style.maxWidth = `${this.data.maxWidth}px`;
    this.setPosition();
    this._panHook ??= Hooks.on("canvasPan", () => this.setPosition());
  }

  setPosition(position = {}) {
    if (!this.object || !canvas.ready) return super.setPosition(position);
    const point = canvas.stage.worldTransform.apply(this.object.center);
    const view = canvas.app.view.getBoundingClientRect();
    const width = Math.min(this.data?.maxWidth ?? 400, 300);
    return super.setPosition({
      ...position,
      left: Math.max(0, Math.min(view.left + point.x + 20, window.innerWidth - width)),
      top: Math.max(0, Math.min(view.top + point.y + 20, window.innerHeight - (this.element?.offsetHeight ?? 100))),
    });
  }

  _onClose(options) {
    if (this._panHook !== undefined) Hooks.off("canvasPan", this._panHook);
    this._panHook = undefined;
    super._onClose(options);
  }
}
