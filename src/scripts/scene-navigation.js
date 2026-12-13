/**
 * Link notes to destination scenes and coordinate native and Beneos navigation.
 * @module
 */

/* global PointOfInterestTeleporter */
import CONSTANTS from "./constants.js";
import { SimpleFog } from "./simple-fog.js";
import { PinZoom } from "./pin-zoom.js";
import { TextPins } from "./text-pins.js";

// Native scene navigation inspired by POI Teleporter; feature-inspiration credits are recorded in README.md.
const pendingJournals = new Map();
const enabled = () => game.settings.get(CONSTANTS.MODULE_ID, "enableSceneNavigation");
// The 14.4.0 manifest loads a classic script with a global class (there is no module.api).
const provider = () => (typeof PointOfInterestTeleporter === "function" ? PointOfInterestTeleporter : undefined);
const pendingChecks = new WeakMap();
const t = (key) => game.i18n.localize(`pin-cushion.Navigation.${key}`);
const report = (error) => ui.notifications.error(error.message);

/** Resolve pin destinations and dispatch authorized scene navigation actions. */
export class SceneNavigation {
  static #control;
  static #dialog;

  /** Whether the Beneos POI provider is active. */
  static get external() {
    return Boolean(game.modules.get("poi-teleport")?.active);
  }

  /**
   * Resolve scenes associated with the pin's destination, provider link or journal.
   * @param {object} note - Map Note placeable whose destination is being resolved.
   */
  static destinations(note) {
    const doc = note.document ?? note;
    const destinationId = doc.getFlag(CONSTANTS.MODULE_ID, "destinationSceneId");
    if (destinationId) {
      const scene = game.scenes.get(destinationId);
      return scene ? [scene] : [];
    }
    if (this.external && provider()?.resolveDestinationScene) {
      const poi = provider();
      if (poi._attached?.get(note)?.contentType) return [];
      const scene = poi.resolveDestinationScene(poi.resolveNoteJournal(doc.entryId, doc.pageId), doc.pageId);
      return scene ? [scene] : [];
    }
    const entryId = doc.entryId || (doc.pageId && game.journal.find((entry) => entry.pages.has(doc.pageId))?.id);
    if (!entryId) return [];
    const matches = game.scenes.filter((scene) => scene.journal?.id === entryId);
    const byPage = doc.pageId && matches.filter((scene) => scene.journalEntryPage === doc.pageId);
    return byPage?.length ? byPage : matches;
  }

  /**
   * Check the current user's access to a world scene.
   * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
   */
  static canView(scene) {
    return Boolean(scene && !scene.pack && (game.user.isGM || scene.testUserPermission(game.user, "OBSERVER")));
  }

  /**
   * Whether the pin has a destination the current user can visit.
   * @param {object} note - Map Note placeable whose destination is being resolved.
   */
  static canOpen(note) {
    return this.availableDestinations(note).length > 0;
  }

  /**
   * Filter the pin's destinations by visibility and scene access.
   * @param {object} note - Map Note placeable whose destination is being resolved.
   */
  static availableDestinations(note) {
    if (
      (!this.external && !enabled()) ||
      !canvas.ready ||
      note?.destroyed ||
      note?.document?.parent !== canvas.scene ||
      note.isPreview ||
      !note.isVisible
    )
      return [];
    return this.destinations(note).filter((scene) => this.canView(scene));
  }

  /**
   * Run a native scene action after checking the user's role and access.
   * @param {string} sceneId - World scene ID. The viewed scene is used where the argument is optional.
   * @param {"view" | "activate" | "preload" | "navigation"} action - Navigation operation to dispatch for the chosen destination.
   */
  static async act(sceneId, action) {
    if (!enabled() && !this.external) throw new Error(t("Unavailable"));
    const scene = game.scenes.get(sceneId);
    if (!this.canView(scene)) throw new Error(t("Denied"));
    if (action === "view") return scene.view();
    if (!game.user.isGM) throw new Error(t("Denied"));
    if (action === "activate") return scene.activate();
    if (action === "preload") return game.scenes.preload(scene.id, true);
    if (action === "navigation") return scene.update({ navigation: !scene.navigation });
    throw new Error(t("Unavailable"));
  }

  /**
   * Execute an allowed action on a destination linked to the pin.
   * @param {object} note - Map Note placeable whose destination is being resolved.
   * @param {string} sceneId - World scene ID. The viewed scene is used where the argument is optional.
   * @param {"view" | "activate" | "preload" | "navigation"} [action] - Navigation operation to dispatch for the chosen destination.
   */
  static async navigate(note, sceneId, action = "view") {
    if (!["view", "activate", "preload", "navigation"].includes(action)) throw new Error(t("Unavailable"));
    const permitted = () =>
      (action === "view" || game.user.isGM) && this.availableDestinations(note).some((scene) => scene.id === sceneId);
    if (!permitted()) throw new Error(t("Denied"));
    if (!this.external) return this.act(sceneId, action);
    const poi = provider();
    let teleporter = poi?._attached?.get(note);
    if (teleporter?.scene?.id !== sceneId && poi?.checkNote) {
      // The scene may have been linked after Beneos first checked this note.
      await poi.checkNote(note);
      if (!permitted()) throw new Error(t("Denied"));
      teleporter = poi._attached?.get(note);
    }
    const method = { view: "viewScene", activate: "activateScene", preload: "preLoadScene", navigation: "toggleNav" }[
      action
    ];
    if (teleporter?.scene?.id === sceneId && typeof teleporter[method] === "function") return teleporter[method]();
    throw new Error(t("Unavailable"));
  }

  static #closeControl() {
    if (!this.#control) return;
    this.#control.listeners.abort();
    this.#control.button.remove();
    this.#control = undefined;
  }

  static #closeDialog() {
    const current = this.#dialog;
    this.#dialog = undefined;
    if (current) void current.dialog.close();
  }

  static #position() {
    if (!this.#control) return;
    const { note, button, manager } = this.#control;
    if (manager !== game.user.isGM || !this.canOpen(note)) return this.#closeControl();
    const bounds = TextPins.display(note)?.getBounds();
    if (!bounds) return this.#closeControl();
    const rect = canvas.app.view.getBoundingClientRect();
    const sx = rect.width / canvas.app.screen.width;
    const sy = rect.height / canvas.app.screen.height;
    const left = rect.left + bounds.x * sx;
    const right = left + bounds.width * sx;
    const center = rect.top + (bounds.y + bounds.height / 2) * sy;
    if (right < rect.left || left > rect.right || center < rect.top || center > rect.bottom)
      return this.#closeControl();
    button.style.scale = String(PinZoom.hudScale(note.document.parent));
    const { width, height } = button.getBoundingClientRect();
    button.style.left = `${Math.max(rect.left + 4, right + 8 + width <= rect.right ? right + 8 : left - width - 8)}px`;
    button.style.top = `${Math.max(rect.top + 4, Math.min(rect.bottom - height - 4, center - height / 2))}px`;
  }

  /**
   * Show a contextual navigation button for an accessible pin.
   * @param {object} note - Map Note placeable whose destination is being resolved.
   */
  static open(note) {
    const scenes = this.availableDestinations(note);
    if (!scenes.length) return false;
    this.#closeControl();
    this.#closeDialog();
    Hooks.callAll(`${CONSTANTS.MODULE_ID}.openNavigation`);
    const manager = game.user.isGM; // Foundry includes assistant GMs in isGM.
    const button = document.createElement("button");
    button.id = "pin-cushion-navigation-control";
    button.type = "button";
    const label = t(manager ? "Title" : "Go");
    button.setAttribute("aria-label", label);
    const icon = document.createElement("i");
    icon.className = manager ? "fa-solid fa-route" : "fa-solid fa-arrow-right";
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);
    if (manager) {
      button.dataset.tooltip = label;
      button.setAttribute("aria-haspopup", "dialog");
    } else button.append(document.createTextNode(label));
    const listeners = new AbortController();
    const { signal } = listeners;
    this.#control = { note, button, listeners, manager };
    document.body.append(button);
    this.#position();
    button.focus({ preventScroll: true });
    button.addEventListener(
      "click",
      () => {
        const rect = button.getBoundingClientRect();
        this.#closeControl();
        if (manager !== game.user.isGM) return;
        if (manager) this.#openDialog(note, rect);
        else void this.navigate(note, scenes[0].id, "view").catch(report);
      },
      { signal },
    );
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (!button.contains(event.target)) this.#closeControl();
      },
      { capture: true, signal },
    );
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") this.#closeControl();
      },
      { signal },
    );
    window.addEventListener("resize", () => this.#position(), { signal });
    return true;
  }

  /**
   * @param {object} note - Map Note placeable whose destination is being resolved.
   * @param {DOMRect} rect - Screen bounds of the button anchoring the navigation dialog.
   */
  static #openDialog(note, rect) {
    const scenes = this.availableDestinations(note);
    if (!game.user.isGM || !scenes.length) return;
    const escape = foundry.utils.escapeHTML;
    const options = scenes
      .map((scene) => `<option value="${scene.id}">${escape(scene.navName || scene.name)}</option>`)
      .join("");
    const actions = ["view", "activate", "preload", "navigation"];
    const dialog = new foundry.applications.api.DialogV2({
      classes: ["pin-cushion-navigation-dialog"],
      window: { title: t("Title") },
      position: {
        width: 420,
        left: Math.max(0, Math.min(rect.left, window.innerWidth - 420)),
        top: Math.max(0, Math.min(rect.top, window.innerHeight - 190)),
      },
      content: `<div class="form-group"><label for="pin-cushion-destination">${t("Destination")}</label><select id="pin-cushion-destination" name="destination">${options}</select></div>`,
      buttons: actions.map((action) => ({
        action,
        label: action === "preload" ? "SCENE.Preload" : t(action),
        callback: (_event, button) => {
          return this.navigate(note, button.form.elements.destination.value, action).catch(report);
        },
      })),
    });
    this.#dialog = { note, dialog };
    dialog.addEventListener("render", () => dialog.element.setAttribute("aria-label", t("Title")), { once: true });
    dialog.addEventListener(
      "close",
      () => {
        if (this.#dialog?.dialog === dialog) this.#dialog = undefined;
      },
      { once: true },
    );
    dialog.render({ force: true });
  }

  /**
   * Reuse the scene's journal or share an in-flight creation request.
   * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
   */
  static ensureJournal(scene) {
    if ((!enabled() && !this.external) || !game.user.isGM || game.scenes.get(scene?.id) !== scene)
      throw new Error(t("Denied"));
    if (this.external) {
      if (!provider()?.ensureSceneJournal) throw new Error(t("Unavailable"));
      return provider().ensureSceneJournal(scene);
    }
    if (scene.journal) return Promise.resolve(scene.journal);
    if (pendingJournals.has(scene.id)) return pendingJournals.get(scene.id);
    const pending = (async () => {
      const journal = await foundry.documents.JournalEntry.create({
        name: scene.name,
        ownership: foundry.utils.deepClone(scene.ownership),
        flags: { [CONSTANTS.MODULE_ID]: { sceneNotes: scene.id } },
      });
      // Keep a created journal if assignment fails; never delete user content during error handling.
      await scene.update({ journal: journal.id, journalEntryPage: null });
      return journal;
    })().finally(() => pendingJournals.delete(scene.id));
    pendingJournals.set(scene.id, pending);
    return pending;
  }

  /**
   * Obtain or create the scene journal as GM.
   * @param {string} sceneId - World scene ID. The viewed scene is used where the argument is optional.
   */
  static async createSceneNotes(sceneId) {
    if ((!enabled() && !this.external) || !game.user.isGM) throw new Error(t("Denied"));
    const scene = game.scenes.get(sceneId);
    if (!scene) throw new Error(t("Unavailable"));
    return this.ensureJournal(scene);
  }

  /**
   * Place a navigation pin for the destination scene at the given point.
   * @param {string} sceneId - World scene ID. The viewed scene is used where the argument is optional.
   * @param {{x: number, y: number}} point - Position in scene coordinates, measured in pixels.
   */
  static async addPin(sceneId, point) {
    if ((!enabled() && !this.external) || !game.user.isGM || !canvas.ready) throw new Error(t("Denied"));
    const source = canvas.scene;
    const scene = game.scenes.get(sceneId);
    if (
      !scene ||
      scene.id === source.id ||
      !Number.isFinite(point?.x) ||
      !Number.isFinite(point?.y) ||
      !canvas.dimensions.sceneRect.contains(point.x, point.y)
    )
      throw new Error(t("InvalidDestination"));
    if (this.external) {
      if (!provider()?.addTeleporter) throw new Error(t("Unavailable"));
      return provider().addTeleporter(scene, point);
    }
    const journal = await this.ensureJournal(scene);
    // Retain the source scene captured before asynchronous journal creation.
    const [note] = await source.createEmbeddedDocuments("Note", [
      {
        entryId: journal.id,
        pageId: scene.journalEntryPage ?? null,
        x: point.x,
        y: point.y,
        text: scene.navName || scene.name,
        texture: { src: "icons/svg/portal.svg" },
        flags: { [CONSTANTS.MODULE_ID]: { destinationSceneId: scene.id } },
      },
    ]);
    return note;
  }

  /**
   * Bind Beneos actions even when the preview journal differs from the explicit destination.
   * @param {Function} wrapped - Original Foundry implementation bound to this wrapper's receiver.
   * @param {object} note - Map Note placeable whose destination is being resolved.
   * @param {...unknown} args - Remaining arguments forwarded to the original Foundry method.
   */
  static async checkExternalNote(wrapped, note, ...args) {
    if (!note?.document) return wrapped(note, ...args);
    const request = {};
    pendingChecks.set(note, request);
    await wrapped(note, ...args);
    if (note.destroyed || pendingChecks.get(note) !== request) return;
    const doc = note.document;
    const id = doc.getFlag(CONSTANTS.MODULE_ID, "destinationSceneId");
    if (!id) return;
    const target = game.scenes.get(id);
    if (!target) return;
    if (!SceneNavigation.canView(target)) {
      this.detach(note);
      return;
    }
    if (this._attached?.get(note)?.scene === target) return;
    this.detach(note);
    if (!(await this.waitFor(note, "mouseInteractionManager", 60))) return;
    if (!note.destroyed && pendingChecks.get(note) === request && game.scenes.get(id) === target)
      new this(note, target);
  }

  /** Install scene directory actions and keep the navigation control positioned on the map. */
  static registerHooks() {
    const close = () => {
      this.#closeControl();
      this.#closeDialog();
    };
    const refresh = () => {
      this.#position();
      if (this.#dialog && (!game.user.isGM || !this.canOpen(this.#dialog.note))) this.#closeDialog();
    };
    for (const hook of [
      "canvasPan",
      "sightRefresh",
      "updateScene",
      "deleteScene",
      "updateUser",
      "updateSetting",
      SimpleFog.changed,
      `${CONSTANTS.MODULE_ID}.categoryFilterChanged`,
    ])
      Hooks.on(hook, refresh);
    Hooks.on("refreshNote", (note) => {
      if (note === this.#control?.note || note === this.#dialog?.note) refresh();
    });
    Hooks.on("canvasTearDown", close);
    Hooks.on("deleteNote", (doc) => {
      if (doc === this.#control?.note.document || doc === this.#dialog?.note.document) close();
    });
    Hooks.on(SimpleFog.changed, () => {
      const hud = canvas.hud?.poiTp;
      if (hud?.rendered && hud.object && !SimpleFog.allows(hud.object.document)) void hud.close();
    });
    if (this.external && provider()?.checkNote) {
      // Beneos listens directly on PIXI rightdown. For scene pins Foundry's normal Note click opens our control.
      libWrapper.register(
        CONSTANTS.MODULE_ID,
        "PointOfInterestTeleporter.prototype._contextMenu",
        function (wrapped, ...args) {
          if (
            !this.scene &&
            !this.note.document.getFlag(CONSTANTS.MODULE_ID, "destinationSceneId") &&
            (this.contentType || game.user.isGM) &&
            this.note.isVisible
          )
            return wrapped(...args); // Let Beneos handle handouts and GM diagnostics for missing content.
        },
        "MIXED",
      );
      libWrapper.register(
        CONSTANTS.MODULE_ID,
        "PointOfInterestTeleporter.checkNote",
        this.checkExternalNote,
        "WRAPPER",
      );
      const refreshLinks = (scene) => {
        for (const note of canvas.notes?.placeables ?? []) {
          if (note.document.getFlag(CONSTANTS.MODULE_ID, "destinationSceneId") === scene.id)
            void provider().checkNote(note).catch(report);
        }
      };
      Hooks.on("updateScene", (scene, changes) => {
        if ("ownership" in changes || "journal" in changes || "journalEntryPage" in changes) refreshLinks(scene);
      });
      Hooks.on("deleteScene", refreshLinks);
    }
    Hooks.on("getSceneContextOptions", (_app, options) => {
      if (this.external || !enabled() || !game.user.isGM) return;
      const sceneId = (element) =>
        element.closest("[data-entry-id], [data-scene-id]")?.dataset.entryId ??
        element.closest("[data-scene-id]")?.dataset.sceneId;
      options.push(
        {
          label: t("CreateNotes"),
          icon: "fa-solid fa-book-open",
          visible: (element) => Boolean(game.scenes.get(sceneId(element))),
          onClick: (_event, element) => this.createSceneNotes(sceneId(element)).catch(report),
        },
        {
          label: t("AddPin"),
          icon: "fa-solid fa-location-dot",
          visible: (element) => canvas.ready && sceneId(element) !== canvas.scene.id,
          onClick: (_event, element) =>
            this.addPin(sceneId(element), canvas.notes.getSnappedPoint(canvas.stage.pivot)).catch(report),
        },
      );
    });
    Hooks.on("dropCanvasData", (_canvas, data, event) => {
      if (this.external || !enabled() || !game.user.isGM || data.type !== "Scene") return;
      const scene = foundry.utils.fromUuidSync(data.uuid);
      if (scene?.documentName !== "Scene" || scene.pack) return;
      let point = { x: data.x, y: data.y };
      if (!event?.shiftKey) point = canvas.notes.getSnappedPoint(point);
      void this.addPin(scene.id, point).catch(report);
      return false;
    });
  }
}
