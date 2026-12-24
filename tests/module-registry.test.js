/**
 * Verify the runtime API alias and serialized manifest flag.
 * @module
 */

import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { iconStyleFields, noteGroups, optionChanges, playerOptions, sceneOptions } from "../src/scripts/pin-options.js";
import { canReadPage, cardBounds, noteReference } from "../src/scripts/journals/reference-data.js";
import { isQuestPage, previewBody } from "../src/scripts/journals/page-preview.js";
import { MODULE_ID } from "../src/scripts/constants.js";
import { pinStyle, refreshAppearance } from "../src/scripts/appearance.js";
import { portablePreset, presetsEnabled, registerPresets, validatePreset } from "../src/scripts/scene-presets.js";
import { captureContent, reviewContent } from "../src/scripts/pin-content.js";
import { exportPinPreset, pinStylePatch, readPinPreset } from "../src/scripts/pin-presets.js";
import { registerModuleApi, registerModuleSocket } from "../src/scripts/module-registry.js";

test("reference cards respect parent and page permissions and limit image access", () => {
  const permission = (user, level) => user === level;
  const page = {
    documentName: "JournalEntryPage",
    type: "text",
    testUserPermission: permission,
    parent: { testUserPermission: permission },
  };
  assert.equal(canReadPage(page, "OBSERVER"), true);
  assert.equal(canReadPage(page, "LIMITED"), false);
  assert.equal(canReadPage({ ...page, type: "image" }, "LIMITED"), true);
  assert.equal(canReadPage({ ...page, type: "pdf" }, "LIMITED"), false);
  assert.equal(canReadPage({ ...page, parent: { testUserPermission: () => false } }, "OBSERVER"), false);
  assert.equal(canReadPage({ ...page, testUserPermission: () => false }, "OBSERVER"), false);
  assert.equal(canReadPage(null, "OBSERVER"), false);
});

test("Simple Quest objectives and rewards stay out of player cards and map previews", () => {
  assert.equal(isQuestPage({ type: "simple-quest.quest" }), true);
  assert.equal(isQuestPage({ type: "monks-enhanced-journal.person" }), false);
  const quest = {
    type: "simple-quest.quest",
    text: { content: "mission and secret objectives" },
    system: { html: { content: "unrevealed reward" } },
  };
  assert.equal(previewBody(quest, { isGM: false }), "");
  assert.equal(previewBody({ ...quest, isOwner: true }, { isGM: false }), "");
  assert.equal(previewBody(quest, { isGM: true }), quest.text.content);
  assert.equal(previewBody({ ...quest, type: "monks-enhanced-journal.person" }, { isGM: false }), quest.text.content);
});

test("reference card geometry stays within the new viewport", () => {
  assert.deepEqual(cardBounds({ left: 1450, top: 850, width: 420, height: 470 }, 1080, 720), {
    left: 660,
    top: 250,
    width: 420,
    height: 470,
  });
  assert.deepEqual(cardBounds({ left: -3, top: 15, width: 1200, height: 1200 }, 340, 440), {
    left: 0,
    top: 0,
    width: 340,
    height: 440,
  });
});

test("map references resolve overrides and preserve the map note's linked section", (t) => {
  const old = globalThis.game;
  globalThis.game = { user: {}, settings: { get: (_module, k) => k === "enableJournalAnchorLink" } };
  t.after(() => {
    if (old === undefined) delete globalThis.game;
    else globalThis.game = old;
    refreshAppearance();
  });
  const parent = { testUserPermission: () => true };
  const page = {
    documentName: "JournalEntryPage",
    type: "text",
    uuid: "JournalEntry.j.JournalEntryPage.p",
    testUserPermission: () => true,
    parent,
  };
  const settings = { referenceCards: true, referenceSection: true, referenceOpen: false, referenceButton: true };
  const flags = {};
  const note = {
    isVisible: true,
    document: {
      id: "n",
      page,
      pageId: "p",
      parent: { flags: { [MODULE_ID]: settings } },
      flags: { [MODULE_ID]: flags, anchor: { slug: "detail" } },
    },
  };
  assert.equal(noteReference(note).anchor, "detail");
  flags.referenceSection = false;
  assert.equal(noteReference(note).anchor, "");
  flags.tooltipCustomDescription = "custom";
  assert.equal(noteReference(note, true).preview, true);
  flags.referenceCards = false;
  assert.equal(noteReference(note), undefined);
  flags.referenceCards = true;
  note.isVisible = false;
  assert.equal(noteReference(note), undefined);
  const entry = { portable: true, style: settings };
  assert.deepEqual(pinStylePatch(entry, new Set(["reference"])), {
    reference: { enabled: true, openOnActivate: false, previewButton: true, linkedSection: true },
  });
  assert.deepEqual(pinStylePatch(entry, new Set(["preview"])), {});
});

test("the public pin specification covers every note sheet control", () => {
  const templates = new URL("../src/templates/", import.meta.url);
  const keys = new Set(["gmNote", "tooltipPlacement", "tooltipColor"]); // Controls built in the render hook.
  // The new selectors replace these checkboxes, but existing macros still use the boolean flags.
  keys.add("hideBorder");
  keys.add("hasBackground");
  for (const file of readdirSync(templates).filter((name) => /^note-.*\.hbs$/.test(name))) {
    const form = readFileSync(new URL(file, templates), "utf8");
    if (form.includes("data-pc-icon-style")) for (const key of Object.keys(iconStyleFields)) keys.add(key);
    for (const match of form.matchAll(/(?:flags\.pin-cushion\.|pcNoteToggle key=")(\w+)/g)) keys.add(match[1]);
  }
  const bindings = Object.values(noteGroups)
    .flatMap((group) => Object.values(group))
    .filter((field) => field.flag);
  assert.deepEqual(bindings.map((field) => field.key).sort(), [...keys].sort());
  assert.deepEqual([...playerOptions].sort(), ["fontIcon", "fontIconColor", "labelVisibility"]);
});

test("scene and pin styles accept the same modes, colors and bounds", () => {
  const icon = Object.fromEntries(Object.entries(noteGroups.icon).map(([name, field]) => [name, field.type]));
  assert.equal(noteGroups.icon.background.key, "hasBackground");
  assert.equal(noteGroups.icon.hideBorder.key, "hideBorder");
  for (const fields of [icon, sceneOptions]) {
    const style = {
      frameMode: "custom",
      frameShape: "hexFlat",
      framePadding: 100,
      interactionMode: "custom",
      interactionPadding: 0,
      frameColor: "#77244c",
      frameWidth: 10,
      frameOpacity: 0,
      backgroundMode: "inherit",
      backgroundColor: "#18484d",
      backgroundOpacity: 100,
    };
    const patch = optionChanges(style, fields, "style");
    for (const [key, value] of Object.entries(style)) assert.equal(patch["style." + key], value);
    for (const invalid of [
      { frameWidth: 0 },
      { frameWidth: 11 },
      { frameWidth: 1.5 },
      { frameOpacity: -1 },
      { backgroundOpacity: 101 },
      { frameMode: "invalid" },
      { frameShape: "star" },
      { framePadding: -1 },
      { framePadding: 101 },
      { interactionMode: "none" },
      { interactionPadding: 0.1 },
      { interactionPadding: 101 },
      { backgroundColor: "#12" },
    ]) {
      assert.throws(() => optionChanges(invalid, fields, "style"), TypeError);
    }
  }
});

test("v2 styles resolve inherited values and transfer relative icons and distance and zoom limits", (t) => {
  const previous = globalThis.game;
  const defaults = { labelColor: "#223344", labelFontSize: 24, tooltipShowTitle: true, frameMode: "native" };
  globalThis.game = { settings: { get: (_id, key) => defaults[key] } };
  t.after(() => {
    if (previous === undefined) delete globalThis.game;
    else globalThis.game = previous;
    refreshAppearance();
  });
  const local = {
    labelFontSize: 40,
    tooltipShowTitle: false,
    overlayHideDelay: 0,
    frameMode: "custom",
    frameShape: "hexPoint",
    framePadding: 12,
    interactionMode: "custom",
    interactionPadding: 15,
    newPinIcon: "worlds/private/marker.webp",
    PlayerIconPath: "worlds/private/secret.webp",
    PlayerIconState: true,
    visibleDistance: 25,
    referenceOpen: true,
    referenceButton: false,
    lockPinDrag: true,
    minZoomLevel: 0.3,
    pinZoom: { enable: true, minScale: 0.75, maxScale: 1.2, zoomFloor: 0.3, zoomCeil: 3, hudScale: 0.8 },
  };
  const flags = {};
  const doc = {
    fontSize: 32,
    textColor: "#ffffff",
    flags: { [MODULE_ID]: flags },
    parent: { flags: { [MODULE_ID]: local } },
  };
  assert.equal(pinStyle(doc, "labelFontSize"), 40);
  flags.nativeOverrides = { labelFontSize: true };
  assert.equal(pinStyle(doc, "labelFontSize"), 32);
  const file = portablePreset(local, 100);
  const style = validatePreset(JSON.parse(JSON.stringify(file)));
  assert.equal(style.labelFontSize, 40);
  assert.equal(style.tooltipShowTitle, false);
  assert.equal(style.overlayHideDelay, 0);
  assert.equal(style.labelColor, "#223344");
  defaults.labelColor = "#33aaff";
  refreshAppearance();
  assert.equal(pinStyle(doc, "labelColor"), "#33aaff");
  assert.equal(file.style.labelColor, "#223344");
  const pin = { style: { image: local.newPinIcon, iconSize: 74, ratio: 1.2, textBend: 0, textOnly: false } };
  const exported = exportPinPreset(pin, doc.parent);
  assert.equal(exported.style.labelColor, "#33aaff");
  assert.equal(exported.style.labelFontSize, 40);
  assert.equal(exported.style.iconSize, 74);
  const legacy = { ...file, style: { ...style } };
  for (const key of ["frameShape", "framePadding", "interactionMode", "interactionPadding"]) {
    assert.equal(style[key], local[key]);
    assert.equal(exported.style[key], local[key]);
    delete legacy.style[key];
  }
  assert.deepEqual(validatePreset(legacy), legacy.style);
  const patch = pinStylePatch(readPinPreset(exported), new Set(["icon"]));
  assert.equal(patch.icon.frameShape, "hexPoint");
  assert.equal(patch.icon.interactionPadding, 15);
  assert.equal(exported.style.textBend, 0);
  assert.equal(exported.style.textOnly, false);
  assert.equal(exported.style.tooltipShowTitle, false);
  assert.equal(exported.version, 2);
  assert.equal(exported.style.image, local.newPinIcon);
  assert.equal(exported.style.PlayerIconPath, local.PlayerIconPath);
  assert.equal(exported.style.PlayerIconState, true);
  assert.equal(exported.style.visibleDistance, 25);
  assert.equal(exported.style.referenceOpen, true);
  assert.equal(style.referenceButton, false);
  assert.throws(() => validatePreset({ ...file, style: { ...style, referenceOpen: "true" } }));
  assert.equal(exported.style.minZoomLevel, 0.3);
  assert.equal(exported.style.maxZoomLevel, 0);
  assert.equal("pinZoom" in exported.style, false);
  assert.equal(pin.style.image, local.newPinIcon);
  assert.equal(Object.hasOwn(pin.style, "labelColor"), false);
  const imported = readPinPreset(JSON.parse(JSON.stringify(exported)));
  assert.deepEqual(exportPinPreset(imported, {}), exported);
  assert.equal(file.version, 2);
  for (const key of ["newPinIcon", "PlayerIconPath", "PlayerIconState", "visibleDistance", "minZoomLevel", "pinZoom"])
    assert.deepEqual(style[key], local[key]);
  const adapted = readPinPreset(file);
  assert.equal(adapted.style.image, local.newPinIcon);
  assert.equal("pinZoom" in adapted.style, false);
  assert.deepEqual(file.style.pinZoom, local.pinZoom);
  const cleared = exportPinPreset(
    { style: { visibleDistance: 0, minZoomLevel: 0, PlayerIconState: false } },
    doc.parent,
  );
  assert.equal(cleared.style.visibleDistance, 0);
  assert.equal(cleared.style.minZoomLevel, 0);
  assert.equal(cleared.style.PlayerIconState, false);
  for (const key of ["visibleUsers", "ownership", "newPinSize", "lockPinDrag", "noteConfigProfile", "entryId"]) {
    assert.equal(Object.hasOwn(style, key), false);
    assert.throws(() => validatePreset({ ...file, style: { ...style, [key]: true } }));
  }
  assert.throws(() => validatePreset({ ...file, version: 1 }));
  assert.throws(() => validatePreset({ ...file, version: 3 }));
  assert.throws(() => validatePreset({ ...file, style: { ...style, labelFontSize: 300 } }));
  assert.throws(() => validatePreset({ ...file, style: { ...style, labelFont: "worlds/secret" } }));
  assert.throws(() => validatePreset({ ...file, style: { ...style, frameOpacity: null } }));
});

test("pin import accepts scene styles and rejects nonvisual or malformed data", () => {
  const file = JSON.parse(readFileSync(new URL("../wiki/presets/city.json", import.meta.url), "utf8"));
  assert.deepEqual(readPinPreset(file), { portable: true, style: file.style });
  const pin = { ...file, format: "pin-cushion.pin-style", style: { ...file.style, fontIcon: "solid:castle" } };
  assert.equal(readPinPreset(pin).style.fontIcon, "solid:castle");
  assert.throws(() => readPinPreset({ ...pin, version: 3 }));
  assert.throws(() => readPinPreset({ ...pin, name: "Library name" }));
  assert.throws(() => readPinPreset({ ...pin, style: { iconSize: 64 } }));
  for (const [key, value] of Object.entries({
    image: "worlds/private/marker.webp",
    overlayHtml: "<p>text</p>",
    visibleUsers: ["user"],
    entryId: "journal",
    gmNote: "private",
    text: "pin",
    labelFontSize: 2000,
    frameMode: "inherit",
    iconSize: -1,
    textOnly: null,
    fontIcon: "solid:<script>",
  })) {
    assert.throws(() => readPinPreset({ ...pin, style: { ...pin.style, [key]: value } }), undefined, key);
  }
});

test("v2 imports check image paths and zoom ranges before saving", () => {
  const file = JSON.parse(readFileSync(new URL("../wiki/presets/city.json", import.meta.url), "utf8"));
  const scene = (options) => validatePreset({ ...file, version: 2, style: { ...file.style, ...options } });
  const pin = (options) =>
    readPinPreset({ format: "pin-cushion.pin-style", version: 2, style: { ...file.style, ...options } });
  for (const path of [
    "https://example.org/a.png",
    "//example.org/a.png",
    "../a.png",
    "%2e%2e/a.png",
    "a.png?token=key",
    "a.html",
    "file:///a.svg",
  ]) {
    assert.throws(() => scene({ newPinIcon: path }));
    assert.throws(() => pin({ image: path }));
    assert.throws(() => pin({ PlayerIconState: true, PlayerIconPath: path }));
  }
  assert.equal(pin({ image: "icons/my%20town.svg" }).style.image, "icons/my%20town.svg");
  assert.throws(() => pin({ minZoomLevel: 2, maxZoomLevel: 1 }));
  assert.throws(() => pin({ visibleDistance: -1 }));
  assert.throws(() => scene({ pinZoom: { minScale: 2, maxScale: 1 } }));
  assert.throws(() => scene({ pinZoom: { zoomFloor: 4, zoomCeil: 2 } }));
  assert.throws(() => scene({ pinZoom: { pinLocker: true } }));
  assert.throws(() => scene({ pinZoom: { enable: null } }));
  assert.throws(() => pin({ PlayerIconState: true }));
});

test("version 3 stores public content separately and batch edits only use style", () => {
  const { style } = JSON.parse(readFileSync(new URL("../wiki/presets/city.json", import.meta.url), "utf8"));
  const content = {
    text: "Gate",
    entryId: "journal",
    pageId: "tower",
    anchor: "west",
    destinationSceneId: "city",
    tooltipCustomDescription: "Inside the gate",
    overlayHtml: "<p><strong>Open</strong></p>",
    overlayImage: "icons/svg/door-open.svg",
    overlayEnabled: true,
    previewLinkedSection: true,
  };
  const entry = { portable: true, style, content };
  const file = exportPinPreset(entry);
  assert.equal(file.version, 3);
  assert.deepEqual(readPinPreset(JSON.parse(JSON.stringify(file))), entry);
  assert.equal(exportPinPreset({ portable: true, style }).version, 2);
  assert.throws(() => readPinPreset({ ...file, version: 2 }));
  assert.throws(() => readPinPreset({ ...file, style: { ...style, text: "wrong group" } }));
  const groups = new Set(Object.keys(noteGroups));
  assert.deepEqual(pinStylePatch(entry, groups), pinStylePatch({ portable: true, style }, groups));
  for (const bad of [
    null,
    {},
    [],
    { pageId: "missing" },
    { anchor: "missing" },
    { entryId: 0 },
    { text: null },
    { entryId: "journal", pageId: "page", previewArtwork: "JournalEntry.other.JournalEntryPage.page#abc" },
    { destinationSceneId: "wrong.id" },
    { overlayGMOnly: false },
    { gmNote: "secret" },
    { overlayPage: "private" },
    { visibleUsers: ["player"] },
    { ownership: {} },
    { overlayImage: "../private.png" },
    { showImageExplicitSource: "https://example.org/a.png" },
    { overlayHtml: '<section class="secret">secret</section>' },
    { tooltipCustomDescription: '<img src="local.png">' },
    { overlayHtml: "@UUID[User.private]" },
    { tooltipCustomDescription: "@Macro[test]" },
    { text: "<strong>unsafe</strong>" },
    { overlayEnabled: "true" },
    { previewLinkedSection: true },
    { tooltipCustomDescription: "x".repeat(24577) },
  ])
    assert.throws(() => readPinPreset({ ...file, content: bad }));
});

test("capture reads draft links and public fields without GM-only data or fallback titles", () => {
  const inputs = new Map([
    ["text", { value: "" }],
    ["flags.anchor.slug", { value: "new-heading" }],
    ["flags.pin-cushion.overlayGMOnly", { type: "checkbox", checked: true }],
    ["flags.pin-cushion.tooltipCustomDescription", { value: "Public draft", dataset: {} }],
  ]);
  const form = {
    elements: { entryId: { value: "book" }, pageId: { value: "page" }, namedItem: (key) => inputs.get(key) },
    querySelector: (selector) => inputs.get(selector.split('"')[1]),
  };
  const note = { text: "Title", entryId: "book", pageId: "page", flags: { anchor: { slug: "old" } } };
  const flags = {
    overlayEnabled: true,
    overlayHtml: "secret",
    overlayPage: "hidden",
    gmNote: "GM",
    visibleUsers: ["a"],
    tooltipCustomDescription: "old",
  };
  assert.deepEqual(captureContent(form, note, flags), {
    entryId: "book",
    pageId: "page",
    anchor: "new-heading",
    previewLinkedSection: false,
    tooltipCustomDescription: "Public draft",
    showImage: false,
  });
});

test("review skips missing document groups and checks the original preset again after restoration", async (t) => {
  const previous = { game: globalThis.game, foundry: globalThis.foundry };
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  const journal = new Map(),
    scenes = new Map();
  globalThis.game = {
    journal,
    scenes,
    user: { isGM: true },
    i18n: { localize: (key) => key },
    settings: { get: () => false },
  };
  globalThis.foundry = { utils: { fromUuid: async (path) => (path === "Scene.city" ? scenes.get("city") : null) } };
  const content = Object.freeze({
    text: "Gate",
    entryId: "book",
    pageId: "page",
    destinationSceneId: "city",
    tooltipCustomDescription: "See @UUID[Scene.city]",
    showImage: false,
    overlayEnabled: true,
    overlayHtml: "<p>Guard</p>",
  });
  const initial = await reviewContent(content, true);
  assert.deepEqual(initial.values, { text: "Gate" });
  assert.deepEqual(initial.missing, ["JournalEntry.book.JournalEntryPage.page", "Scene.city"]);
  assert.equal(initial.protectedOverlay, true);
  const pages = new Map();
  journal.set("book", { name: "Gate book", visible: true, pages });
  scenes.set("city", { name: "City", visible: true });
  pages.set("page", { name: "Tower", visible: false });
  assert.equal((await reviewContent(content)).values.entryId, undefined);
  pages.get("page").visible = true;
  const resolved = await reviewContent(content);
  assert.deepEqual(resolved.missing, []);
  assert.deepEqual(resolved.values, content);
  const heading = await reviewContent({ ...content, anchor: "unavailable" });
  assert.equal(heading.values.entryId, undefined);
  assert.deepEqual(heading.missing, ["JournalEntry.book.JournalEntryPage.page#unavailable"]);
  assert.deepEqual((await reviewContent(content, false, true)).values, {});
});

test("the world preset switch defaults on and updates open panels without changing either library", (t) => {
  const previous = { game: globalThis.game, document: globalThis.document, Hooks: globalThis.Hooks };
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  const registered = new Map();
  const panels = [{}, {}, {}];
  const hooks = new Map();
  let enabled;
  globalThis.Hooks = { on: (key, fn) => hooks.set(key, fn) };
  globalThis.document = { querySelectorAll: () => panels };
  globalThis.game = {
    settings: {
      register: (id, key, options) => registered.set(id + "." + key, options),
      get: (id, key) => enabled ?? registered.get(id + "." + key).default,
    },
  };
  registerPresets();
  const key = MODULE_ID + ".enablePresets";
  const setting = registered.get(key);
  assert.equal(setting.scope, "world");
  assert.equal(setting.config, true);
  assert.equal(setting.type, Boolean);
  assert.equal(presetsEnabled(), true);
  for (const value of [false, true, false]) {
    enabled = value;
    setting.onChange(value);
    assert.equal(presetsEnabled(), value);
    assert.ok(panels.every((panel) => panel.hidden === !value));
  }
  assert.equal(registered.get(MODULE_ID + ".pinPresets").type, Array);
  assert.equal(registered.get(MODULE_ID + ".scenePresets").type, Array);
  hooks.get("deleteSetting")({ key });
  assert.ok(panels.every((panel) => !panel.hidden));
});

test("the Note Palette maps only the selected preset groups to the pin API", () => {
  const entry = {
    portable: true,
    style: {
      iconSize: 85,
      frameMode: "none",
      iconTint: "#99aa77",
      labelFont: "Arial",
      labelOffsetX: 9,
      labelShadowEnabled: false,
      labelStrokeThickness: 0,
      tooltipShowDescription: false,
      overlayHideDelay: 0,
      image: "icons/svg/book.svg",
      PlayerIconPath: "icons/svg/eye.svg",
      PlayerIconState: true,
      visibleDistance: 0,
      minZoomLevel: 0.1,
      maxZoomLevel: 0,
    },
  };
  assert.deepEqual(pinStylePatch(entry, new Set(["icon", "label", "effects", "preview"])), {
    icon: { size: 85, frameMode: "none", tint: "#99aa77" },
    label: { font: "Arial", offsetX: 9 },
    shadow: { enabled: false },
    outline: { width: 0 },
    preview: { showDescription: false },
    overlay: { hideDelay: 0 },
  });
  assert.deepEqual(pinStylePatch(entry, new Set(["artwork", "visibility"])), {
    icon: { image: entry.style.image, usePlayerImage: true, playerImage: entry.style.PlayerIconPath },
    visibility: { distance: 0, minZoom: 0.1, maxZoom: 0 },
  });
  assert.deepEqual(pinStylePatch(entry, new Set(["artwork", "label"]), ["image", "PlayerIconPath", "labelFont"]), {
    label: { offsetX: 9 },
  });
  assert.deepEqual(pinStylePatch(entry, new Set()), {});
  assert.throws(() => pinStylePatch({ style: { gmNote: "secret" } }, new Set(["label"])));
  assert.throws(() => pinStylePatch({ style: { showOnlyToGM: true } }, new Set(["visibility"])));
});

test("palette reset and local presets restore inheritance without clearing pin content", () => {
  const reset = pinStylePatch(null, new Set(["label", "icon", "artwork", "visibility"]));
  assert.equal(reset.label.font, null);
  assert.equal(reset.label.color, null);
  assert.equal(reset.icon.frameMode, null);
  assert.equal(reset.icon.playerImage, null);
  assert.deepEqual(reset.visibility, { distance: null, minZoom: null, maxZoom: null });
  for (const key of ["image", "size", "font", "ratio"]) assert.equal(Object.hasOwn(reset.icon, key), false);
  for (const key of ["text", "gmText", "offsetX", "textOnly"]) assert.equal(Object.hasOwn(reset.label, key), false);
  const local = pinStylePatch({ portable: false, style: { labelFontSize: 42 } }, new Set(["label", "visibility"]));
  assert.equal(local.label.size, 42);
  assert.equal(local.label.color, null);
  assert.equal(Object.hasOwn(local, "visibility"), false);
  const old = JSON.parse(readFileSync(new URL("../wiki/presets/city.json", import.meta.url), "utf8"));
  assert.deepEqual(pinStylePatch(readPinPreset(old), new Set(["visibility", "artwork"])), {});
});

test("option patches accept explicit false and zero and reject invalid fields before persistence", () => {
  const group = Object.fromEntries(Object.entries(noteGroups.outline).map(([name, field]) => [name, field.type]));
  assert.deepEqual(optionChanges({ width: 0 }, group, "outline"), { "outline.width": 0 });
  assert.throws(() => optionChanges({ opacity: 1.2 }, group, "outline"), TypeError);
  assert.throws(() => optionChanges({ width: 0, missing: 1 }, group, "outline"), TypeError);
  assert.deepEqual(optionChanges({ enabled: false }, { enabled: noteGroups.shadow.enabled.type }, "shadow"), {
    "shadow.enabled": false,
  });
});

/**
 * Model the manifest serialization behavior exercised by the registry tests.
 */
class ModuleRecord {
  constructor(flag = false) {
    this._source = Object.seal({ id: MODULE_ID, socket: flag });
    this.socket = flag;
  }

  toObject(source = true) {
    return source ? { ...this._source } : { ...this._source, socket: this.socket };
  }

  toJSON() {
    return this.toObject(true);
  }
}

/**
 * Install a test module record for the duration of a test.
 * @param {import("node:test").TestContext} t
 * @param {ModuleRecord} [module]
 */
function installModule(t, module = new ModuleRecord()) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "game");
  Object.defineProperty(globalThis, "game", {
    configurable: true,
    writable: true,
    value: { modules: new Map(module ? [[MODULE_ID, module]] : []) },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "game", previous);
    else delete globalThis.game;
  });
  return module;
}

for (const flag of [false, true]) {
  test(`required runtime aliases preserve the original ${flag} manifest socket flag`, (t) => {
    const module = installModule(t, new ModuleRecord(flag));
    const originalDescriptor = Object.getOwnPropertyDescriptor(module, "socket");
    const socket = { active: true, provider: "foundry" };
    const api = { socket, open() {} };

    assert.equal(registerModuleApi(api), module);
    const restore = registerModuleSocket(socket);
    assert.equal(module.api, api);
    assert.equal(module.api.socket, socket);
    assert.equal(module.socket, socket);
    assert.equal(module._source.socket, flag);
    assert.equal(module.toObject().socket, flag);
    assert.equal(module.toObject(true).socket, flag);
    assert.equal(module.toJSON().socket, flag);
    assert.equal(JSON.parse(JSON.stringify(module)).socket, flag);
    assert.equal(module.toObject(false).socket, socket, "Prepared-state export is intentionally distinct.");

    restore();
    assert.deepEqual(Object.getOwnPropertyDescriptor(module, "socket"), originalDescriptor);
    assert.equal(module.api.socket, socket, "Restoring the alias does not remove the canonical API service.");
    restore();
    assert.equal(module.socket, flag);
  });
}

test("registering the same alias again is harmless and does not acquire restoration ownership", (t) => {
  const module = installModule(t);
  const socket = { active: true };
  registerModuleApi({ socket });
  const restoreOriginal = registerModuleSocket(socket);
  const restoreRepeated = registerModuleSocket(socket);

  restoreRepeated();
  assert.equal(module.socket, socket);
  restoreOriginal();
  assert.equal(module.socket, false);
  restoreRepeated();
  assert.equal(module.socket, false);
});

test("restoration does not overwrite a replacement service owned by another caller", (t) => {
  const module = installModule(t);
  const ownSocket = { active: true };
  const otherSocket = { active: true, provider: "other" };
  const restore = registerModuleSocket(ownSocket);
  module.socket = otherSocket;
  const otherDescriptor = Object.getOwnPropertyDescriptor(module, "socket");

  restore();
  assert.deepEqual(Object.getOwnPropertyDescriptor(module, "socket"), otherDescriptor);
  assert.equal(module.socket, otherSocket);
  assert.equal(module.toObject(true).socket, false);
});

test("restoration neither evaluates nor overwrites a foreign accessor returning the same service", (t) => {
  const module = installModule(t);
  const socket = { active: true };
  const restore = registerModuleSocket(socket);
  let reads = 0;
  const replacement = {
    configurable: true,
    enumerable: true,
    get() {
      reads += 1;
      return socket;
    },
  };
  Object.defineProperty(module, "socket", replacement);

  restore();
  assert.equal(reads, 0);
  assert.deepEqual(Object.getOwnPropertyDescriptor(module, "socket"), {
    ...replacement,
    set: undefined,
  });
});

test("inactive services are rejected without changing the field or manifest", (t) => {
  const module = installModule(t);
  const descriptor = Object.getOwnPropertyDescriptor(module, "socket");
  for (const socket of [undefined, null, {}, { active: false }]) {
    assert.throws(() => registerModuleSocket(socket), /must be active/u);
    assert.deepEqual(Object.getOwnPropertyDescriptor(module, "socket"), descriptor);
    assert.equal(module.toJSON().socket, false);
  }
});

test("accessor and nonwritable fields are rejected without invoking their accessors", (t) => {
  const module = installModule(t);
  const socket = { active: true };
  let reads = 0;
  let writes = 0;
  const getter = () => {
    reads += 1;
    return socket;
  };
  Object.defineProperty(module, "socket", {
    configurable: true,
    enumerable: true,
    get: getter,
    set() {
      writes += 1;
    },
  });
  const accessor = Object.getOwnPropertyDescriptor(module, "socket");
  assert.throws(() => registerModuleSocket(socket), /cannot safely expose/u);
  assert.equal(reads, 0);
  assert.equal(writes, 0);
  assert.deepEqual(Object.getOwnPropertyDescriptor(module, "socket"), accessor);

  Object.defineProperty(module, "socket", { configurable: true, enumerable: true, writable: false, value: false });
  const readonly = Object.getOwnPropertyDescriptor(module, "socket");
  assert.throws(() => registerModuleSocket(socket), /cannot safely expose/u);
  assert.deepEqual(Object.getOwnPropertyDescriptor(module, "socket"), readonly);
  assert.equal(module.toObject(true).socket, false);
});

test("missing or invalid runtime fields and source flags are rejected before alias installation", (t) => {
  const module = installModule(t);
  const socket = { active: true };
  delete module.socket;
  assert.throws(() => registerModuleSocket(socket), /cannot safely expose/u);
  assert.equal(Object.hasOwn(module, "socket"), false);

  for (const value of [null, 0, "false", {}]) {
    module.socket = value;
    const descriptor = Object.getOwnPropertyDescriptor(module, "socket");
    assert.throws(() => registerModuleSocket(socket), /cannot safely expose/u);
    assert.deepEqual(Object.getOwnPropertyDescriptor(module, "socket"), descriptor);
  }
  module.socket = false;
  module._source.socket = "false";
  assert.throws(() => registerModuleSocket(socket), /boolean socket flag/u);
  assert.equal(module.socket, false);
  assert.equal(module._source.socket, "false");

  module._source.socket = false;
  module.toJSON = () => ({ id: MODULE_ID, socket: true });
  assert.throws(() => registerModuleSocket(socket), /boolean socket flag/u);
  assert.equal(module.socket, false);
});

test("missing serializers are rejected before installing the runtime alias", (t) => {
  const module = installModule(t);
  const socket = { active: true };
  for (const method of ["toObject", "toJSON"]) {
    module[method] = undefined;
    assert.throws(() => registerModuleSocket(socket), /serialization is unavailable/u);
    assert.equal(module.socket, false);
    delete module[method];
  }
});

for (const method of ["toObject", "toJSON"]) {
  test(`alias installation rolls back when ${method} exports the prepared runtime service`, (t) => {
    const module = installModule(t);
    const originalDescriptor = Object.getOwnPropertyDescriptor(module, "socket");
    module[method] = function () {
      return { ...this._source, socket: this.socket };
    };
    assert.throws(() => registerModuleSocket({ active: true }), /must not change the serialized/u);
    assert.deepEqual(Object.getOwnPropertyDescriptor(module, "socket"), originalDescriptor);
    assert.equal(module._source.socket, false);
    assert.equal(module.toJSON().socket, false);
  });
}

test("a serializer failure after installation restores the original field and preserves the error", (t) => {
  const module = installModule(t);
  const originalDescriptor = Object.getOwnPropertyDescriptor(module, "socket");
  const expected = new Error("Serializer cannot export runtime objects.");
  module.toJSON = function () {
    if (typeof this.socket !== "boolean") throw expected;
    return { ...this._source };
  };

  assert.throws(
    () => registerModuleSocket({ active: true }),
    (error) => error === expected,
  );
  assert.deepEqual(Object.getOwnPropertyDescriptor(module, "socket"), originalDescriptor);
  assert.equal(module.toJSON().socket, false);
});

test("registration reports when Foundry has not created the module record", (t) => {
  installModule(t, null);
  assert.throws(() => registerModuleApi({}), /did not register/u);
  assert.throws(() => registerModuleSocket({ active: true }), /did not register/u);
});
