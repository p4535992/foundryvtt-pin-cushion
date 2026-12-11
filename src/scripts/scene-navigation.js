/* global PointOfInterestTeleporter */
import CONSTANTS from "./constants.js";
import { SimpleFog } from "./simple-fog.js";

// Native scene navigation inspired by POI Teleporter; feature-inspiration credits are recorded in README.md.
const pendingJournals = new Map();
const enabled = () => game.settings.get(CONSTANTS.MODULE_ID, "enableSceneNavigation");
// The 14.4.0 manifest loads a classic script with a global class (there is no module.api).
const provider = () => (typeof PointOfInterestTeleporter === "function" ? PointOfInterestTeleporter : undefined);
const pendingChecks = new WeakMap();
const t = (key) => game.i18n.localize(`pin-cushion.Navigation.${key}`);
const report = (error) => ui.notifications.error(error.message);

export class SceneNavigation {
  static get external() {
    return Boolean(game.modules.get("poi-teleport")?.active);
  }

  static destinations(note) {
    const doc = note.document ?? note;
    const destinationId = doc.getFlag(CONSTANTS.MODULE_ID, "destinationSceneId");
    if (this.external && provider()?.resolveDestinationScene) {
      const poi = provider();
      const scene =
        game.scenes.get(destinationId) ??
        poi.resolveDestinationScene(poi.resolveNoteJournal(doc.entryId, doc.pageId), doc.pageId);
      return scene ? [scene] : [];
    }
    const explicit = game.scenes.get(destinationId);
    if (explicit) return [explicit];
    const entryId = doc.entryId || (doc.pageId && game.journal.find((entry) => entry.pages.has(doc.pageId))?.id);
    if (!entryId) return [];
    const matches = game.scenes.filter((scene) => scene.journal?.id === entryId);
    const byPage = doc.pageId && matches.filter((scene) => scene.journalEntryPage === doc.pageId);
    return byPage?.length ? byPage : matches;
  }

  static canView(scene) {
    return Boolean(scene && !scene.pack && (game.user.isGM || scene.testUserPermission(game.user, "OBSERVER")));
  }

  static canOpen(note) {
    return (
      !this.external &&
      enabled() &&
      !note.isPreview &&
      note.isVisible &&
      this.destinations(note).some((scene) => this.canView(scene))
    );
  }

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

  static open(note, event) {
    if (!this.canOpen(note)) return false;
    const scenes = this.destinations(note).filter((scene) => this.canView(scene));
    if (!scenes.length) return false;
    const escape = foundry.utils.escapeHTML;
    const options = scenes
      .map((scene) => `<option value="${scene.id}">${escape(scene.navName || scene.name)}</option>`)
      .join("");
    const actions = game.user.isGM ? ["view", "activate", "preload", "navigation"] : ["view"];
    const dialog = new foundry.applications.api.DialogV2({
      window: { title: t("Title") },
      position: { width: 360, left: event?.clientX ?? event?.client?.x, top: event?.clientY ?? event?.client?.y },
      content: `<div class="form-group"><label>${t("Destination")}</label><select name="destination">${options}</select></div>`,
      buttons: actions.map((action) => ({
        action,
        label: action === "preload" ? "SCENE.Preload" : t(action),
        callback: (_event, button) => {
          if (!note.destroyed && note.isVisible)
            return this.act(button.form.elements.destination.value, action).catch(report);
        },
      })),
    });
    if (!game.user.isGM && game.modules.get("simplefog")?.active) {
      const hook = Hooks.on(SimpleFog.changed, () => {
        if (note.destroyed || !note.isVisible) void dialog.close();
      });
      dialog.addEventListener("close", () => Hooks.off(SimpleFog.changed, hook), { once: true });
    }
    dialog.render({ force: true });
    return true;
  }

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

  static async createSceneNotes(sceneId) {
    if ((!enabled() && !this.external) || !game.user.isGM) throw new Error(t("Denied"));
    const scene = game.scenes.get(sceneId);
    if (!scene) throw new Error(t("Unavailable"));
    return this.ensureJournal(scene);
  }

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

  /** Let Beneos own the listener and HUD even for old pins whose preview journal differs from their destination. */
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
    const native = this.resolveDestinationScene(this.resolveNoteJournal(doc.entryId, doc.pageId), doc.pageId);
    if (native === target) return;
    this.detach(note);
    if (!(await this.waitFor(note, "mouseInteractionManager", 60))) return;
    if (!note.destroyed && pendingChecks.get(note) === request && game.scenes.get(id) === target)
      new this(note, target);
  }

  static registerHooks() {
    Hooks.on(SimpleFog.changed, () => {
      const hud = canvas.hud?.poiTp;
      if (hud?.rendered && hud.object && !SimpleFog.allows(hud.object.document)) void hud.close();
    });
    if (this.external && provider()?.checkNote) {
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
