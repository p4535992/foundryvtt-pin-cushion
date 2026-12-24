/**
 * Render a detached pin with the same PIXI shapes and label styles as the Token layer.
 * @module
 */
import { MODULE_ID as id } from "./constants.js";
import { pinStyle } from "./appearance.js";
import { frameLayout, pixiShape } from "./pin-frame.js";
import { PinZoom } from "./pin-zoom.js";
import { PinCushion } from "./applications/pin-cushion.js";
import { AdvancedPins } from "./advanced-pins.js";
import { TextPins } from "./text-pins.js";
import { getLabelOffsets } from "./label-offsets.js";
import { createGlyphTexture, findIcon } from "./font-icons.js";
import { canSeePin } from "./pin-status.js";
import { PinCushionPixiHelpers } from "./pixi/pin-cushion-pixi-helpers.js";

const tr = (key) => game.i18n.localize(id + ".Live." + key);
const color = (hex) => Number.parseInt(String(hex).replace("#", ""), 16);
const number = (n, min, max, fallback) =>
  Number.isFinite(Number(n)) && n !== "" ? Math.min(max, Math.max(min, Number(n))) : fallback;

function hiddenReason({ draft, flags, world, zoom, note, authorId, gridless }, view) {
  if (zoom.enable) {
    const min = Number(pinStyle(draft, "minZoomLevel"));
    const max = Number(pinStyle(draft, "maxZoomLevel"));
    if (view.zoom < min || (max > 0 && view.zoom > Math.max(min, max))) return "zoomLimit";
  }
  if (!view.player) return;
  if (flags.showOnlyToGM) return "gmOnly";
  const reveal = world.revealedNotes && flags.usePinIsRevealed;
  if (reveal && !flags.pinIsRevealed) return "secret";
  if (
    view.user &&
    note &&
    !canSeePin({ ...draft, _source: { author: authorId } }, view.user, world.enableAdvancedPins, world.revealedNotes)
  )
    return "access";
  if (!note && view.user && world.enableAdvancedPins && !AdvancedPins.includesPlayer(flags, view.user.id))
    return "access";
  const distance = Number(pinStyle(draft, "visibleDistance"));
  if (!gridless && world.enableAdvancedPins && distance > 0 && view.distance > distance) return "range";
}

// Build fresh, inert nodes. The original HTML stays in a template, including any forms, roll links or scripts.
function staticContent(parent, source) {
  for (const node of source.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(node.textContent);
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches("script,style,iframe,object,form,button,svg,template"))
      continue;
    if (node.localName === "img") {
      staticImage(parent, node.getAttribute("src"));
    } else if (node.matches("p,br,hr,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,strong,b,em,i,s,u,code,pre")) {
      const element = document.createElement(node.localName);
      staticContent(element, node);
      parent.append(element);
    } else staticContent(parent, node);
  }
}

function staticImage(parent, path) {
  if (!path || !URL.canParse(path, document.baseURI)) return;
  const url = new URL(path, document.baseURI);
  if (url.origin !== location.origin) return;
  const image = document.createElement("img");
  image.alt = tr("missing");
  image.src = url.href;
  parent.append(image);
}

/** Show the selected viewer's Token layer content without creating a real map HUD. */
function tooltipPreview(panel, { draft, flags, world, preview }, view, reason) {
  panel.replaceChildren();
  const message = (key) => panel.replaceChildren(tr(key));
  const overlay = world.enableAdvancedPins && flags.overlayEnabled;
  if (reason) return message(reason);
  if (!overlay && !preview) return message("disabled");
  if (overlay && flags.overlayGMOnly && view.player) return message("gmOnly");
  if (view.player && !view.user) return message("choosePlayer");
  const user = view.player ? view.user : game.user;
  if (
    (draft.entry && game.journal.get(draft.entryId) !== draft.entry) ||
    (draft.page && draft.entry?.pages.get(draft.pageId) !== draft.page)
  )
    return message("error");
  const label =
    (user.isGM && world.noteGM && flags.gmNote) ||
    draft.text ||
    draft.page?.name ||
    draft.entry?.name ||
    game.i18n.localize("NOTE.Unknown");
  const data = PinCushionPixiHelpers.previewSource({ document: { ...draft, label } }, user);
  if (!data) return message("error");
  const box = document.createElement("div");
  box.className = "pc-live-body";
  PinCushionPixiHelpers.stylePreview(box, data.style);
  if (data.style.showTitle) {
    const heading = document.createElement("h4");
    heading.textContent = data.title;
    box.append(heading);
  }
  if (data.style.showDescription) {
    const template = document.createElement("template");
    template.innerHTML = data.html;
    if (!data.secrets) template.content.querySelectorAll(".secret:not(.revealed)").forEach((el) => el.remove());
    if (data.snippet != null) {
      const plain = template.content.textContent;
      box.append(plain.length > data.snippet ? plain.slice(0, data.snippet) + " ..." : plain);
    } else staticContent(box, template.content);
    staticImage(box, data.src);
  }
  if (box.hasChildNodes()) panel.append(box);
  else panel.textContent = tr("empty");
}

/** Never execute enriched journal HTML, links, rolls or navigation in a draft. */
function hoverCard(card, { draft, flags, preview, world, target }, view, label) {
  const overlay = world.enableAdvancedPins && flags.overlayEnabled;
  const allowed = !view.player || !target || (view.user && target.testUserPermission(view.user, "OBSERVER"));
  card.hidden = !view.hover || !allowed || (!overlay && !preview) || (overlay && flags.overlayGMOnly && view.player);
  if (card.hidden) return;
  card.replaceChildren();
  const text = overlay ? flags.overlayHtml : flags.tooltipCustomDescription;
  if (overlay || pinStyle(draft, "tooltipShowTitle")) {
    const title = document.createElement("strong");
    title.textContent = label;
    card.append(title);
  }
  const content = document.createElement("div");
  if (overlay || pinStyle(draft, "tooltipShowDescription")) {
    // Keep the sample generic for document content and private overlays.
    content.textContent =
      text && !view.player
        ? String(text)
            .replace(/<[^>]*>/g, " ")
            .trim()
            .slice(0, 120)
        : tr("example");
    card.append(content);
  }
  const image = overlay ? flags.overlayImage : flags.showImage && flags.showImageExplicitSource;
  if (image && /^(?:[a-z0-9._-]+\/)+[^?#:]+\.(?:png|webp|gif|jpe?g|svg)$/i.test(image) && !image.includes("..")) {
    const thumb = document.createElement("img");
    thumb.alt = "";
    thumb.src = image;
    thumb.addEventListener("error", () => thumb.remove(), { once: true });
    card.prepend(thumb);
  }
  const bg = overlay ? pinStyle(draft, "overlayBackground") : "";
  card.style.backgroundColor = /^#[0-9a-f]{6}$/i.test(bg) ? bg : "";
  const pos = pinStyle(draft, overlay ? "overlayPosition" : "tooltipPlacement");
  card.style.inset =
    (pos?.startsWith("s") ? "auto" : "5px") +
    " " +
    (pos?.includes("w") ? "auto" : "5px") +
    " " +
    (pos?.startsWith("s") ? "5px" : "auto") +
    " " +
    (pos?.includes("w") ? "5px" : "auto");
  card.style.maxWidth =
    Math.min(Number(overlay ? pinStyle(draft, "overlayMaxWidth") : flags.previewMaxWidth) || 300, 360) + "px";
}

function addLabel(group, source, view, layout, label, onlyText) {
  const { draft, flags, world } = source;
  const mode = pinStyle(draft, "labelVisibility");
  const visible = onlyText || mode === "always" || (mode === "away" ? !view.hover : mode !== "never" && view.hover);
  const base = new PIXI.TextStyle({ strokeThickness: 4, fontSize: 32, align: "center" });
  const style = PinCushion.labelStyle(draft, base, world.enableLabelEffects);
  style.fontSize = number(style.fontSize, 8, 128, 32);
  const text = new PIXI.Text(String(label).slice(0, 100), style);
  text.resolution = 1;
  text.updateText(true);
  const scale = AdvancedPins.labelScale(draft, text.style.fontSize, view.zoom, world) ?? 1;
  if (onlyText) {
    const mesh = group.addChild(TextPins.createMesh(text.texture, flags));
    mesh.scale.set(scale);
    const strips = TextPins.hitStrips(mesh);
    if (view.area) {
      const area = mesh.addChild(new PIXI.Graphics()).beginFill(0x44daff, 0.35);
      for (const strip of strips) area.drawShape(strip);
      area.endFill();
    }
    mesh.transform.updateLocalTransform();
    const matrix = mesh.localTransform.clone();
    return {
      text,
      hit: (x, y) => {
        const point = matrix.applyInverse({ x, y });
        return strips.some((strip) => strip.contains(point.x, point.y));
      },
    };
  } else {
    const { x, y } = getLabelOffsets(flags);
    const side = pinStyle(draft, "labelAnchor");
    text.anchor.set(side === "left" ? 1 : side === "right" ? 0 : 0.5, side === "top" ? 1 : side === "bottom" ? 0 : 0.5);
    const iconScale = PinZoom.iconScale({ document: draft }, view.zoom);
    const dx = (layout.custom ? layout.outer.x : (layout.size * layout.ratio) / 2) * iconScale + 12;
    const dy = (layout.custom ? layout.outer.y : layout.size / 2) * iconScale + 12;
    text.position.set(
      x + (side === "left" ? -dx : side === "right" ? dx : 0),
      y + (side === "top" ? -dy : side === "bottom" ? dy : 0),
    );
    text.scale.set(scale);
    text.alpha = visible ? 1 : 0;
    group.addChild(text);
  }
  return { text };
}

function addIcon(group, source, view, layout, texture, glyph) {
  const { draft, frame, world, flags } = source;
  const icon = group.addChild(new PIXI.Container());
  icon.scale.set(PinZoom.iconScale({ document: draft }, view.zoom));
  const { size, ratio, stroke, width, hit } = layout;
  const hidden = world.enableAdvancedPins && flags.hideIconForPlayers;
  const feedback = view.hover || view.selected;
  const shape = pixiShape(stroke);
  if (!hidden && frame.backgroundMode !== "none") {
    const custom = frame.backgroundMode === "custom";
    icon
      .addChild(new PIXI.Graphics())
      .beginFill(custom ? color(frame.backgroundColor) : 0, custom ? frame.backgroundOpacity / 100 : 0.4)
      .drawShape(shape)
      .endFill();
  }
  if (texture && (!hidden || !view.player)) {
    const sprite = icon.addChild(new PIXI.Sprite(texture));
    sprite.anchor.set(0.5);
    sprite.width = size * ratio;
    sprite.height = size;
    sprite.alpha = hidden ? 0.4 : 1;
    let tint = (glyph && flags.fontIconColor) || pinStyle(draft, "iconTint") || "#ffffff";
    if (world.revealedNotes && flags.usePinIsRevealed) {
      const reveal = view.player
        ? view.user && source.target?.testUserPermission(view.user, "LIMITED")
          ? world.revealedNotesTintColorLink
          : world.revealedNotesTintColorNotLink
        : flags.pinIsRevealed
          ? world.revealedNotesTintColorRevealed
          : world.revealedNotesTintColorNotRevealed;
      if (reveal) tint = reveal;
    }
    sprite.tint = foundry.utils.Color.from(tint);
  }
  if (!hidden && (width || feedback)) {
    const tint = feedback ? CONFIG.Canvas.dispositionColors.CONTROLLED : layout.custom ? color(frame.frameColor) : 0;
    const alpha = !feedback && layout.custom ? frame.frameOpacity / 100 : 1;
    icon
      .addChild(new PIXI.Graphics())
      .lineStyle({ width: width || 2, color: tint, alpha, join: PIXI.LINE_JOIN.ROUND })
      .drawShape(pixiShape(stroke));
  }
  const area = hit ? pixiShape(hit) : new PIXI.Rectangle((-size * ratio) / 2, -size / 2, size * ratio, size);
  if (view.area)
    icon.addChild(new PIXI.Graphics()).lineStyle(2, 0x68ecff).beginFill(0x44daff, 0.24).drawShape(area).endFill();
  const scale = icon.scale.x;
  return (x, y) => area.contains(x / scale, y / scale);
}

/** Render a bounded snapshot using the existing renderer without adding a placeable or switching layers. */
export async function drawPreview(source, view, { canvasEl, stage, status, card, tooltip, active }) {
  const { draft, world, flags } = source;
  const reason = hiddenReason(source, view);
  if (card) card.hidden = true;
  if (tooltip) tooltipPreview(tooltip, source, view, reason);
  stage.title = "";
  status.textContent = reason ? tr(reason) : "";
  canvasEl.hidden = !!reason;
  if (reason) return;
  const playerIcon = view.player && world.playerIconAutoOverride && pinStyle(draft, "PlayerIconState");
  const file = playerIcon ? pinStyle(draft, "PlayerIconPath") : flags.image;
  const onlyText = world.enableTextPins && flags.textOnly;
  const glyph = !playerIcon && findIcon(flags.fontIcon);
  const showName = !view.player || (view.user && source.target?.testUserPermission(view.user, "LIMITED"));
  const label =
    (!view.player && world.noteGM && flags.gmNote) || source.text || (showName && source.target?.name) || tr("sample");
  const size = number(flags.iconSize || flags.newPinSize, 32, 4096, 40);
  const layout = frameLayout(source.frame, size, number(flags.ratio, 1, 10, 1), canvas.dimensions.uiScale);
  let texture;
  if (!onlyText && !flags.pinIsTransparent) {
    if (glyph) texture = await createGlyphTexture(glyph);
    else if (file && new URL(file, document.baseURI).origin === location.origin)
      texture = await foundry.canvas.loadTexture(file);
  }
  const group = new PIXI.Container();
  let renderTexture, text;
  try {
    if (!active()) return;
    if (!onlyText && !flags.pinIsTransparent && !texture) status.textContent = tr("missing");
    const target = onlyText ? null : addIcon(group, source, view, layout, texture, glyph);
    const result = addLabel(group, source, view, layout, label, onlyText);
    text = result.text;
    const hit = target ?? result.hit;
    const box = group.getLocalBounds();
    const w = stage.clientWidth,
      h = stage.clientHeight;
    const scale = Math.min(view.zoom, (w - 14) / Math.max(1, box.width), (h - 12) / Math.max(1, box.height));
    if (!Number.isFinite(scale) || scale <= 0) return;
    stage.title = scale < view.zoom ? tr("fit") : "";
    const cx = w / 2 - (box.x + box.width / 2) * scale;
    const cy = h / 2 - (box.y + box.height / 2) * scale;
    group.position.set(cx, cy);
    group.scale.set(scale);
    const renderer = canvas.app.renderer;
    renderTexture = PIXI.RenderTexture.create({ width: w, height: h, resolution: 1 });
    renderer.render(group, { renderTexture, clear: true });
    const snapshot = renderer.extract.canvas(renderTexture);
    canvasEl.width = w;
    canvasEl.height = h;
    canvasEl.getContext("2d").drawImage(snapshot, 0, 0, w, h);
    if (card) hoverCard(card, source, view, label);
    return (x, y) => hit((x - cx) / scale, (y - cy) / scale);
  } finally {
    renderTexture?.destroy(true);
    text?.destroy(true);
    group.destroy({ children: true, texture: false, baseTexture: false });
    if (glyph) texture?.destroy(true);
  }
}
