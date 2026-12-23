/**
 * Draw a personal link and audience guide on the Map Notes layer.
 * @module
 */

import { pinStyle } from "./appearance.js";
import CONSTANTS from "./constants.js";
import { AdvancedPins } from "./advanced-pins.js";

const id = CONSTANTS.MODULE_ID;
const worldSetting = "enablePinStatusBorders";
const preference = "showPinStatusBorders";
const legendId = "pin-cushion-status-legend";
const styles = { all: "solid", limited: "double", none: "dashed" };
const colors = {
  unlinked: { all: "#ffffff", limited: "#d3e2ec", none: "#b5c5ce" },
  journal: { all: "#71efff", limited: "#35bfff", none: "#6ca9ff" },
  page: { all: "#fff27b", limited: "#ffcd41", none: "#ffab54" },
  heading: { all: "#f8b6ff", limited: "#e286ff", none: "#ce8cff" },
};

/**
 * Classify the saved journal target independently of the user's access to its contents.
 * @param {object} doc - Map note document, including its native journal IDs and anchor flag.
 */
export function pinLinkKind(doc) {
  if (!doc.entryId) return "unlinked";
  if (!doc.pageId) return "journal";
  return doc.flags.anchor?.slug ? "heading" : "page";
}

/**
 * Resolve map-marker access for the current player roster, before personal canvas filters and vision.
 * @param {object} doc - Note document with resolved author, journal and page.
 * @param {object[]} players - Enabled player and trusted-player accounts, including offline users.
 * @param {boolean} advanced - Whether advanced pin audiences and distance limits are enabled.
 * @param {boolean} reveals - Whether this world uses revealed notes.
 */
export function pinAudience(doc, players, advanced, reveals) {
  const flags = doc.flags[id] ?? {};
  const reveal = reveals && flags.usePinIsRevealed;
  if (!players.length || flags.showOnlyToGM || (reveal && !flags.pinIsRevealed)) return "none";
  const target = doc.page ?? doc.entry;
  const explicit = advanced && AdvancedPins.hasPlayerSelection(flags);
  const eligible = players.filter((user) => {
    if (explicit) return AdvancedPins.includesPlayer(flags, user.id);
    if (reveal || doc.author === user) return true;
    return target?.testUserPermission(user, "LIMITED") ?? (doc._source.author === null || doc.author?.isGM === false);
  });
  if (!eligible.length) return "none";
  const range =
    advanced && Number(pinStyle(doc, "visibleDistance")) > 0 && doc.parent.grid.type !== CONST.GRID_TYPES.GRIDLESS;
  return range || eligible.length < players.length ? "limited" : "all";
}

/**
 * Trace the audience pattern at screen-relative spacing, once for its dark edge and once for its color.
 * @param {object} graphic - PIXI graphics with an active stroke.
 * @param {object} rect - Padded frame in note-local coordinates.
 * @param {string} style - Solid, double or dashed outline style.
 * @param {number} unit - Size of one screen pixel in note coordinates.
 */
function traceFrame(graphic, { x, y, width, height }, style, unit) {
  if (style !== "dashed") {
    graphic.drawRect(x, y, width, height);
    if (style === "double") {
      const gap = 7 * unit;
      graphic.drawRect(x - gap, y - gap, width + 2 * gap, height + 2 * gap);
    }
    return;
  }
  // Center the dashes on each side so opposite sides and corner gaps match.
  for (const [left, top, dx, dy] of [
    [x, y, width, 0],
    [x, y + height, width, 0],
    [x, y, 0, height],
    [x + width, y, 0, height],
  ]) {
    const count = Math.max(1, Math.round((dx + dy) / (17 * unit)));
    for (let i = 0; i < count; i++) {
      graphic.moveTo(left + (dx * (i + 0.15)) / count, top + (dy * (i + 0.15)) / count);
      graphic.lineTo(left + (dx * (i + 0.85)) / count, top + (dy * (i + 0.85)) / count);
    }
  }
}

/** Personal canvas decorations for GMs and assistant GMs. */
export class PinStatus {
  static #frames = new WeakMap();
  static #audiences = new WeakMap();

  /** Whether the current user can use the world's status borders and legend. */
  static get #available() {
    return game.user.isGM && game.settings.get(id, worldSetting);
  }

  /**
   * Apply the border after the native icon or text-only mesh has its final size.
   * @param {object} note - Drawn Foundry Note placeable.
   */
  static refresh(note) {
    let frame = this.#frames.get(note);
    if (
      !canvas.notes?.active ||
      !this.#available ||
      note.isPreview ||
      !note.document.id ||
      !game.settings.get(id, preference)
    ) {
      if (frame && !frame.graphic.destroyed) frame.graphic.visible = false;
      return;
    }
    if (!note.controlIcon) return;
    const doc = note.document;
    let audience = this.#audiences.get(doc);
    if (!audience) {
      const players = game.users.filter((u) => !u.isGM && u.role >= CONST.USER_ROLES.PLAYER);
      audience = pinAudience(doc, players, AdvancedPins.enabled, game.settings.get(id, "revealedNotes"));
      this.#audiences.set(doc, audience);
    }
    const color = colors[pinLinkKind(doc)][audience];
    const bounds = note.bounds;
    const unit = 1 / canvas.stage.scale.x;
    const pad = 5 * unit;
    const x = bounds.x - doc.x - pad;
    const y = bounds.y - doc.y - pad;
    if (!frame || frame.graphic.destroyed || frame.graphic.parent !== note) {
      const graphic = note.addChild(new PIXI.Graphics());
      graphic.name = "pin-cushion-status";
      graphic.eventMode = "none";
      frame = { graphic };
      this.#frames.set(note, frame);
    }
    const g = frame.graphic;
    g.visible = true;
    const key = [color, x, y, bounds.width, bounds.height, unit].join("/");
    if (frame.key === key) return;
    frame.key = key;
    const rect = { x, y, width: bounds.width + 2 * pad, height: bounds.height + 2 * pad };
    const style = styles[audience];
    const width = style === "double" ? 3 : 4;
    g.clear().lineStyle((width + 3) * unit, 0x141820, 1);
    traceFrame(g, rect, style, unit);
    g.lineStyle(width * unit, Number.parseInt(color.slice(1), 16), 1);
    traceFrame(g, rect, style, unit);
  }

  /** Show the swatches and let the current GM toggle their own borders. */
  static async showLegend() {
    if (!this.#available || !canvas.notes?.active) return;
    const enabled = game.settings.get(id, preference);
    const rows = Object.entries(colors).map(([kind, shades]) => ({
      label: `pin-cushion.PinStatus.${kind}`,
      samples: Object.entries(shades).map(([audience, color]) => ({ color, style: styles[audience] })),
    }));
    const content = await foundry.applications.handlebars.renderTemplate(`modules/${id}/templates/pin-status.hbs`, {
      rows,
    });
    if (!this.#available || !canvas.notes?.active) return;
    const open = foundry.applications.instances.get(legendId);
    if (open) return open.bringToFront();
    await foundry.applications.api.DialogV2.wait({
      id: legendId,
      window: { title: "pin-cushion.PinStatus.Title" },
      content,
      buttons: [
        {
          action: "toggle",
          label: enabled ? "pin-cushion.PinStatus.Hide" : "pin-cushion.PinStatus.Show",
          callback: () => this.#available && game.settings.set(id, preference, !enabled),
        },
        { action: "close", label: "Close", default: true },
      ],
      rejectClose: false,
      render: (_event, dialog) => {
        if (!this.#available) void dialog.close();
      },
    });
  }

  /** Register the world switch, personal preference, Notes toolbar legend and canvas updates. */
  static registerHooks() {
    const redraw = () => canvas.notes?.setAllRenderFlags({ refreshState: true });
    const invalidate = () => {
      this.#audiences = new WeakMap();
      if (canvas.notes?.active && this.#available) redraw();
    };
    const refreshWorldSetting = () => {
      if (!game.user.isGM) return;
      redraw();
      if (!this.#available) void foundry.applications.instances.get(legendId)?.close();
      if (ui.controls?.rendered) void ui.controls.render({ reset: true, parts: ["tools"] });
    };
    game.settings.register(id, worldSetting, {
      name: `${id}.Settings.${worldSetting}.Name`,
      hint: `${id}.Settings.${worldSetting}.Hint`,
      scope: "world",
      config: true,
      type: Boolean,
      default: true,
      onChange: refreshWorldSetting,
    });
    Hooks.on("deleteSetting", (setting) => {
      if (setting.key === `${id}.${worldSetting}`) refreshWorldSetting();
    });
    game.settings.register(id, preference, {
      scope: "user",
      config: false,
      type: Boolean,
      default: true,
      onChange: redraw,
    });
    Hooks.on("getSceneControlButtons", (controls) => {
      if (this.#available && controls.notes)
        controls.notes.tools.pinCushionStatus = {
          name: "pinCushionStatus",
          title: "pin-cushion.PinStatus.Title",
          icon: "fa-solid fa-list-check",
          order: Object.keys(controls.notes.tools).length + 1,
          button: true,
          onChange: () => this.showLegend(),
        };
    });
    const refreshLayer = () => {
      if (this.#available && game.settings.get(id, preference)) redraw();
    };
    Hooks.on("activateNotesLayer", refreshLayer);
    Hooks.on("deactivateNotesLayer", refreshLayer);
    let lastScale;
    Hooks.on("canvasPan", (_canvas, { scale }) => {
      if (lastScale !== scale && canvas.notes?.active) refreshLayer();
      lastScale = scale;
    });
    Hooks.on("updateNote", (doc) => {
      this.#audiences.delete(doc);
      if (canvas.notes?.active && this.#available) doc.object?.renderFlags.set({ refreshState: true });
    });
    Hooks.on("updateScene", (scene, changes) => {
      if (scene === canvas.scene && changes.grid) invalidate();
    });
    Hooks.on("updateUser", (user, changes) => {
      if ("role" in changes) {
        invalidate();
        if (user === game.user && !user.isGM) redraw();
      }
    });
    for (const hook of ["createUser", "deleteUser"]) Hooks.on(hook, invalidate);
    for (const type of ["JournalEntry", "JournalEntryPage"]) {
      for (const event of ["create", "update", "delete"]) Hooks.on(event + type, invalidate);
    }
    for (const hook of ["createSetting", "updateSetting", "deleteSetting"])
      Hooks.on(hook, (setting) => {
        if (setting.key === `${id}.revealedNotes` || setting.key === `${id}.enableAdvancedPins`) invalidate();
      });
  }
}
