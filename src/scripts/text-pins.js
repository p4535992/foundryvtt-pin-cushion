/**
 * Render straight and curved text labels as interactive map notes.
 * @module
 */

import CONSTANTS from "./constants.js";
import { getLabelOffsets } from "./label-offsets.js";
import { pinLayout } from "./pin-frame.js";
import { prioritizeTokenAtPoint } from "./note-hit-area.js";

/** Text-only notes reuse the core label texture and the core note interaction manager. */
export class TextPins {
  static #labels = new WeakMap();

  /**
   * Whether the note uses text-only rendering in this world.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   */
  static enabled(note) {
    return (
      game.settings.get(CONSTANTS.MODULE_ID, "enableTextPins") &&
      Boolean(note.document.getFlag(CONSTANTS.MODULE_ID, "textOnly"))
    );
  }

  /**
   * Sample a quadratic curve at equal distances so the label stretches evenly along it.
   * @param {number} width - Horizontal label span in canvas pixels.
   * @param {number} bend - Vertical displacement of the curved label in pixels.
   */
  static curve(width, bend) {
    const samples = [];
    let length = 0;
    for (let i = 0; i <= 256; i++) {
      const t = i / 256;
      const point = { x: width * (t - 0.5), y: bend * (4 * t * (1 - t) - 1) };
      if (i) length += Math.hypot(point.x - samples[i - 1].x, point.y - samples[i - 1].y);
      samples.push({ ...point, length });
    }
    let cursor = 1;
    return Array.from({ length: 65 }, (_, i) => {
      const distance = (length * i) / 64;
      while (cursor < 256 && samples[cursor].length < distance) cursor++;
      const a = samples[cursor - 1],
        b = samples[cursor];
      const fraction = (distance - a.length) / (b.length - a.length || 1);
      return new PIXI.Point(a.x + (b.x - a.x) * fraction, a.y + (b.y - a.y) * fraction);
    });
  }

  /** Create the same curved label for the map and its preview. */
  static createMesh(texture, flags) {
    const number = (key, fallback, min, max) => {
      const value = Number(flags[key]);
      return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
    };
    const width = number("textWidth", 0, 0, 4000) || texture.width;
    const points = this.curve(Math.max(1, width), number("textBend", 0, -2000, 2000));
    const mesh = new PIXI.SimpleRope(texture, points);
    mesh.autoUpdate = false;
    mesh.geometry.update();
    mesh.eventMode = "none";
    mesh.rotation = (number("textRotation", 0, -180, 180) * Math.PI) / 180;
    const offset = getLabelOffsets(flags);
    mesh.position.set(offset.x, offset.y);
    return mesh;
  }

  /** Return the clickable strip of each segment in local coordinates. */
  static hitStrips(mesh) {
    // Hit-test only the strip occupied by the text, not the empty inside of the curve's bounding box.
    const vertices = mesh.geometry.getBuffer("aVertexPosition").data;
    const strips = [];
    for (let i = 0; i < vertices.length - 4; i += 4) {
      strips.push(
        new PIXI.Polygon([
          vertices[i],
          vertices[i + 1],
          vertices[i + 4],
          vertices[i + 5],
          vertices[i + 6],
          vertices[i + 7],
          vertices[i + 2],
          vertices[i + 3],
        ]),
      );
    }
    return strips;
  }

  /**
   * Rebuild the text mesh and hit area after the label or pin changes.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   */
  static refresh(note) {
    const previous = this.#labels.get(note);
    if (previous && !previous.mesh.destroyed) {
      previous.mesh.destroy({ children: true, texture: false, baseTexture: false });
      previous.outline.destroy();
    }
    this.#labels.delete(note);
    const control = note.controlIcon;
    if (previous?.control === control) control.hitArea = previous.hitArea;
    if (!this.enabled(note)) {
      if (previous) {
        control.alpha = 1;
        note.tooltip.renderable = true;
        note._updateQuadtree();
      }
      return;
    }

    const flags = note.document.flags[CONSTANTS.MODULE_ID];
    note.tooltip.updateText(true);
    const mesh = note.addChild(this.createMesh(note.tooltip.texture, flags));
    const strips = this.hitStrips(mesh);
    const outline = note.addChild(new PIXI.Graphics());
    outline.eventMode = "none";
    const state = { mesh, outline, control, hitArea: control.hitArea };
    this.#labels.set(note, state);
    control.hitArea = {
      // ControlIcon refreshes these dimensions; the text strip remains the actual hit area.
      width: control.size,
      height: control.size,
      contains: (x, y) => {
        const point = mesh.toLocal(new PIXI.Point(x, y), control);
        return strips.some((strip) => strip.contains(point.x, point.y));
      },
    };
    prioritizeTokenAtPoint(control);
    this.applyAppearance(note);
  }

  /**
   * Synchronize zoom and interaction feedback without regenerating the label texture.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   */
  static applyAppearance(note) {
    const state = this.#labels.get(note);
    if (!state || state.mesh.destroyed) return;
    const { mesh, control, outline } = state;
    note.tooltip.renderable = false;
    control.alpha = 0;
    mesh.scale.copyFrom(note.tooltip.scale);
    mesh.visible = true;
    outline.clear();
    if (note.controlled || note.isPreview) {
      const bounds = this.#localBounds(mesh);
      outline.lineStyle(1 / canvas.stage.scale.x, CONFIG.Canvas.dispositionColors.CONTROLLED, 0.8);
      outline.drawRect(bounds.x - 3, bounds.y - 3, bounds.width + 6, bounds.height + 6);
    }
    note._updateQuadtree();
  }

  /**
   * Bounds in note coordinates, including rotation, offsets and bounded zoom scaling.
   * @param {object} mesh - Rendered PIXI text mesh in local pin coordinates.
   */
  static #localBounds(mesh) {
    mesh.transform.updateLocalTransform();
    const vertices = mesh.geometry.getBuffer("aVertexPosition").data;
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (let i = 0; i < vertices.length; i += 2) {
      const point = mesh.localTransform.apply({ x: vertices[i], y: vertices[i + 1] });
      left = Math.min(left, point.x);
      top = Math.min(top, point.y);
      right = Math.max(right, point.x);
      bottom = Math.max(bottom, point.y);
    }
    return new PIXI.Rectangle(left, top, right - left, bottom - top);
  }

  /**
   * Preserve core bounds for ordinary icons; selection and the quadtree follow text-only notes.
   * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
   * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
   */
  static bounds(wrapped, ...args) {
    const bounds = wrapped(...args);
    const state = TextPins.#labels.get(this);
    if (!state || state.mesh.destroyed) {
      const scale = this.controlIcon?.scale;
      const target = pinLayout(this.controlIcon)?.hit;
      if (target && scale) {
        const { x, y } = this.document;
        const w = target.x * scale.y,
          h = target.y * scale.y;
        return new PIXI.Rectangle(x - w, y - h, 2 * w, 2 * h);
      }
      if (scale && (scale.x !== 1 || scale.y !== 1)) {
        const { x, y, iconSize } = this.document;
        return new PIXI.Rectangle(
          x - (iconSize * scale.x) / 2,
          y - (iconSize * scale.y) / 2,
          iconSize * scale.x,
          iconSize * scale.y,
        );
      }
      return bounds;
    }
    const result = TextPins.#localBounds(state.mesh);
    result.x += this.document.x;
    result.y += this.document.y;
    return result;
  }

  /**
   * Enlarged selection bounds must not move the pin's distance, navigation or copy/paste origin.
   * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
   * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
   */
  static center(wrapped, ...args) {
    const center = wrapped(...args);
    return TextPins.#labels.has(this) ? new PIXI.Point(this.document.x, this.document.y) : center;
  }

  /**
   * Native preview placement follows the visible text instead of the hidden icon.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   */
  static display(note) {
    const mesh = this.#labels.get(note)?.mesh;
    return mesh && !mesh.destroyed ? mesh : note.controlIcon;
  }
}
