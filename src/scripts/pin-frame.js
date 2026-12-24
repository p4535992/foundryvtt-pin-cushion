/**
 * Frame geometry is centred on the pin. Artwork can stretch independently.
 * @module
 */
const layouts = new WeakMap();

/** Resolve half extents and vertices in unzoomed scene pixels. */
export function frameShape(type, width, height, margin, radius) {
  let x = width / 2 + margin;
  let y = height / 2 + margin;
  const r = Math.max(x, y);
  let points;
  switch (type) {
    case "circle":
    case "square":
      x = y = r;
      break;
    case "ellipse":
      x = Math.max(width / 2, height * 0.7) + margin;
      break;
    case "diamond":
      x = y = r * Math.SQRT2;
      points = [0, -y, x, 0, 0, y, -x, 0];
      break;
    case "hexFlat":
      y = r;
      x = (2 * r) / Math.sqrt(3);
      points = [-x / 2, -y, x / 2, -y, x, 0, x / 2, y, -x / 2, y, -x, 0];
      break;
    case "hexPoint":
      x = r;
      y = (2 * r) / Math.sqrt(3);
      points = [0, -y, x, -y / 2, x, y / 2, 0, y, -x, y / 2, -x, -y / 2];
      break;
  }
  return { type, x, y, points, radius: Math.min(radius, x, y) };
}

/** Use the same shape for drawing and pointer tests. */
export function pixiShape({ type, x, y, points, radius }) {
  if (points) return new PIXI.Polygon(points);
  if (type === "circle" || type === "ellipse") return new PIXI.Ellipse(0, 0, x, y);
  if (type === "square") return new PIXI.Rectangle(-x, -y, 2 * x, 2 * y);
  return new PIXI.RoundedRectangle(-x, -y, 2 * x, 2 * y, radius);
}

/** Keep original zero-padding frames centred on the icon edge. */
export function frameLayout(style, size, ratio = 1, uiScale = 1) {
  const custom = style.frameMode === "custom";
  const type = custom ? style.frameShape : "rounded";
  const padding = custom ? style.framePadding : 0;
  const width = custom ? style.frameWidth : style.frameMode === "native" ? 2 * uiScale : 0;
  const shape = (offset) =>
    frameShape(type, size * ratio, size, padding + offset, Math.max(5 * uiScale, width / 2 + 2) + offset);
  const stroke = shape(0);
  const outer = shape(width / 2);
  const hit =
    style.interactionMode === "native"
      ? null
      : shape(width / 2 + (style.interactionMode === "custom" ? style.interactionPadding : 0));
  return { size, ratio, width, stroke, outer, hit, custom };
}

/** Cached metrics for the icon, excluding the separate Map Notes status decoration. */
export function pinLayout(control) {
  return layouts.get(control)?.layout;
}

/** Test a local pointer against the optional frame-shaped target. */
export function frameHit(control, x, y) {
  const state = layouts.get(control);
  if (!state?.hit) return undefined;
  const { size, ratio } = state.layout;
  return state.hit.contains((x - size / 2) * ratio, y - size / 2);
}

/** Redraw only on geometry changes. Foundry owns the original sprites and hover tint. */
export function refreshFrame(note, style, hidden) {
  const control = note.controlIcon;
  const { size, bg, border } = control;
  const ratio = control.scale?.x / control.scale?.y || 1;
  const scale = globalThis.canvas?.dimensions?.uiScale ?? 1;
  const key = [
    size,
    ratio,
    scale,
    style.frameMode,
    style.frameShape,
    style.framePadding,
    style.frameWidth,
    style.interactionMode,
    style.interactionPadding,
  ].join("/");
  let state = layouts.get(control);
  if (!state) {
    state = { bgAlpha: bg.alpha, bgTint: bg.tint };
    layouts.set(control, state);
  }
  const changed = !!size && key !== state.key;
  if (changed) {
    const hadHit = !!state.hit;
    const layout = (state.layout = frameLayout(style, size, ratio, scale));
    state.key = key;
    state.hit = layout.hit ? pixiShape(layout.hit) : null;
    if (layout.custom) {
      if (!state.frame) {
        const add = (name, at) => {
          const g = control.addChildAt(new PIXI.Graphics(), control.getChildIndex(at));
          g.name = name;
          g.eventMode = "none";
          return g;
        };
        state.back = add("pin-cushion-background", control.icon);
        state.frame = add("pin-cushion-frame", border);
      }
      for (const g of [state.frame, state.back]) {
        g.position.set(size / 2, size / 2);
        g.scale.x = 1 / ratio;
        g.clear();
      }
      state.back.beginFill(0xffffff).drawShape(pixiShape(layout.stroke)).endFill();
      state.frame
        .lineStyle({ width: layout.width, color: 0xffffff, alignment: 0.5, join: PIXI.LINE_JOIN.ROUND })
        .drawShape(pixiShape(layout.stroke));
    }
    if (hadHit || state.hit) note._updateQuadtree();
  }
  if (hidden) {
    state.originalAlpha ??= { icon: control.icon.alpha, border: border.alpha };
    control.icon.alpha = game.user.isGM ? 0.4 : 0;
    border.alpha = 0;
  } else if (state.originalAlpha) {
    control.icon.alpha = state.originalAlpha.icon;
    border.alpha = state.originalAlpha.border;
    delete state.originalAlpha;
  }
  const custom = state.layout?.custom;
  const nativeBg = style.backgroundMode === "native";
  const alpha =
    hidden || style.backgroundMode === "none" ? 0 : nativeBg ? state.bgAlpha : style.backgroundOpacity / 100;
  const tint = nativeBg ? state.bgTint : Number.parseInt(style.backgroundColor.slice(1), 16);
  bg.alpha = custom ? 0 : alpha;
  bg.tint = tint;
  const feedback = border.tint !== 0x000000;
  const suppress = custom || (!feedback && style.frameMode === "none");
  if (suppress && border.renderable) {
    state.ownsBorder = true;
    border.renderable = false;
  } else if (!suppress && state.ownsBorder) {
    border.renderable = true;
    state.ownsBorder = false;
  }
  if (state.frame) {
    state.back.visible = custom && alpha > 0;
    state.back.alpha = alpha;
    state.back.tint = tint;
    state.frame.visible = custom && !hidden && border.visible && state.ownsBorder;
    state.frame.alpha = feedback ? 1 : style.frameOpacity / 100;
    state.frame.tint = feedback ? border.tint : Number.parseInt(style.frameColor.slice(1), 16);
  }
  return changed;
}
