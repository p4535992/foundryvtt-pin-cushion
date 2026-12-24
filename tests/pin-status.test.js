/** Verify the link and audience combinations shown in the GM's pin legend. */
import assert from "node:assert/strict";
import test from "node:test";
import { AdvancedPins } from "../src/scripts/advanced-pins.js";
import { iconStyle } from "../src/scripts/icon-style.js";
import { frameLayout } from "../src/scripts/pin-frame.js";
import { pinAudience, pinLinkKind, PinStatus } from "../src/scripts/pin-status.js";

const players = [{ id: "p1" }, { id: "p2" }];

test("frame padding and pointer margins leave the artwork and the GM status bounds independent", () => {
  const style = {
    frameMode: "custom",
    frameShape: "circle",
    framePadding: 10,
    frameWidth: 2,
    interactionMode: "native",
    interactionPadding: 8,
  };
  const native = frameLayout(style, 40);
  assert.equal(native.hit, null);
  assert.equal(native.size, 40);
  assert.equal(native.stroke.x, 30);
  assert.equal(native.outer.y, 31);
  const match = frameLayout({ ...style, interactionMode: "frame" }, 40);
  assert.deepEqual(match.hit, native.outer);
  const extra = frameLayout({ ...style, interactionMode: "custom" }, 40);
  assert.deepEqual(extra.outer, native.outer);
  assert.deepEqual(extra.stroke, native.stroke);
  assert.equal(extra.hit.x, 39);
  assert.equal(extra.hit.y, 39);
  const hidden = frameLayout({ ...style, frameMode: "none", interactionMode: "custom" }, 40);
  assert.equal(hidden.stroke.type, "rounded");
  assert.equal(hidden.width, 0);
  assert.equal(hidden.hit.x, 28);
});

test("frame geometry preserves regular polygons and separates the two hexagon orientations", () => {
  const layout = (frameShape, ratio = 1) =>
    frameLayout(
      { frameMode: "custom", frameShape, framePadding: 0, frameWidth: 2, interactionMode: "frame" },
      60,
      ratio,
    );
  const flat = layout("hexFlat");
  const point = layout("hexPoint");
  assert.equal(flat.stroke.points.length, 12);
  assert.equal(flat.stroke.y, 30);
  assert.equal(flat.stroke.x, point.stroke.y);
  assert.equal(point.stroke.x, 30);
  assert.equal(layout("diamond").stroke.x, 30 * Math.SQRT2);
  assert.equal(layout("rounded", 2).stroke.y, 30);
  assert.equal(layout("square", 2).stroke.y, 60);
  assert.equal(layout("circle", 2).stroke.y, 60);
  assert.equal(layout("ellipse").stroke.x, 42);
});

test("black frames toggle independently of advanced controls and preserve native highlights", (t) => {
  const settings = { enableAdvancedPins: false, frameMode: "native", backgroundMode: "none" };
  const previous = globalThis.game;
  globalThis.game = { settings: { get: (_id, key) => settings[key] } };
  t.after(() => {
    if (previous === undefined) delete globalThis.game;
    else globalThis.game = previous;
  });
  const flags = {};
  const border = { tint: 0, renderable: true };
  const bg = { tint: 0, alpha: 0.4 };
  const note = { document: document(flags), controlIcon: { border, bg } };
  const scene = {};
  note.document.parent.flags = { "pin-cushion": scene };
  const visible = () => {
    AdvancedPins.applyAppearance(note);
    return border.renderable;
  };
  assert.equal(visible(), true);
  assert.equal(bg.alpha, 0);
  scene.frameMode = "none";
  scene.backgroundMode = "custom";
  scene.backgroundColor = "#1a2277";
  scene.backgroundOpacity = 72;
  assert.equal(visible(), false);
  assert.deepEqual(bg, { tint: 0x1a2277, alpha: 0.72 });
  border.tint = 0xffaa00;
  assert.equal(visible(), true);
  border.tint = 0;
  assert.equal(visible(), false);
  flags.frameMode = "native";
  flags.hasBackground = true;
  assert.equal(visible(), true);
  assert.deepEqual(bg, { tint: 0, alpha: 0.4 });
  delete flags.frameMode;
  delete scene.frameMode;
  flags.hideBorder = true;
  assert.equal(visible(), false);
  flags.hideBorder = false;
  assert.equal(visible(), true);

  // A border hidden by another module must stay hidden.
  border.renderable = false;
  scene.frameMode = "none";
  assert.equal(visible(), false);
  scene.frameMode = "inherit";
  assert.equal(visible(), false);

  Object.assign(scene, { frameMode: "custom", frameWidth: 6, frameColor: "#112233", frameOpacity: 50 });
  Object.assign(flags, { frameMode: "inherit", hideBorder: true, frameWidth: 10, backgroundMode: "none" });
  const inherited = iconStyle(note.document.parent, flags);
  assert.equal(inherited.frameMode, "custom");
  assert.equal(inherited.frameColor, "#112233");
  assert.equal(inherited.frameWidth, 6);
  assert.equal(inherited.frameOpacity, 50);
  assert.equal(inherited.backgroundMode, "none");
  Object.assign(flags, { frameMode: "custom", frameOpacity: 0, backgroundMode: "inherit" });
  const custom = iconStyle(note.document.parent, flags);
  assert.equal(custom.frameOpacity, 0);
  assert.equal(custom.frameWidth, 10);
  assert.equal(custom.backgroundColor, "#1a2277");
  assert.equal(custom.backgroundOpacity, 72);
});

test("the GM overlay draws an opaque outlined stroke without changing the icon", (t) => {
  const strokes = [];
  class Graphics {
    clear() {
      strokes.length = 0;
      return this;
    }
    lineStyle(...args) {
      strokes.push(args);
      return this;
    }
    drawRect(...args) {
      strokes.push(args);
      return this;
    }
  }
  const gm = { isGM: true };
  const layer = { active: true };
  const settings = {
    enablePinStatusBorders: true,
    showPinStatusBorders: true,
    enableAdvancedPins: false,
    revealedNotes: false,
  };
  const globals = {
    game: { user: gm, users: [{ role: 1 }], settings: { get: (_id, key) => settings[key] } },
    canvas: { notes: layer, stage: { scale: { x: 2 } } },
    PIXI: { Graphics },
    CONST: { USER_ROLES: { PLAYER: 1 } },
  };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }
  const doc = Object.assign(document(), { id: "pin", x: 20, y: 30 });
  doc._source.author = null;
  const icon = Object.freeze({ icon: Object.freeze({ tint: 0xdd6262, alpha: 0.6, texture: "custom.svg" }) });
  const note = {
    document: doc,
    controlIcon: icon,
    bounds: { x: 10, y: 20, width: 20, height: 20 },
    children: [],
    addChild(child) {
      this.children.push(child);
      child.parent = this;
      return child;
    },
  };
  PinStatus.refresh(note);
  assert.deepEqual(strokes, [
    [3.5, 0x141820, 1],
    [-12.5, -12.5, 25, 25],
    [2, 0xffffff, 1],
    [-12.5, -12.5, 25, 25],
  ]);
  const [frame] = note.children;
  assert.equal(frame.eventMode, "none");
  assert.equal(frame.visible, true);
  settings.enablePinStatusBorders = false;
  PinStatus.refresh(note);
  assert.equal(frame.visible, false);
  settings.showPinStatusBorders = false;
  settings.enablePinStatusBorders = true;
  PinStatus.refresh(note);
  assert.equal(frame.visible, false);
  settings.showPinStatusBorders = true;
  PinStatus.refresh(note);
  assert.equal(frame.visible, true);
  layer.active = false;
  PinStatus.refresh(note);
  assert.equal(frame.visible, false);
  layer.active = true;
  gm.isGM = false;
  PinStatus.refresh(note);
  assert.equal(frame.visible, false);
  gm.isGM = true;
  PinStatus.refresh(note);
  assert.equal(frame.visible, true);
  assert.equal(note.children.length, 1);
  assert.equal(note.controlIcon, icon);
});

function document(flags = {}) {
  return {
    flags: { "pin-cushion": flags },
    _source: { author: "gm" },
    author: { isGM: true },
    parent: { grid: { type: 1 } },
  };
}

test("saved entry, page and heading links require their parents", () => {
  const doc = document();
  doc.flags.anchor = { slug: "cave" };
  assert.equal(pinLinkKind(doc), "unlinked");
  doc.entryId = "journal";
  assert.equal(pinLinkKind(doc), "journal");
  doc.pageId = "page";
  assert.equal(pinLinkKind(doc), "heading");
  doc.flags.anchor.slug = "";
  assert.equal(pinLinkKind(doc), "page");
});

test("the roster uses the page's actual permission, with native note author and unlinked fallbacks", () => {
  const doc = document();
  const access = () => pinAudience(doc, players, false, false);
  assert.equal(access(), "none");
  doc._source.author = null;
  assert.equal(access(), "all");
  doc._source.author = "gm";
  doc.entry = { testUserPermission: () => true };
  assert.equal(access(), "all");
  doc.page = { testUserPermission: (user, level) => user === players[0] && level === "LIMITED" };
  assert.equal(access(), "limited");
  doc.author = players[1];
  assert.equal(access(), "all");
});

test("reveals, GM-only pins, selection and range follow world switches and precedence", (t) => {
  const saved = globalThis.CONST;
  globalThis.CONST = { GRID_TYPES: { GRIDLESS: 0 } };
  t.after(() => {
    if (saved === undefined) delete globalThis.CONST;
    else globalThis.CONST = saved;
  });
  const doc = document({
    usePinIsRevealed: true,
    pinIsRevealed: true,
    visibilityMode: "selected",
    visibleUsers: ["p1"],
  });
  const flags = doc.flags["pin-cushion"];
  const access = (advanced, reveals) => pinAudience(doc, players, advanced, reveals);
  assert.equal(access(false, false), "none");
  assert.equal(access(false, true), "all");
  assert.equal(access(true, true), "limited");
  flags.pinIsRevealed = false;
  assert.equal(access(true, true), "none");
  assert.equal(access(true, false), "limited");
  flags.visibleUsers = [];
  assert.equal(access(true, false), "none");
  flags.visibilityMode = "except";
  assert.equal(access(true, false), "all");
  flags.visibleDistance = 5;
  assert.equal(access(true, false), "limited");
  doc.parent.grid.type = 0;
  assert.equal(access(true, false), "all");
  flags.showOnlyToGM = true;
  assert.equal(access(true, false), "none");
  assert.equal(pinAudience(document(), [], true, true), "none");
});
