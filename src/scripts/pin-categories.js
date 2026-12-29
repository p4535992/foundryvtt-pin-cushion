/**
 * Apply each user's scene-specific Tagger category filter to map notes.
 * @module
 */

import CONSTANTS from "./constants.js";
import Logger from "./logger.js";

/** Personal map filters backed exclusively by Tagger's public API. */
export class PinCategories {
  static #readingCatalog = false;

  /** Whether active Tagger exposes the tag lookup API. */
  static get available() {
    return Boolean(game.modules.get("tagger")?.active && typeof globalThis.Tagger?.getTags === "function");
  }

  /**
   * null means all tags, [] means none, and the empty string represents untagged pins.
   * @param {string} [sceneId] - World scene ID. The viewed scene is used where the argument is optional.
   */
  static selection(sceneId = canvas.scene?.id) {
    const saved = game.settings.get(CONSTANTS.MODULE_ID, "pinCategoryFilters");
    const selected = saved[`${game.user.id}:${sceneId}`];
    return Array.isArray(selected) ? selected.filter((tag) => typeof tag === "string") : null;
  }

  /**
   * Read the nonempty category names assigned to a note by Tagger.
   * @param {object} document - Foundry NoteDocument whose Tagger tags should be read.
   */
  static tags(document) {
    return globalThis.Tagger.getTags(document).filter((tag) => typeof tag === "string" && tag.length);
  }

  /**
   * This can only restrict visibility; the existing core and module rules still decide access.
   * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
   */
  static allows(note) {
    if (!this.available || this.#readingCatalog || note.isPreview) return true;
    const selected = this.selection(note.document.parent?.id);
    if (selected === null) return true;
    const tags = this.tags(note.document);
    return tags.length ? tags.some((tag) => selected.includes(tag)) : selected.includes("");
  }

  /**
   * Persist this user's category selection for the scene and refresh the map.
   * @param {string[] | null} selected - Selected Tagger tag names. Null restores all categories.
   * @param {string} [sceneId] - World scene ID. The viewed scene is used where the argument is optional.
   */
  static async select(selected, sceneId = canvas.scene?.id) {
    if (!this.available || !sceneId) return;
    const saved = foundry.utils.deepClone(game.settings.get(CONSTANTS.MODULE_ID, "pinCategoryFilters"));
    const key = `${game.user.id}:${sceneId}`;
    if (selected === null) delete saved[key];
    else saved[key] = [...new Set(selected)];
    await game.settings.set(CONSTANTS.MODULE_ID, "pinCategoryFilters", saved);
  }

  /** Inspect normal visibility synchronously, ignoring only our personal category selection. */
  static catalog() {
    const tags = new Set();
    this.#readingCatalog = true;
    try {
      for (const note of canvas.notes?.placeables ?? []) {
        if (note.isPreview || !note.isVisible) continue;
        for (const tag of this.tags(note.document)) tags.add(tag);
      }
    } finally {
      this.#readingCatalog = false;
    }
    return [...tags].sort((a, b) => a.localeCompare(b));
  }

  /** Recompute visibility and release pins hidden by the new selection. */
  static refresh() {
    for (const note of canvas.notes?.placeables ?? []) {
      if (note.controlled && !this.allows(note)) note.release();
      note.renderFlags.set({ refreshVisibility: true });
    }
    // Close delayed or already open previews immediately when their filter changes.
    Hooks.callAll(`${CONSTANTS.MODULE_ID}.categoryFilterChanged`);
    const tab = ui.placeables?.tab;
    if (tab?.rendered && tab.collectionName === "notes") tab._applyFilters();
    this.refreshControls();
  }

  /** Update category controls in open note filter windows. */
  static refreshControls() {
    for (const app of foundry.applications.instances.values()) {
      if (app instanceof foundry.applications.sidebar.filters.PlaceableFilter && app.rendered)
        this.renderControls(app, app.element);
    }
  }

  /**
   * Extend the native v14 filter dialog. The legend keeps its entries available for editing.
   * @param {object} app - Foundry application whose document or rendered interface is being updated.
   * @param {HTMLElement} root - Root element of the rendered application.
   */
  static renderControls(app, root) {
    if (app.tab.collectionName !== "notes") return;
    const previous = root.querySelector(".pin-cushion-categories");
    if (!this.available || !canvas.ready) {
      previous?.remove();
      return;
    }
    const sceneId = canvas.scene.id;
    const tags = ["", ...this.catalog()];
    const selected = this.selection(sceneId);
    const signature = JSON.stringify([sceneId, tags]);
    if (previous?.dataset.signature === signature) {
      for (const input of previous.querySelectorAll('input[type="checkbox"]'))
        input.checked = selected === null || selected.includes(input.value);
      return;
    }
    const fieldset = document.createElement("fieldset");
    fieldset.className = "pin-cushion-categories";
    fieldset.dataset.signature = signature;
    const localize = (key) => game.i18n.localize(`pin-cushion.Categories.${key}`);
    const legend = document.createElement("legend");
    legend.textContent = localize("Title");
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = localize("Hint");
    const buttons = document.createElement("div");
    buttons.className = "flexrow";
    for (const [label, value] of [
      ["All", null],
      ["None", []],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = localize(label);
      button.addEventListener("click", () => {
        void this.select(value, sceneId).catch((error) => Logger.error(error.message, true));
      });
      buttons.append(button);
    }
    const choices = document.createElement("div");
    choices.className = "pin-cushion-category-choices";
    for (const tag of tags) {
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = tag;
      checkbox.checked = selected === null || selected.includes(tag);
      checkbox.addEventListener("change", () => {
        const next = new Set(this.selection(sceneId) ?? tags);
        if (checkbox.checked) next.add(tag);
        else next.delete(tag);
        void this.select([...next], sceneId).catch((error) => Logger.error(error.message, true));
      });
      label.append(checkbox, document.createTextNode(tag || localize("Untagged")));
      choices.append(label);
    }
    fieldset.append(legend, hint, buttons, choices);
    const focused =
      previous?.contains(document.activeElement) && document.activeElement.matches('input[type="checkbox"]')
        ? document.activeElement.value
        : undefined;
    if (previous) previous.replaceWith(fieldset);
    else root.querySelector('[data-action="clear"]')?.before(fieldset);
    if (focused !== undefined) [...choices.querySelectorAll("input")].find((input) => input.value === focused)?.focus();
    app.setPosition({ height: "auto" });
  }

  /** Connect the scene's note filters to Foundry and Tagger updates. */
  static registerHooks() {
    game.settings.register(CONSTANTS.MODULE_ID, "pinCategoryFilters", {
      scope: "client",
      config: false,
      type: Object,
      default: {},
      onChange: () => this.refresh(),
    });
    Hooks.on("renderPlaceableFilter", (app, root) => this.renderControls(app, root));
    Hooks.once("setup", () => {
      if (!this.available) return;
      const tab = "foundry.applications.sidebar.tabs.NoteTab.prototype";
      libWrapper.register(
        CONSTANTS.MODULE_ID,
        `${tab}._hasAdvancedFilters`,
        function (wrapped, ...args) {
          return wrapped(...args) || (PinCategories.available && PinCategories.selection() !== null);
        },
        "WRAPPER",
      );
      libWrapper.register(
        CONSTANTS.MODULE_ID,
        `${tab}._clearFilters`,
        function (wrapped, ...args) {
          const result = wrapped(...args);
          void PinCategories.select(null).catch((error) => Logger.error(error.message, true));
          return result;
        },
        "WRAPPER",
      );
      libWrapper.register(
        CONSTANTS.MODULE_ID,
        `${tab}._applyFilters`,
        function (wrapped, ...args) {
          const result = wrapped(...args);
          PinCategories.refreshControls();
          return result;
        },
        "WRAPPER",
      );
    });
    for (const hook of [
      "canvasReady",
      "createNote",
      "updateNote",
      "deleteNote",
      "updateUser",
      "updateSetting",
      "updateJournalEntry",
      "updateJournalEntryPage",
      "deleteJournalEntry",
      "deleteJournalEntryPage",
    ]) {
      Hooks.on(hook, (doc) => {
        if (hook === "updateSetting" && doc.key === CONSTANTS.WORLD_TIME_SETTING) return;
        if (this.available) this.refresh();
      });
    }
    for (const hook of ["sightRefresh", "updateToken", "createToken", "deleteToken", "updateActor"])
      Hooks.on(hook, () => {
        if (this.available) this.refreshControls();
      });
  }
}
