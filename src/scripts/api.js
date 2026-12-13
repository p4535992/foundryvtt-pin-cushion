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

const API = {
  version: 1,
  notes: {
    ...notes,
    openCreateDialog({x, y}) {
      if (!canvas.ready || !game.user.can("NOTE_CREATE") || !game.user.can("JOURNAL_CREATE"))
        throw new Error("Creating a journal pin requires a viewed scene and note and journal creation permissions.");
      if (!Number.isInteger(x) || !Number.isInteger(y)) throw new TypeError("Integer scene coordinates are required.");
      const point = canvas.clientCoordinatesFromCanvas({x, y});
      return API.pinCushion._createDialog({clientX: point.x, clientY: point.y});
    },
  },
  scenes,
  journals: {
    create: spec => PinCushion.createJournal({renderSheet:false, ...spec}),
    pick(current) {
      const page = current?.documentName === "JournalEntryPage" ? current : null;
      return pickJournal(page?.parent ?? current, page, PinCushion._addJournalThumbnail);
    },
    headings: page => (pageOutline(page)?.headings ?? [])
      .filter(h => page.isOwner || !h.element.closest(".secret:not(.revealed)"))
      .map(({slug,text,level}) => ({slug,text,level})),
    artwork: pageArtwork,
    findPins: doc => JournalTools.findLinkedPins(doc),
    showPins: doc => JournalTools.showLinkedPins(doc),
    split: (page,options) => JournalTools.split(page,options),
    join: folder => JournalTools.join(folder),
    openSplitDialog: page => JournalTools.openSplit(page),
    openJoinDialog: folder => JournalTools.openJoin(folder),
  },
  icons: {search:searchFontIcons},
  view: {setNotesVisible:setNotesDisplay},
  categories: {
    get available() { return PinCategories.available; },
    list: () => PinCategories.available ? PinCategories.catalog() : [],
    selection: sceneId => PinCategories.selection(sceneId),
    select(tags, sceneId) {
      if (!PinCategories.available) throw new Error("The Tagger module is required.");
      if (tags !== null && !(Array.isArray(tags) && tags.every(tag => typeof tag === "string"))) throw new TypeError("Expected tag names or null.");
      return PinCategories.select(tags, sceneId);
    },
  },
  settings: {
    resetWorld: resetWorldSettings,
    keys: () => Array.from(game.settings.settings.values()).filter(s => s.namespace === MODULE_ID && s.config).map(s => s.key),
    get: key => game.settings.get(MODULE_ID, key),
    set(key, value) {
      const setting = game.settings.settings.get(`${MODULE_ID}.${key}`);
      if (!setting?.config) throw new Error("Unknown or internal Pin Cushion setting.");
      if ((setting.scope === "world" || setting.restricted) && !game.user.can("SETTINGS_MODIFY"))
        throw new Error("Changing this setting requires permission to configure the world.");
      return game.settings.set(MODULE_ID, key, value);
    },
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

  /** Request a supported local GM action; the native socket authenticates remote callers. */
  async requestEventArr(...inAttributes) {
    return requestEvent(inAttributes[0]);
  },

  /** Preserve positional macro calls and return the updated data. */
  async setNoteRevealedArr(...inAttributes) {
    return this.setNoteRevealed(...inAttributes);
  },

  /** Set flags in data only; callers are responsible for persisting the result. */
  async setNoteRevealed(notedata, visible) {
    return setNoteRevealed(notedata, visible);
  },
};
export default API;
