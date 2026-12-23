/**
 * Render and position interactive journal previews using Foundry ApplicationV2.
 * @module
 */

import CONSTANTS from "../constants.js";
import { TextPins } from "../text-pins.js";
import { PinZoom } from "../pin-zoom.js";
import { PinCushionPixiHelpers } from "../pixi/pin-cushion-pixi-helpers.js";

/** Foundry application that anchors a journal preview or overlay to a map pin. */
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

  /**
   * @param {object} note - Map Note placeable that anchors this HUD.
   * @param {object} [options] - Foundry ApplicationV2 options for this lifecycle call.
   */
  constructor(note, options = {}) {
    super(options);
    this.object = note;
    this.pointer = { ...canvas.mousePosition };
  }

  /**
   * Read the hovered pin's accessible content for the HUD template.
   * @param {object} options - Foundry ApplicationV2 options for this lifecycle call.
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    this.data = await PinCushionPixiHelpers._manageContentHtmlFromNote(this.object);
    return { ...context, ...this.data };
  }

  /**
   * Apply preview styling and bind pointer interactions to the rendered HUD.
   * @param {object} context - HUD render context containing the prepared journal preview.
   * @param {object} options - Foundry ApplicationV2 options for this lifecycle call.
   */
  _onRender(context, options) {
    super._onRender(context, options);
    // Let enriched links reach Foundry's and the system's existing delegated listeners.
    this.element.style.pointerEvents = this.data.interactive ? "auto" : "none";
    if (this.data.interactive) Hooks.callAll(CONSTANTS.MODULE_ID + ".renderInteractivePreview", this);
    const font = String(this.data.fontSize);
    this.element.style.fontSize = /^\d+(\.\d+)?$/.test(font) ? `${font}px` : font;
    this.element.style.maxWidth = `${this.data.maxWidth}px`;
    // Theme modules also write data-theme; keep the saved preview palette independent.
    this.element.dataset.pinCushionTheme = this.data.theme;
    this.element.style.setProperty("--pin-preview-background", this.data.background ?? "");
    if (this.data.background) {
      const rgb = this.data.background.match(/[a-f\d]{2}/gi).map(value => parseInt(value, 16));
      this.element.style.setProperty("--pin-preview-text", rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 150 ? "#111" : "#fff");
    }
    this.element.style.maxHeight = `${window.innerHeight - 20}px`;
    this.element.style.overflowY = "auto";
    this._listeners?.abort();
    this._listeners = new AbortController();
    const signal = this._listeners.signal;
    for (const image of this.element.querySelectorAll("img")) image.addEventListener("load", () => this.setPosition(), { once: true, signal });
    this.setPosition();
    this._panHook ??= Hooks.on("canvasPan", () => this.setPosition());
    this.element.addEventListener("mouseenter", () => this.cancelDismiss?.(), { signal });
    this.element.addEventListener("mouseleave", () => this.dismiss?.(), { signal });
    this.element.addEventListener("focusin", () => this.cancelDismiss?.(), { signal });
    this.element.addEventListener("focusout", event => {
      if (!this.element.contains(event.relatedTarget)) this.dismiss?.();
    }, { signal });
    window.addEventListener("resize", () => this.setPosition(), { signal });
    if (this.data.followMouse) canvas.app.view.addEventListener("pointermove", event => {
      const view = canvas.app.view.getBoundingClientRect();
      this.pointer = canvas.stage.worldTransform.applyInverse({ x: event.clientX - view.left, y: event.clientY - view.top });
      this.setPosition();
    }, { signal });
  }

  /**
   * Place the HUD relative to the pin or pointer using its rendered bounds.
   * @param {object} [position] - Requested application bounds before the pin or pointer placement is applied.
   */
  setPosition(position = {}) {
    if (!this.element) return this.position;
    if (!this.object || !canvas.ready) return super.setPosition(position);
    const view = canvas.app.view.getBoundingClientRect();
    const usePointer = (this.data?.useMouse || this.data?.followMouse) && Number.isFinite(this.pointer?.x);
    const bounds = TextPins.display(this.object)?.getBounds();
    const point = canvas.stage.worldTransform.apply(usePointer ? this.pointer : this.object.center);
    const anchor = !usePointer && bounds
      ? { left: view.left + bounds.x, top: view.top + bounds.y, width: bounds.width, height: bounds.height }
      : { left: view.left + point.x, top: view.top + point.y, width: 0, height: 0 };
    const scale = PinZoom.hudScale(this.object.document.parent);
    const width = Math.max(1, Math.min((this.data?.maxWidth ?? 400) * scale, window.innerWidth - 20));
    const height = Math.min((this.element?.offsetHeight || 100) * scale, window.innerHeight - 20);
    if (this.element) this.element.style.maxHeight = `${(window.innerHeight - 20) / scale}px`;
    // Each corner has a vertical and horizontal attachment, including the saved -alt variants.
    const placements = {
      n: [0.5, 0, -0.5, -1, 0, -12], s: [0.5, 1, -0.5, 0, 0, 12],
      e: [1, 0.5, 0, -0.5, 12, 0], w: [0, 0.5, -1, -0.5, -12, 0],
      ne: [1, 0, 0, -1, -20, -12], nw: [0, 0, -1, -1, 20, -12],
      se: [1, 1, 0, 0, -20, 12], sw: [0, 1, -1, 0, 20, 12],
      "ne-alt": [1, 0, 0, -1, 12, 20], "nw-alt": [0, 0, -1, -1, -12, 20],
      "se-alt": [1, 1, 0, 0, 12, -20], "sw-alt": [0, 1, -1, 0, -12, -20],
    };
    const requested = Object.hasOwn(placements, this.data?.placement) ? this.data.placement : "se";
    const coordinates = name => {
      const [ax, ay, bx, by, dx, dy] = placements[name];
      return { name, left: anchor.left + anchor.width * ax + width * bx + dx,
        top: anchor.top + anchor.height * ay + height * by + dy };
    };
    const overflow = ({ left, top }) => Math.max(0, 10 - left) + Math.max(0, 10 - top)
      + Math.max(0, left + width + 10 - window.innerWidth) + Math.max(0, top + height + 10 - window.innerHeight);
    let target = coordinates(requested);
    const smart = this.data?.smartPlacement || this.data?.followMouse;
    if (smart && overflow(target)) {
      for (const name of Object.keys(placements)) {
        const candidate = coordinates(name);
        if (overflow(candidate) < overflow(target)) target = candidate;
      }
    }
    if (this.element) this.element.dataset.placement = target.name;
    const placed = super.setPosition({
      ...position,
      width: width / scale, scale,
      left: smart ? Math.max(10, Math.min(target.left, window.innerWidth - width - 10)) : target.left,
      top: smart ? Math.max(10, Math.min(target.top, window.innerHeight - height - 10)) : target.top,
    });
    // Foundry clamps windows to the viewport. A long interactive preview can then cover its own pin.
    if (!this.data?.interactive || !bounds || !this.element?.isConnected) return placed;
    const panel = this.element.getBoundingClientRect();
    const clickX = view.left + point.x, clickY = view.top + point.y;
    if (clickX < panel.left || clickX > panel.right || clickY < panel.top || clickY > panel.bottom) return placed;

    const above = Math.max(0, clickY - 12), below = Math.max(0, document.documentElement.clientHeight - clickY - 12);
    let useAbove = target.name.startsWith("n") || (!target.name.startsWith("s") && above > below);
    if ((useAbove ? above : below) < Math.min(120, panel.height)) useAbove = above > below;
    const available = useAbove ? above : below;
    if (!available) return placed;
    this.element.style.maxHeight = `${available / scale}px`;
    return super.setPosition({ top: useAbove ? clickY - 12 - Math.min(available, panel.height) : clickY + 12 });
  }

  /**
   * Release HUD listeners and timers when Foundry closes the application.
   * @param {object} options - Foundry ApplicationV2 options for this lifecycle call.
   */
  _onClose(options) {
    this._listeners?.abort();
    if (this._panHook !== undefined) Hooks.off("canvasPan", this._panHook);
    this._panHook = undefined;
    super._onClose(options);
  }
}
