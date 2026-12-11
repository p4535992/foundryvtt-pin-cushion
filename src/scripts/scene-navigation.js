import CONSTANTS from "./constants.js";

// Native scene navigation inspired by POI Teleporter; feature-inspiration credits are recorded in README.md.
const pendingJournals = new Map();
const enabled = () => game.settings.get(CONSTANTS.MODULE_ID, "enableSceneNavigation");
const t = (key) => game.i18n.localize(`pin-cushion.Navigation.${key}`);
const report = (error) => ui.notifications.error(error.message);

export class SceneNavigation {
  static destinations(note) {
    const doc = note.document ?? note;
    const destinationId = doc.getFlag(CONSTANTS.MODULE_ID, "destinationSceneId");
    const candidates = [];
    for (const scene of game.scenes) {
      if (destinationId ? scene.id === destinationId : doc.entryId && scene.journal?.id === doc.entryId)
        candidates.push(scene);
    }
    if (destinationId) return candidates;
    const byPage = candidates.filter((scene) => doc.pageId && scene.journalEntryPage === doc.pageId);
    return byPage.length ? byPage : candidates.filter((scene) => !scene.journalEntryPage);
  }

  static canView(scene) {
    return Boolean(scene && !scene.pack && (game.user.isGM || scene.testUserPermission(game.user, "OBSERVER")));
  }

  static canOpen(note) {
    return (
      enabled() && !note.isPreview && note.isVisible && this.destinations(note).some((scene) => this.canView(scene))
    );
  }

  static async act(sceneId, action) {
    if (!enabled()) throw new Error(t("Unavailable"));
    const scene = game.scenes.get(sceneId);
    if (!this.canView(scene)) throw new Error(t("Denied"));
    if (action === "view") return scene.view();
    if (!game.user.isGM) throw new Error(t("Denied"));
    if (action === "activate") return scene.activate();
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
    const actions = game.user.isGM ? ["view", "activate", "navigation"] : ["view"];
    new foundry.applications.api.DialogV2({
      window: { title: t("Title") },
      position: { width: 360, left: event?.clientX ?? event?.client?.x, top: event?.clientY ?? event?.client?.y },
      content: `<div class="form-group"><label>${t("Destination")}</label><select name="destination">${options}</select></div>`,
      buttons: actions.map((action) => ({
        action,
        label: t(action),
        callback: (_event, button) => this.act(button.form.elements.destination.value, action).catch(report),
      })),
    }).render({ force: true });
    return true;
  }

  static ensureJournal(scene) {
    if (!enabled() || !game.user.isGM || game.scenes.get(scene?.id) !== scene) throw new Error(t("Denied"));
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
    if (!enabled() || !game.user.isGM) throw new Error(t("Denied"));
    const scene = game.scenes.get(sceneId);
    if (!scene) throw new Error(t("Unavailable"));
    return this.ensureJournal(scene);
  }

  static async addPin(sceneId, point) {
    if (!enabled() || !game.user.isGM || !canvas.ready) throw new Error(t("Denied"));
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

  static registerHooks() {
    Hooks.on("getSceneContextOptions", (_app, options) => {
      if (!enabled() || !game.user.isGM) return;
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
      if (!enabled() || !game.user.isGM || data.type !== "Scene") return;
      const scene = foundry.utils.fromUuidSync(data.uuid);
      if (scene?.documentName !== "Scene" || scene.pack) return;
      let point = { x: data.x, y: data.y };
      if (!event?.shiftKey) point = canvas.notes.getSnappedPoint(point);
      void this.addPin(scene.id, point).catch(report);
      return false;
    });
  }
}
