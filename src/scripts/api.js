/**
 * Expose the operations available to Pin Cushion macros and add-on modules.
 * @module
 */

/** @import { JournalCreation, JournalDocument, JournalFolder, JournalPage, PinDocument, PinRef, Point, SplitOptions } from "./pin-api.js" */

/** @import { JournalTarget, NavigationAction, PinCreationData, PinFields, PinPatch, PinSpec, SceneDocument, SceneRef } from "./pin-api.js" */

import { SceneNavigation } from "./scene-navigation.js";
import { JournalTools } from "./journals/journal-tools.js";
import { PinCushion } from "./applications/pin-cushion.js";
import { requestEvent, setNoteRevealed } from "./socket/handlers.js";
import { moduleSocket } from "./socket/module-socket.js";
import { notes, scenes } from "./pin-api.js";
import { PinCategories } from "./pin-categories.js";
import { setNotesDisplay } from "./note-keybindings.js";
import { MODULE_ID } from "./constants.js";
import { pageArtwork, pageOutline } from "./journals/page-preview.js";
import { searchFontIcons } from "./font-icons.js";
import { pickJournal } from "./journals/link-picker.js";
import { resetWorldSettings } from "./settings.js";

/**
 * @callback ShowPinPreview - Schedule the native hover preview for a visible pin on the viewed scene.
 * @param {PinRef} pin - World note UUID, NoteDocument or Note placeable.
 * @returns {boolean} Whether the preview was scheduled.
 */

/**
 * @callback ClosePinPreview - Dismiss the visible preview and cancel any pending hover timer.
 * @returns {void}
 */

/**
 * Client controls available once Foundry has initialized the module.
 * @typedef {object} PinView
 * @property {typeof setNotesDisplay} setNotesVisible - Show or hide map notes on this client.
 * @property {ShowPinPreview} showPreview - Schedule a preview using the client's delay.
 * @property {ClosePinPreview} closePreview - Dismiss the preview immediately.
 */

/**
 * Pin Cushion operations installed on the Foundry module record during setup.
 * @namespace
 */
const API = {
  version: 1,
  /** Map pin authoring and configuration.
   * @namespace
   */
  notes: {
    ...notes,
    /**
     * Open the interactive journal and note creation form at scene coordinates.
     * @param {Point} point - Map position in scene pixels at which to open the form.
     * @returns {unknown}
     */
    openCreateDialog({x, y}) {
      if (!canvas.ready || !game.user.can("NOTE_CREATE") || !game.user.can("JOURNAL_CREATE"))
        throw new Error("Creating a journal pin requires a viewed scene and note and journal creation permissions.");
      if (!Number.isInteger(x) || !Number.isInteger(y)) throw new TypeError("Integer scene coordinates are required.");
      const point = canvas.clientCoordinatesFromCanvas({x, y});
      return API.pinCushion._createDialog({clientX: point.x, clientY: point.y});
    },
  },
  scenes,
  /** World journal creation, linking, splitting and joining.
   * @namespace
   */
  journals: {
    /**
     * Create a world journal with optional initial pages and ownership.
     * @param {JournalCreation} spec - Journal name, ownership, folder and initial page sources.
     * @returns {Promise<JournalDocument | undefined>} Created world journal, if creation completes.
     */
    create: spec => PinCushion.createJournal({renderSheet:false, ...spec}),
    /**
     * Browse world journals and pages, optionally starting from a current document.
     * @param {JournalDocument | JournalPage | null} [current] - World entry or page initially selected in the picker.
     * @returns {Promise<JournalDocument | JournalPage | null | undefined>} Chosen entry or page, null for unlink, or undefined when cancelled.
     */
    pick(current) {
      const page = current?.documentName === "JournalEntryPage" ? current : null;
      return pickJournal(page?.parent ?? current, page, PinCushion._addJournalThumbnail);
    },
    /**
     * List headings the caller may see, with slugs suitable for a pin link.
     * @param {JournalPage} page - Source world journal page.
     * @returns {{slug: string, text: string, level: number}[]} Visible headings with their slugs and levels in page order.
     */
    headings: page => (pageOutline(page)?.headings ?? [])
      .filter(h => page.isOwner || !h.element.closest(".secret:not(.revealed)"))
      .map(({slug,text,level}) => ({slug,text,level})),
    /** List preview illustrations accessible to the caller.
     * @param {JournalPage} page - Linked page.
     */
    artwork: page => pageArtwork(page),
    /**
     * Find notes linked to a world journal or one of its pages.
     * @param {JournalDocument | JournalPage} doc - World journal or page whose linked pins the GM wants to locate.
     * @returns {PinDocument[]} Saved note documents in scene order.
     */
    findPins: doc => JournalTools.findLinkedPins(doc),
    /**
     * Open the GM's linked pin list.
     * @param {JournalDocument | JournalPage} doc - World journal or page whose linked pins the GM wants to locate.
     * @returns {Promise<unknown>}
     */
    showPins: doc => JournalTools.showLinkedPins(doc),
    /**
     * Split an HTML journal page at the selected heading level.
     * @param {JournalPage} page - Source world journal page.
     * @param {SplitOptions} options - Heading level, split target, nesting, and optional source check.
     * @returns {Promise<JournalPage[]>} Created journal page documents.
     */
    split: (page,options) => JournalTools.split(page,options),
    /**
     * Create one journal from the contents of a journal folder.
     * @param {JournalFolder} folder - World journal folder to combine.
     * @returns {Promise<JournalDocument | undefined>} Combined journal if creation completes.
     */
    join: folder => JournalTools.join(folder),
    /**
     * Preview the sections before splitting a page.
     * @param {JournalPage} page - Source world journal page.
     * @returns {Promise<unknown>}
     */
    openSplitDialog: page => JournalTools.openSplit(page),
    /**
     * Preview a folder before combining its journals.
     * @param {JournalFolder} folder - World journal folder to combine.
     * @returns {Promise<unknown>}
     */
    openJoinDialog: folder => JournalTools.openJoin(folder),
  },
  /** Search the icon catalog installed with Foundry.
   * @namespace
   */
  icons: {
    /** Search the Font Awesome catalog supplied by the running Foundry client. */
    search: searchFontIcons,
  },
  /** Client display controls. The preview controller supplies the preview actions during startup.
   * @type {PinView}
   */
  view: {setNotesVisible:setNotesDisplay},
  /** Per-user scene category filters backed by Tagger.
   * @namespace
   */
  categories: {
    /** Whether Tagger supplies categories in the current world. */
    get available() { return PinCategories.available; },
    /**
     * List visible tags on pins in the viewed scene.
     * @returns {string[]} Tag names used by visible notes on the viewed scene.
     */
    list: () => PinCategories.available ? PinCategories.catalog() : [],
    /**
     * Read the caller's filter for the given or viewed scene.
     * @param {string} [sceneId] - World scene ID. Omit it to use the viewed scene.
     * @returns {string[] | null} Selected category names, or null when all are visible.
     */
    selection: sceneId => PinCategories.selection(sceneId),
    /**
     * Save the scene filter. Pass null to show all categories.
     * @param {string[] | null} tags - Tag names to show. An empty array hides all categories and null clears the filter.
     * @param {string} [sceneId] - World scene ID. Omit it to use the viewed scene.
     * @returns {Promise<void>}
     */
    select(tags, sceneId) {
      if (!PinCategories.available) throw new Error("The Tagger module is required.");
      if (tags !== null && !(Array.isArray(tags) && tags.every(tag => typeof tag === "string"))) throw new TypeError("Expected tag names or null.");
      return PinCategories.select(tags, sceneId);
    },
  },
  /** Read and change registered Pin Cushion preferences.
   * @namespace
   */
  settings: {
    /** Restore world-scoped Pin Cushion preferences to their defaults. */
    resetWorld: resetWorldSettings,
    /**
     * List configurable setting keys in the Pin Cushion namespace.
     * @returns {string[]} Names of configurable Pin Cushion settings.
     */
    keys: () => Array.from(game.settings.settings.values()).filter(s => s.namespace === MODULE_ID && s.config).map(s => s.key),
    /**
     * Read the named setting for the current client or world.
     * @param {string} key - Pin Cushion setting key, as returned by settings.keys().
     * @returns {unknown} Current client or world setting value.
     */
    get: key => game.settings.get(MODULE_ID, key),
    /**
     * Validate the setting and caller permissions before saving.
     * @param {string} key - Pin Cushion setting key, as returned by settings.keys().
     * @param {unknown} value - New setting value in the format registered for that key.
     * @returns {Promise<unknown>} Saved value returned by Foundry.
     */
    set(key, value) {
      const setting = game.settings.settings.get(`${MODULE_ID}.${key}`);
      if (!setting?.config) throw new Error("Unknown or internal Pin Cushion setting.");
      if ((setting.scope === "world" || setting.restricted) && !game.user.can("SETTINGS_MODIFY"))
        throw new Error("Changing this setting requires permission to configure the world.");
      return game.settings.set(MODULE_ID, key, value);
    },
    /**
     * Open the GM confirmation dialog for resetting world settings.
     * @returns {unknown}
     */
    resetDialog() {
      if (!game.user.isGM) throw new Error("Resetting world settings requires a GM.");
      const menu = game.settings.menus.get(`${MODULE_ID}.resetAllSettings`);
      return new menu.type().render({force:true});
    },
  },
  pinCushion: new PinCushion(),
  socket: moduleSocket,
  sceneNavigation: SceneNavigation,
  journalTools: JournalTools,

  /**
   * Request a supported local GM action; the native socket authenticates remote callers.
   * @param {...unknown} inAttributes - Positional arguments. The first is a request with action set to createFolder.
   */
  async requestEventArr(...inAttributes) {
    return requestEvent(inAttributes[0]);
  },

  /**
   * Preserve positional macro calls and return the updated data.
   * @param {...unknown} inAttributes - Note source data followed by the desired boolean reveal state.
   */
  async setNoteRevealedArr(...inAttributes) {
    return this.setNoteRevealed(...inAttributes);
  },

  /**
   * Set flags in data only; callers are responsible for persisting the result.
   * @param {Record<string, unknown>} notedata - Mutable Foundry note source data, before it is saved.
   * @param {boolean} [visible] - Desired reveal state. Omit it to use the existing reveal flag.
   */
  async setNoteRevealed(notedata, visible) {
    return setNoteRevealed(notedata, visible);
  },
};
export default API;
