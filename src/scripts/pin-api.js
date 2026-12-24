/**
 * Build, update and read map pins and scene defaults from JavaScript.
 * @module
 */

/** @import { OptionField } from "./pin-options.js" */

import { nativeStyle, nativeOverride, initialStyle } from "./appearance.js";
import { MODULE_ID } from "./constants.js";
import { PinCushion } from "./applications/pin-cushion.js";
import { AdvancedPins } from "./advanced-pins.js";
import { PinCategories } from "./pin-categories.js";
import { PinZoom } from "./pin-zoom.js";
import { SceneNavigation } from "./scene-navigation.js";
import { sceneCreationDefaults, notePreviewMode, outlineMode, scaleMode } from "./note-defaults.js";
import { getLabelOffsets } from "./label-offsets.js";
import { setNoteRevealed } from "./socket/handlers.js";
import { pageArtwork } from "./journals/page-preview.js";
import { journalLinkChanges } from "./journals/pin-link.js";
import { JournalTools } from "./journals/journal-tools.js";
import { noteGroups, optionChanges, pinOptions, playerOptions, record, sceneOptions } from "./pin-options.js";
import { retrieveFirstImageFromJournalId } from "./lib/lib.js";

const prefix = `flags.${MODULE_ID}`;
const native = [
  "x",
  "y",
  "elevation",
  "levels",
  "sort",
  "locked",
  "iconSize",
  "text",
  "fontFamily",
  "fontSize",
  "textAnchor",
  "textColor",
  "global",
];
const placement = ["x", "y", "elevation", "levels", "sort", "locked"];
const allowedFields = new Set([...placement, "link", "tags", ...Object.keys(noteGroups)]);

/**
 * Resolve a scene reference against the current world's scene collection.
 * @param {object | string} ref - World scene document, ID or UUID to resolve.
 */
function sceneFor(ref) {
  const scene = typeof ref === "string" ? (game.scenes.get(ref) ?? foundry.utils.fromUuidSync(ref)) : ref;
  if (!scene || game.scenes.get(scene.id) !== scene) throw new Error("A world Scene is required.");
  return scene;
}

/**
 * Resolve a saved world note and check access for the requested operation.
 * @param {PinRef} ref - Saved note document, placeable or world UUID to resolve.
 * @param {string} [action] - Permission to check when an edit or deletion is requested.
 */
function noteFor(ref, action) {
  const note = typeof ref === "string" ? foundry.utils.fromUuidSync(ref) : (ref?.document ?? ref);
  if (!note || game.scenes.get(note.parent?.id)?.notes.get(note.id) !== note)
    throw new Error("A saved world Note is required.");
  if (action && (!note.isOwner || !note.canUserModify(game.user, action)))
    throw new Error(`Cannot ${action} this note.`);
  return note;
}

/**
 * Resolve a visible placeable for a pin on the currently viewed scene.
 * @param {PinRef} ref - Saved note whose visible placeable is required.
 */
function onMap(ref) {
  const pin = noteFor(ref).object;
  if (
    !canvas.ready ||
    !canvas.notes.objects?.worldVisible ||
    pin?.document.parent !== canvas.scene ||
    !pin?.visible ||
    !pin.isVisible ||
    pin.isPreview
  )
    throw new Error("This pin is not visible on the current map.");
  return pin;
}

/**
 * Reject unrecognized properties before processing an authoring request.
 * @param {object} input - Partial option values supplied by the caller.
 * @param {Set<string>} keys - Permitted property names for this input.
 * @param {string} label - Human-readable field name included in validation errors.
 */
function assertKeys(input, keys, label) {
  for (const key of Object.keys(record(input, label))) {
    if (!keys.has(key)) throw new TypeError(`Unknown ${label} field: ${key}`);
  }
}

/**
 * Check that supplied minimum and maximum values are in ascending order.
 * @param {number | null} min - Lower bound, when supplied.
 * @param {number | null} max - Upper bound, when supplied.
 * @param {string} label - Human-readable field name included in validation errors.
 */
function validateRange(min, max, label) {
  if (min != null && max != null && min > max) throw new RangeError(`Invalid ${label} range.`);
}

/**
 * Resolve a journal or page reference into note entry, page and heading fields.
 * @param {PinPatch['link']} link - World journal target, heading selection or null.
 */
function resolveLink(link) {
  if (link === null) return null;
  const wrapped = link && Object.hasOwn(link, "target");
  if (wrapped) assertKeys(link, new Set(["target", "heading"]), "link");
  const target = wrapped ? link.target : link;
  const document = typeof target === "string" ? foundry.utils.fromUuidSync(target) : target;
  const page = document?.documentName === "JournalEntryPage" ? document : null;
  const journal = page?.parent ?? document;
  if (!journal || game.journal.get(journal.id) !== journal || (page && journal.pages.get(page.id) !== page))
    throw new Error("Choose a world journal or journal page.");
  return { entryId: journal.id, pageId: page?.id ?? null, anchor: wrapped ? (link.heading ?? "") : "" };
}

/**
 * Convert grouped authoring options into native fields and Pin Cushion flags.
 * @param {PinPatch} spec - Grouped options to translate into native fields and flags.
 */
function unpack(spec) {
  assertKeys(spec, allowedFields, "note");
  const values = { options: {} };
  for (const key of [...placement, "tags"]) if (Object.hasOwn(spec, key)) values[key] = spec[key];
  for (const key of ["x", "y", "sort"])
    if (key in values && !Number.isInteger(values[key])) throw new TypeError(`${key} must be an integer.`);
  if ("elevation" in values && !Number.isFinite(values.elevation))
    throw new TypeError("elevation must be a finite number.");
  if ("locked" in values && typeof values.locked !== "boolean") throw new TypeError("locked must be a boolean.");
  if ("levels" in values && (!Array.isArray(values.levels) || !values.levels.every((id) => typeof id === "string")))
    throw new TypeError("levels must be an array of scene level IDs.");
  if ("link" in spec) values.link = resolveLink(spec.link);
  for (const [group, fields] of Object.entries(noteGroups)) {
    if (!Object.hasOwn(spec, group)) continue;
    assertKeys(spec[group], new Set(Object.keys(fields)), group);
    for (const [name, value] of Object.entries(spec[group])) {
      const { key, flag, type } = fields[name];
      if (flag) {
        if (key === "destinationSceneId" && value) values.options[key] = sceneFor(value).id;
        else if (key === "overlayPage" && value?.documentName === "JournalEntryPage") values.options[key] = value.uuid;
        else values.options[key] = value;
      } else {
        if (value === null) {
          if (!Object.values(nativeStyle).includes(key)) throw new TypeError(`Invalid value for ${group}.${name}.`);
          foundry.utils.setProperty(values, key, null);
          continue;
        }
        optionChanges({ [name]: value }, { [name]: type }, group);
        foundry.utils.setProperty(
          values,
          key,
          key === "textAnchor" ? CONST.TEXT_ANCHOR_POINTS[value.toUpperCase()] : value,
        );
      }
    }
  }
  return values;
}

/**
 * Group a note's stored values into an editable authoring specification.
 * @param {Record<string, unknown>} data - Data supplied by Foundry for this operation.
 */
function pack(data) {
  const spec = Object.fromEntries(placement.map((key) => [key, data[key]]));
  spec.link = data.link;
  if (data.tags) spec.tags = data.tags;
  for (const [group, fields] of Object.entries(noteGroups)) {
    const values = {};
    for (const [name, { key, flag }] of Object.entries(fields)) {
      const value = flag ? data.options[key] : foundry.utils.getProperty(data, key);
      if (value === undefined) continue;
      values[name] =
        key === "textAnchor"
          ? Object.keys(CONST.TEXT_ANCHOR_POINTS)
              .find((k) => CONST.TEXT_ANCHOR_POINTS[k] === value)
              ?.toLowerCase()
          : value;
    }
    if (Object.keys(values).length) spec[group] = values;
  }
  return spec;
}

/**
 * Validate a partial specification and build a single Foundry document update.
 * @param {PinPatch} input - Only the fields requested for creation or update.
 * @param {PinDocument} [note] - Saved note providing existing flags, when updating.
 */
export function noteChanges(input, note) {
  const spec = unpack(input);
  const data = {};
  for (const key of native) {
    if (Object.hasOwn(spec, key)) data[key] = foundry.utils.deepClone(spec[key]);
  }
  if (Object.hasOwn(spec, "texture")) {
    data.texture = { ...spec.texture };
    if ("src" in spec.texture && note?.getFlag(MODULE_ID, "cushionIcon") !== undefined)
      data[`${prefix}.cushionIcon`] = spec.texture.src;
  }
  if (Object.hasOwn(spec, "link")) {
    Object.assign(data, journalLinkChanges(note, spec.link).changes);
  }
  for (const [key, path] of Object.entries(nativeStyle)) {
    const value = foundry.utils.getProperty(spec, path);
    if (value === undefined) continue;
    if (value === null)
      foundry.utils.setProperty(
        data,
        path,
        key === "labelAnchor" ? CONST.TEXT_ANCHOR_POINTS.BOTTOM : initialStyle[key],
      );
    data[prefix + ".nativeOverrides." + key] = value !== null;
  }
  const opts = spec.options;
  Object.assign(data, optionChanges(opts, pinOptions, prefix, game.user.isGM ? null : playerOptions));
  // Choosing a file in the icon picker switches the active pin from its glyph to that image.
  if (spec.texture?.src && !Object.hasOwn(opts, "fontIcon") && note?.getFlag(MODULE_ID, "fontIcon"))
    data[`${prefix}.fontIcon`] = new foundry.data.operators.ForcedDeletion();
  if (opts.fontIcon && !/^(?:solid|regular|brands):[a-z0-9-]+$/.test(opts.fontIcon))
    throw new TypeError("Use a Font Awesome value returned by icons.search().");
  const old = note?.flags[MODULE_ID] ?? {};
  // An older macro can still edit a pin after its sheet has saved the new mode.
  for (const [key, alias] of [
    ["frameMode", "hideBorder"],
    ["backgroundMode", "hasBackground"],
  ]) {
    if (alias in opts && !(key in opts) && key in old)
      data[`${prefix}.${key}`] = new foundry.data.operators.ForcedDeletion();
  }
  const legacy = {
    frameMode: ["hideBorder"],
    backgroundMode: ["hasBackground"],
    previewMode: ["doNotShowJournalPreview"],
    outlineMode: ["labelEffectsEnabled"],
    labelScaleMode: ["labelScaleEnabled"],
    labelVisibility: ["labelMode", "textAlwaysVisible", "hideLabelOnHover", "hideLabel"],
    labelOffsetX: ["numberWsSuffixOnNameplate"],
    labelOffsetY: ["numberHsSuffixOnNameplate"],
  };
  for (const [key, aliases] of Object.entries(legacy)) {
    if (opts[key] === null)
      for (const alias of aliases)
        if (Object.hasOwn(old, alias)) data[`${prefix}.${alias}`] = new foundry.data.operators.ForcedDeletion();
  }
  const value = (key) => (Object.hasOwn(opts, key) ? opts[key] : old[key]);
  if ("minZoomLevel" in opts || "maxZoomLevel" in opts)
    validateRange(value("minZoomLevel"), value("maxZoomLevel") || undefined, "zoom");
  if (
    ["labelScaleMode", "labelMinSize", "labelMaxSize"].some((k) => k in opts) &&
    value("labelScaleMode") === "bounded"
  )
    validateRange(value("labelMinSize") ?? 12, value("labelMaxSize") ?? 48, "label size");
  if (opts.visibleUsers?.some((id) => !game.users.has(id) || game.users.get(id).isGM))
    throw new Error("visibleUsers must contain world player IDs.");
  if (opts.destinationSceneId && !SceneNavigation.canView(game.scenes.get(opts.destinationSceneId)))
    throw new Error("Unavailable destination scene.");
  if (value("overlayGMOnly") && (opts.overlayHtml || opts.overlayImage))
    throw new Error("Use a private journal page for GM-only overlay content.");
  if (
    opts.overlayPage &&
    (!/^JournalEntry\.[^.]+\.JournalEntryPage\.[^.]+$/.test(opts.overlayPage) ||
      !AdvancedPins.privatePageAvailable(foundry.utils.fromUuidSync(opts.overlayPage)))
  )
    throw new Error("A private world journal page is required.");
  if (opts.previewArtwork) {
    const page = "link" in spec ? game.journal.get(data.entryId)?.pages.get(data.pageId) : note?.page;
    if (!pageArtwork(page).some((image) => image.key === opts.previewArtwork))
      throw new Error("Unavailable page illustration.");
    if (opts.showImageExplicitSource) throw new Error("Choose a page illustration or an explicit image.");
    data[`${prefix}.showImageExplicitSource`] = "";
  } else if (opts.showImageExplicitSource) data[`${prefix}.previewArtwork`] = "";
  if ("tags" in spec) {
    if (!game.user.isGM || !PinCategories.available) throw new Error("Setting tags requires a GM and active Tagger.");
    if (!Array.isArray(spec.tags) || !spec.tags.every((t) => typeof t === "string" && t.trim()))
      throw new TypeError("tags must be an array of non-empty strings.");
    data["flags.tagger.tags"] = [...new Set(spec.tags.map((t) => t.trim()))];
  }
  return data;
}

/**
 * Apply scene and player defaults and validate the source for a new note.
 * @param {SceneRef} sceneRef - World scene where the draft will be created.
 * @param {PinSpec} spec - New pin options with integer scene coordinates.
 */
function createData(sceneRef, spec) {
  const scene = sceneFor(sceneRef);
  if (
    !CONFIG.Note.documentClass.canUserCreate(game.user) ||
    (!game.user.isGM && canvas.scene !== scene && !scene.visible)
  )
    throw new Error("Cannot create notes on this scene.");
  const changes = noteChanges(spec);
  if (![changes.x, changes.y].every(Number.isInteger))
    throw new TypeError("Integer scene coordinates x and y are required.");
  const playerDefaults = !game.user.isGM && game.settings.get(MODULE_ID, "playerPinDefaultsEnabled");
  const data = { global: !scene.tokenVision, ...(playerDefaults && PinCushion._getPinDefaults().data) };
  foundry.utils.mergeObject(data, sceneCreationDefaults(scene, changes));
  // Deletion keys apply only to persisted overrides. A new document has none.
  for (const [key, value] of Object.entries(changes))
    if (value instanceof foundry.data.operators.ForcedDeletion) delete changes[key];
  foundry.utils.mergeObject(data, foundry.utils.expandObject(changes));
  if (!data.texture?.src) {
    const artwork =
      game.settings.get(MODULE_ID, "showJournalImageByDefault") &&
      retrieveFirstImageFromJournalId(data.entryId, data.pageId, false);
    data.texture = {
      ...data.texture,
      src:
        artwork || game.settings.get(MODULE_ID, "defaultNoteImageOnCreate") || CONFIG.Note.documentClass.DEFAULT_ICON,
    };
  }
  if (playerDefaults) {
    return foundry.utils.expandObject(PinCushion.pinPlayerDefaultsGetSubmitData(data));
  }
  return data;
}

/**
 * Read only recognized flags that the caller may edit.
 * @param {Record<string, unknown>} flags - Saved Pin Cushion flags from the note document.
 * @param {Record<string, object>} schema - Validation descriptors defining the fields to read.
 * @param {Set<string> | null} [permitted] - Flags the caller can export. Omit to read all schema fields.
 */
function readOptions(flags, schema, permitted) {
  const result = {};
  for (const key of Object.keys(schema)) {
    if (Object.hasOwn(flags, key) && flags[key] != null && (!permitted || permitted.has(key)))
      result[key] = schema[key].fields
        ? readOptions(flags[key] ?? {}, schema[key].fields)
        : foundry.utils.deepClone(flags[key]);
  }
  return result;
}

/**
 * Create, read and edit map pins in world scenes.
 * @namespace
 */
export const notes = {
  /**
   * Grouped authoring fields, their bounds and who can edit each one.
   * @returns {PinFields} A fresh copy of the available field definitions.
   */
  fields: () =>
    Object.fromEntries(
      Object.entries(noteGroups).map(([group, fields]) => [
        group,
        Object.fromEntries(
          Object.entries(fields).map(([name, { key, type, flag }]) => [
            name,
            { ...foundry.utils.deepClone(type), gmOnly: flag && !playerOptions.has(key) },
          ]),
        ),
      ]),
    ),
  /**
   * Assemble native creation data with scene and player defaults, without saving a document.
   * @param {PinSpec} spec - Options for the new map pin, including integer x and y coordinates.
   * @param {SceneRef} [scene] - Scene document, ID or UUID. Omit it to use the viewed scene.
   * @returns {PinCreationData} Native embedded-note creation data without a database write.
   */
  build: (spec, scene = canvas.scene) => createData(scene, spec),
  /**
   * Create one saved note directly on the requested scene.
   * @param {PinSpec} spec - Pin specification with integer x and y in scene pixels.
   * @param {SceneRef} [sceneRef] - Scene document, ID or UUID to receive the new notes.
   * @returns {Promise<PinDocument>} Saved note document.
   */
  async create(spec, sceneRef = canvas.scene) {
    const [note] = await notes.createMany([spec], sceneRef);
    if (!note) throw new Error("Note creation was cancelled.");
    return note;
  },
  /**
   * Validate every draft before submitting one embedded-document batch.
   * @param {PinSpec[]} specs - Pin specifications to validate before the batch is created.
   * @param {SceneRef} [sceneRef] - Scene document, ID or UUID to receive the new notes.
   * @returns {Promise<PinDocument[]>} Saved note documents from the single batch request.
   */
  async createMany(specs, sceneRef = canvas.scene) {
    if (!Array.isArray(specs)) throw new TypeError("Expected an array of pin specifications.");
    const scene = sceneFor(sceneRef);
    const drafts = specs.map((spec) => createData(scene, spec));
    if (!drafts.length) return [];
    return scene.createEmbeddedDocuments("Note", drafts, { renderSheet: false });
  },
  /**
   * Export the pin's editable settings and linked journal UUID for copying or import.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @returns {PinSpec} Plain editable specification suitable for copying a pin.
   */
  read(ref) {
    const note = noteFor(ref, "update");
    const source = note.toObject();
    const flags = source.flags[MODULE_ID] ?? {};
    const permitted = game.user.isGM ? null : playerOptions;
    const options = readOptions(flags, pinOptions, permitted);
    if (game.user.isGM) {
      if (flags.doNotShowJournalPreview != null) options.previewMode = notePreviewMode(flags);
      if (flags.labelEffectsEnabled != null) options.outlineMode = outlineMode(flags);
      if (flags.labelScaleEnabled != null) options.labelScaleMode = scaleMode(flags);
      if (flags.numberWsSuffixOnNameplate != null || flags.numberHsSuffixOnNameplate != null) {
        const { x, y } = getLabelOffsets(flags);
        Object.assign(options, { labelOffsetX: x, labelOffsetY: y });
      }
      if (flags.overlayGMOnly) {
        delete options.overlayHtml;
        delete options.overlayImage;
      }
    }
    if (flags.textAlwaysVisible != null || flags.hideLabelOnHover || flags.hideLabel || flags.labelMode)
      options.labelVisibility = AdvancedPins.labelMode(flags, note.parent);
    const data = Object.fromEntries(native.map((key) => [key, source[key]]));
    data.texture = { src: flags.cushionIcon || source.texture.src, tint: source.texture.tint };
    // Omit inherited native values so a copied note follows the destination scene.
    for (const [key, path] of Object.entries(nativeStyle)) {
      if (!nativeOverride(note, key)) foundry.utils.setProperty(data, path, undefined);
    }
    if (
      typeof flags.playerPinDefaultsOriginalText === "string" &&
      source.text === [flags.playerPinDefaultsOriginalText, flags.playerPinDefaultsCharacterName].join("\n")
    )
      data.text = flags.playerPinDefaultsOriginalText;
    data.link = source.entryId
      ? {
          target: `JournalEntry.${source.entryId}` + (source.pageId ? `.JournalEntryPage.${source.pageId}` : ""),
          ...(source.flags.anchor?.slug && { heading: source.flags.anchor.slug }),
        }
      : null;
    data.options = options;
    if (game.user.isGM && PinCategories.available) data.tags = PinCategories.tags(note);
    return pack(data);
  },
  /**
   * Save a partial edit after validating fields and the caller's permissions.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @param {PinPatch} spec - Only the groups and properties to change. Omit a field to preserve it.
   * @returns {Promise<PinDocument | undefined>} Updated document, if Foundry completes the update.
   */
  async update(ref, spec) {
    const note = noteFor(ref, "update");
    const changes = noteChanges(spec, note);
    if ("text" in changes) PinCushion.pinPlayerDefaultsGetSubmitData(changes, note);
    return note.update(changes);
  },
  /**
   * Delete the pin from its scene, preserving its linked journal.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @returns {Promise<PinDocument | undefined>} Deleted document, if Foundry completes deletion.
   */
  remove: (ref) => noteFor(ref, "delete").delete(),
  /**
   * Persist a GM reveal or conceal action for a saved pin.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @param {boolean} visible - True to reveal the pin, false to conceal it.
   * @returns {Promise<PinDocument | undefined>} Updated document after the reveal flags are saved.
   */
  reveal(ref, visible) {
    const note = noteFor(ref, "update");
    if (!game.user.isGM || !game.settings.get(MODULE_ID, "revealedNotes"))
      throw new Error("Revealing a pin requires a GM and the reveal-state world setting.");
    if (typeof visible !== "boolean") throw new TypeError("Expected a boolean reveal state.");
    return note.update(setNoteRevealed({}, visible));
  },
  /**
   * Open the native configuration sheet for an editable note.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @returns {unknown}
   */
  configure: (ref) => noteFor(ref, "update").sheet.render({ force: true }),
  /**
   * Follow a visible map pin to its journal, page or heading.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @returns {unknown}
   */
  openJournal(ref) {
    const pin = onMap(ref);
    if (!pin.can(game.user, "view")) throw new Error("Cannot open this pin's journal.");
    return pin._onClickLeft2();
  },
  /**
   * Move the pin in scene coordinates, optionally snapping on the viewed scene.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @param {Point & {snap?:boolean}} point - Target x and y in scene pixels. Set snap to use the viewed scene's grid.
   * @returns {Promise<PinDocument | undefined>} Updated note after the position is saved.
   */
  move(ref, { x, y, snap = false }) {
    const note = noteFor(ref, "update");
    if (!Number.isInteger(x) || !Number.isInteger(y)) throw new TypeError("Integer scene coordinates are required.");
    if (
      note.locked ||
      (note.parent === canvas.scene &&
        canvas.tokens.active &&
        (!game.user.isGM ||
          !game.settings.get(MODULE_ID, "enableDragNoteOnTokenLayerIfGM") ||
          PinZoom.dragLocked(note.parent)))
    )
      throw new Error("Pin dragging is locked.");
    if (snap && note.parent !== canvas.scene) throw new Error("Snapping requires the viewed scene.");
    return note.update(snap ? canvas.notes.getSnappedPoint({ x, y }) : { x, y });
  },
  /**
   * Replace the pin's journal target or pass null to clear it.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @param {JournalTarget | null} target - Journal entry, page or UUID to link. Pass null to unlink.
   * @param {string} [heading] - Optional Foundry heading slug within the linked page.
   * @returns {Promise<PinDocument | undefined>} Updated document after relinking.
   */
  link: (ref, target, heading) => notes.update(ref, { link: heading ? { target, heading } : target }),
  /**
   * View the scene and pan the GM's canvas to the saved pin.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @returns {Promise<void>}
   */
  showOnMap: (ref) => JournalTools.showOnMap(noteFor(ref)),
  /**
   * List scenes the caller can reach through the visible pin.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @returns {SceneDocument[]} Accessible destination scenes for the caller.
   */
  destinations: (ref) => SceneNavigation.availableDestinations(onMap(ref)),
  /**
   * Open the contextual navigation control for a visible pin.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @returns {boolean} Whether a navigation control was opened.
   */
  openNavigation: (ref) => SceneNavigation.open(onMap(ref)),
  /**
   * Dispatch a scene action for an accessible destination.
   * @param {PinRef} ref - Saved NoteDocument, Note placeable or world note UUID.
   * @param {string} sceneId - ID of a scene returned by destinations() for this pin.
   * @param {NavigationAction} [action] - Scene action to perform. Only view is available to players.
   * @returns {Promise<unknown>}
   */
  navigate: (ref, sceneId, action = "view") => SceneNavigation.navigate(onMap(ref), sceneId, action),
};

/**
 * Manage scene defaults, journals and navigation pins.
 * @namespace
 */
export const scenes = {
  /**
   * Return a copy of the scene default definitions and their validation bounds.
   * @returns {SceneFields} A fresh copy of the available field definitions.
   */
  fields: () => foundry.utils.deepClone(sceneOptions),
  /**
   * Read the scene's saved Pin Cushion overrides.
   * @param {SceneRef} [ref] - World scene, scene ID or UUID. The default is the viewed scene.
   * @returns {SceneDefaults} Overrides stored on this scene.
   */
  getDefaults(ref = canvas.scene) {
    const scene = sceneFor(ref);
    if (!scene.canUserModify(game.user, "update")) throw new Error("Cannot configure this scene.");
    return readOptions(scene.flags[MODULE_ID] ?? {}, sceneOptions);
  },
  /**
   * Persist individual scene overrides, preserving omitted fields.
   * @param {SceneRef} ref - World scene, scene ID or UUID whose defaults should be changed.
   * @param {SceneDefaults} options - Scene overrides to write. A null property clears the corresponding saved override.
   * @returns {Promise<SceneDocument | undefined>} Updated scene if the update completes.
   */
  setDefaults(ref, options) {
    const scene = sceneFor(ref);
    if (!scene.canUserModify(game.user, "update")) throw new Error("Cannot configure this scene.");
    const changes = optionChanges(options, sceneOptions, prefix);
    const current = scene.flags[MODULE_ID] ?? {};
    const merged = (old, patch, key, fallback) => (Object.hasOwn(patch, key) ? patch[key] : old[key]) ?? fallback;
    if (
      ["labelScaleMode", "labelMinSize", "labelMaxSize"].some((k) => k in options) &&
      merged(current, options, "labelScaleMode", "world") === "bounded"
    )
      validateRange(
        merged(current, options, "labelMinSize", 12),
        merged(current, options, "labelMaxSize", 48),
        "label size",
      );
    if ("labelsAlwaysVisible" in options && !("labelVisibility" in options) && "labelVisibility" in current)
      changes[prefix + ".labelVisibility"] = new foundry.data.operators.ForcedDeletion();
    if ("labelVisibility" in options && !("labelsAlwaysVisible" in options) && current.labelsAlwaysVisible)
      changes[prefix + ".labelsAlwaysVisible"] = new foundry.data.operators.ForcedDeletion();
    if ("minZoomLevel" in options || "maxZoomLevel" in options)
      validateRange(
        merged(current, options, "minZoomLevel", 0),
        merged(current, options, "maxZoomLevel", 0) || undefined,
        "zoom",
      );
    if (options.pinZoom) {
      const zoom = (key) => merged(current.pinZoom ?? {}, options.pinZoom, key, undefined);
      validateRange(zoom("minScale") ?? 1, zoom("maxScale") ?? 1, "pin scale");
      validateRange(zoom("zoomFloor") ?? 0.1, zoom("zoomCeil"), "zoom");
    }
    return scene.update(changes);
  },
  /**
   * Find or create the navigation journal for this scene.
   * @param {SceneRef} ref - World scene that owns the navigation journal.
   * @returns {Promise<JournalDocument | undefined>} Journal associated with the scene after creation or lookup.
   */
  createJournal: (ref) => SceneNavigation.createSceneNotes(sceneFor(ref).id),
  /**
   * Place a pin on the viewed map that leads to the destination scene.
   * @param {SceneRef} ref - Destination world scene, scene ID or UUID.
   * @param {Point} point - Position of the new navigation pin on the viewed scene, in pixels.
   * @returns {Promise<unknown>}
   */
  addNavigationPin: (ref, point) => SceneNavigation.addPin(sceneFor(ref).id, point),
};

/**
 * Identity of a saved world document.
 * @typedef {{id: string, uuid: string, name: string}} NamedDocument
 */

/**
 * World scene supplied by Foundry.
 * @typedef {NamedDocument & {documentName: string}} SceneDocument
 */

/**
 * World journal entry.
 * @typedef {NamedDocument & {pages: {contents: JournalPage[]}}} JournalDocument
 */

/**
 * Page embedded in a world journal.
 * @typedef {NamedDocument & {parent: JournalDocument, type: string}} JournalPage
 */

/**
 * Folder of world journal entries.
 * @typedef {NamedDocument & {type: string, contents: JournalDocument[]}} JournalFolder
 */

/**
 * Saved note and its canvas position.
 * @typedef {{id: string, uuid: string, parent: SceneDocument, x: number, y: number, text: string}} PinDocument
 */

/**
 * Saved note UUID, document or canvas placeable.
 * @typedef {string | PinDocument | {document: PinDocument}} PinRef
 */

/**
 * World scene document, ID or UUID.
 * @typedef {string | SceneDocument} SceneRef
 */

/**
 * World journal or page document, or its UUID.
 * @typedef {string | JournalDocument | JournalPage} JournalTarget
 */

/**
 * Position in scene pixels.
 * @typedef {{x: number, y: number}} Point
 */

/**
 * Navigation actions available from the scene HUD.
 * @typedef {"view" | "activate" | "preload" | "navigation"} NavigationAction
 */

/**
 * Heading level (1 through 6), destination and optional source-content check for a split.
 * @typedef {{level: number, target?: "pages" | "entries", nest?: boolean, trim?: boolean, expectedContent?: string}} SplitOptions
 */

/**
 * Journal name, ownership level, destination folder, initial page sources and optional sheet display.
 * @typedef {{name: string, permission?: 0 | 1 | 2 | 3, folder?: string | null, pages?: Record<string, unknown>[], renderSheet?: boolean}} JournalCreation
 */

/**
 * Image or Font Awesome glyph for the map pin.
 * @typedef {object} PinIcon
 * @property {string} [image] - Foundry image path for the map icon.
 * @property {string | null} [tint] - Six-digit hex image tint, or null to clear it.
 * @property {number} [size] - Native icon size in pixels.
 * @property {string | null} [font] - Font Awesome family and icon name, such as solid:anchor.
 * @property {string | null} [color] - Six-digit hex glyph color.
 * @property {number | null} [ratio] - 1 keeps the icon square. Higher values stretch it horizontally.
 * @property {boolean | null} [background] - Legacy switch for the native icon background.
 * @property {"inherit" | "native" | "none" | "custom" | null} [backgroundMode] - Choose the pin backing independently of its frame.
 * @property {string | null} [backgroundColor] - Six-digit hex fill color.
 * @property {number | null} [backgroundOpacity] - Background opacity in percent (0 to 100).
 * @property {boolean | null} [transparent] - Use a transparent texture for the pin icon.
 * @property {boolean | null} [hideBorder] - Legacy switch for hiding the idle frame.
 * @property {"inherit" | "native" | "none" | "custom" | null} [frameMode] - Choose the frame around the icon.
 * @property {string | null} [frameColor] - Six-digit hex frame color.
 * @property {"rounded" | "square" | "circle" | "hexFlat" | "hexPoint" | "diamond" | "ellipse" | null} [frameShape] - Custom frame and backing shape.
 * @property {number | null} [framePadding] - Gap around the image in pixels (0 to 100).
 * @property {"inherit" | "native" | "frame" | "custom" | null} [interactionMode] - Choose the clickable area independently.
 * @property {number | null} [interactionPadding] - Extra hit margin in custom mode (0 to 100 pixels).
 * @property {number | null} [frameWidth] - Frame width in pixels (1 to 10).
 * @property {number | null} [frameOpacity] - Frame opacity in percent (0 to 100).
 * @property {boolean | null} [hideForPlayers] - Players see no icon. GMs see a faded icon for editing.
 * @property {boolean | null} [usePlayerImage] - Use the player-specific icon on player clients.
 * @property {string | null} [playerImage] - Choose the image players see for this note.
 */

/**
 * Label content, anchor and offset in canvas pixels.
 * @typedef {object} PinLabel
 * @property {string} [text] - Text displayed next to the pin.
 * @property {string | null} [font] - Name of the Foundry font family.
 * @property {number | null} [size] - Base label font size in pixels.
 * @property {string | null} [color] - Six-digit hex text color.
 * @property {"top" | "bottom" | "left" | "right" | "center" | null} [anchor] - Starting position for automatic label layout.
 * @property {string | null} [gmText] - Alternative label visible to the GM.
 * @property {boolean | null} [textOnly] - Render the label as the pin's hit target.
 * @property {number | null} [width] - Stretch the text across this many scene pixels. Use 0 for its natural width.
 * @property {number | null} [bend] - Vertical bend in canvas pixels.
 * @property {number | null} [rotation] - Rotate the text around the map point by this angle in degrees.
 * @property {number | null} [offsetX] - Horizontal adjustment from the anchor in pixels.
 * @property {number | null} [offsetY] - Vertical adjustment from the anchor in pixels.
 * @property {"inherit" | "hover" | "always" | "away" | "never" | null} [visibility] - When the label appears on the map.
 * @property {"inherit" | "world" | "native" | "bounded" | null} [scale] - How the label responds to canvas zoom.
 * @property {number | null} [minSize] - Set the smallest label size in screen pixels when zooming out.
 * @property {number | null} [maxSize] - Set the largest label size in screen pixels when zooming in.
 */

/**
 * Stroke drawn around the note label.
 * @typedef {object} PinOutline
 * @property {"inherit" | "native" | "none" | "custom" | null} [mode] - Use native, custom or inherited label outlines, or disable them.
 * @property {string | null} [color] - Choose the color around each letter.
 * @property {number | null} [opacity] - 0 makes the outline invisible. 1 makes it fully opaque.
 * @property {number | null} [width] - Increase the width of the outline, or use 0 to remove it.
 */

/**
 * Drop shadow applied to the label.
 * @typedef {object} PinShadow
 * @property {boolean | null} [enabled] - Draw a shadow behind the label text.
 * @property {string | null} [color] - Choose the color of the text shadow.
 * @property {number | null} [opacity] - 0 hides the shadow. 1 makes it fully opaque.
 * @property {number | null} [distance] - Move the shadow farther from the letters.
 * @property {number | null} [blur] - Use a higher value for softer shadow edges.
 * @property {number | null} [angle] - Choose the direction of the shadow in degrees.
 */

/**
 * Reveal state and audience rules for the pin.
 * @typedef {object} PinVisibility
 * @property {boolean} [global] - Use Foundry's global note visibility.
 * @property {boolean | null} [gmOnly] - Only GMs can see this pin on the map.
 * @property {boolean | null} [useReveal] - Use the note's reveal state to control when players can see the pin.
 * @property {boolean | null} [revealed] - Reveal the pin to eligible players. Clear this to hide it from players.
 * @property {"all" | "selected" | "except" | null} [mode] - Include or exclude the listed players.
 * @property {string[] | null} [users] - Choose the players to include or exclude in the selected display mode.
 * @property {number | null} [distance] - Maximum distance from an owned token in scene units.
 * @property {number | null} [minZoom] - Lowest canvas zoom at which the pin appears.
 * @property {number | null} [maxZoom] - Highest canvas zoom at which the pin appears.
 */

/**
 * Content, placement and styling for the journal preview.
 * @typedef {object} PinPreview
 * @property {"inherit" | "show" | "hide" | null} [mode] - Override the scene's hover preview preference.
 * @property {boolean | null} [showImage] - Use an image as the journal preview content.
 * @property {string | null} [image] - Explicit Foundry image path for the preview.
 * @property {string | null} [artwork] - Illustration key returned by journals.artwork().
 * @property {boolean | null} [linkedSection] - Limit the preview to the linked heading.
 * @property {string | null} [description] - Custom preview text that replaces the linked page's content.
 * @property {boolean | null} [textSnippet] - Show a plain-text excerpt up to the world's preview length limit.
 * @property {number | null} [maxLength] - Text snippet character limit.
 * @property {"nw-alt" | "nw" | "n" | "ne" | "ne-alt" | "w" | "e" | "sw-alt" | "sw" | "s" | "se" | "se-alt" | null} [placement] - Choose where the journal preview first appears relative to the pin.
 * @property {boolean | null} [smartPlacement] - Try another side when the preview would extend beyond the screen.
 * @property {number | null} [fontSize] - Preview text size in pixels.
 * @property {number | null} [maxWidth] - Maximum preview width in pixels.
 * @property {boolean | null} [showTitle] - Show a heading above the preview content.
 * @property {boolean | null} [preferLabel] - Use the pin's map label as the preview title, including the GM label for GMs.
 * @property {boolean | null} [showDescription] - Display the preview body below its heading.
 * @property {"" | "blue" | "dark" | "green" | "light" | "orange" | "purple" | "red" | "yellow" | null} [theme] - Named preview color theme.
 * @property {boolean | null} [forceClose] - Close the preview on leaving the pin, preventing interaction with its links.
 */

/**
 * Persistent pin overlay and its source page or image.
 * @typedef {object} PinOverlay
 * @property {boolean | null} [enabled] - Show custom content when someone hovers over this pin, even if its journal preview is off.
 * @property {boolean | null} [gmOnly] - Restrict the overlay to the GM.
 * @property {JournalPage | string | null} [page] - Private world journal page or page UUID.
 * @property {string | null} [html] - HTML shown in a public overlay.
 * @property {string | null} [image] - Append this image below the overlay text.
 * @property {"n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw" | null} [position] - Choose the preferred side of the pin for the overlay.
 * @property {string | null} [background] - Set the background color behind the overlay content.
 * @property {number | null} [hideDelay] - Time in milliseconds before the overlay closes after the pointer leaves.
 * @property {number | null} [maxWidth] - Maximum overlay width in pixels.
 */

/**
 * Scene reached through the pin's navigation control.
 * @typedef {object} PinNavigation
 * @property {SceneRef | null} [destination] - World scene document, ID or UUID.
 */

/**
 * Partial pin update. Omitted fields keep their saved values. A null module override clears that flag.
 * @typedef {object} PinPatch
 * @property {number} [x] - Horizontal scene coordinate in pixels.
 * @property {number} [y] - Vertical scene coordinate in pixels.
 * @property {number} [elevation] - Elevation in scene units.
 * @property {string[]} [levels] - Scene level IDs.
 * @property {number} [sort] - Native note sort order.
 * @property {boolean} [locked] - Lock the note against dragging.
 * @property {string[]} [tags] - Tagger tags to assign as GM.
 * @property {JournalTarget | {target: JournalTarget, heading?: string} | null} [link] - Journal, page or target with a heading slug. Pass null to unlink.
 * @property {PinIcon} [icon] - Image or Font Awesome glyph for the map pin.
 * @property {PinLabel} [label] - Label content, anchor and offset in canvas pixels.
 * @property {PinOutline} [outline] - Stroke drawn around the note label.
 * @property {PinShadow} [shadow] - Drop shadow applied to the label.
 * @property {PinVisibility} [visibility] - Reveal state and audience rules for the pin.
 * @property {PinPreview} [preview] - Content, placement and styling for the journal preview.
 * @property {PinOverlay} [overlay] - Persistent pin overlay and its source page or image.
 * @property {{enabled?: boolean|null, openOnActivate?: boolean|null, previewButton?: boolean|null, linkedSection?: boolean|null}} [reference] - Reference card controls inherited from the scene.
 * @property {PinNavigation} [navigation] - Scene reached through the pin's navigation control.
 */

/** A new pin requires integer scene coordinates.
 * @typedef {PinPatch & Point} PinSpec
 */

/** Native data ready for embedded Note creation.
 * @typedef {Point & {texture: {src: string, tint?: string | null}} & Record<string, unknown>} PinCreationData
 */

/** Grouped field validation descriptors returned by notes.fields().
 * @typedef {Record<string, Record<string, OptionField & {gmOnly: boolean}>>} PinFields
 */

/** Validation descriptors returned by scenes.fields().
 * @typedef {Record<string, OptionField>} SceneFields
 */

/**
 * Icon scale and visible zoom range for the scene.
 * @typedef {object} SceneZoom
 * @property {boolean | null} [enable] - Apply scene-specific icon scaling.
 * @property {number | null} [minScale] - Minimum icon scale factor.
 * @property {number | null} [maxScale] - Maximum icon scale factor.
 * @property {number | null} [zoomFloor] - Canvas zoom at the start of the scaling range.
 * @property {number | null} [zoomCeil] - Canvas zoom at the end of the scaling range.
 * @property {number | null} [hudScale] - Scale factor for the navigation HUD.
 */

/**
 * Scene-level defaults. Omit a property to preserve it or pass null to clear its override.
 * @typedef {object} SceneDefaults
 * @property {string | null} [iconTint] - Icon tint.
 * @property {string | null} [labelFont] - Installed font family.
 * @property {string | null} [labelColor] - Six-digit text color.
 * @property {number | null} [labelFontSize] - Text size, 8 to 128 pixels.
 * @property {string | null} [labelAnchor] - Text anchor.
 * @property {string | null} [labelVisibility] - Hover, always, away or never.
 * @property {number | null} [labelStrokeAlpha] - Stroke opacity, 0 to 1.
 * @property {boolean | null} [labelShadowEnabled] - Enable a drop shadow.
 * @property {string | null} [labelShadowColor] - Shadow color.
 * @property {number | null} [labelShadowAlpha] - Shadow opacity.
 * @property {number | null} [labelShadowDistance] - Shadow distance.
 * @property {number | null} [labelShadowBlur] - Shadow blur.
 * @property {number | null} [labelShadowAngle] - Shadow direction in degrees.
 * @property {string | null} [tooltipColor] - Preview theme.
 * @property {boolean | null} [referenceCards] - Enable journal reference cards.
 * @property {boolean | null} [referenceOpen] - Open a card when activating the pin.
 * @property {boolean | null} [referenceButton] - Show the button on interactive previews.
 * @property {boolean | null} [referenceSection] - Open the linked heading as a section.
 * @property {string | null} [tooltipPlacement] - Preview location.
 * @property {boolean | null} [tooltipSmartPlacement] - Automatically adjust placement.
 * @property {boolean | null} [tooltipShowTitle] - Show preview title.
 * @property {boolean | null} [tooltipShowDescription] - Show preview description.
 * @property {number | null} [previewMaxLength] - Text snippet character limit.
 * @property {number | null} [overlayMaxWidth] - Overlay width in pixels.
 * @property {string | null} [overlayPosition] - Overlay anchor.
 * @property {string | null} [overlayBackground] - Overlay color.
 * @property {number | null} [overlayHideDelay] - Dismissal delay in milliseconds.
 * @property {number | null} [visibleDistance] - Maximum distance in scene units.
 * @property {number | null} [minZoomLevel] - Minimum zoom.
 * @property {number | null} [maxZoomLevel] - Maximum zoom, zero for no limit.
 * @property {boolean | null} [PlayerIconState] - Use a different player-facing icon.
 * @property {string | null} [PlayerIconPath] - Local image path.
 * @property {"inherit" | "native" | "none" | "custom" | null} [frameMode] - Frame for pins inheriting the scene style.
 * @property {string | null} [frameColor] - Six-digit hex frame color.
 * @property {"rounded" | "square" | "circle" | "hexFlat" | "hexPoint" | "diamond" | "ellipse" | null} [frameShape] - Custom frame and backing shape.
 * @property {number | null} [framePadding] - Gap around the image in pixels (0 to 100).
 * @property {"inherit" | "native" | "frame" | "custom" | null} [interactionMode] - Choose the clickable area independently.
 * @property {number | null} [interactionPadding] - Extra hit margin in custom mode (0 to 100 pixels).
 * @property {number | null} [frameWidth] - Frame width in pixels (1 to 10).
 * @property {number | null} [frameOpacity] - Frame opacity in percent (0 to 100).
 * @property {"inherit" | "native" | "none" | "custom" | null} [backgroundMode] - Background for pins inheriting the scene style.
 * @property {string | null} [backgroundColor] - Six-digit hex fill color.
 * @property {number | null} [backgroundOpacity] - Background opacity in percent (0 to 100).
 * @property {"inherit" | "essentials" | "appearance" | "standard" | "full" | null} [noteConfigProfile] - Configuration sheet profile used in this scene.
 * @property {string | null} [newPinIcon] - Default image path for new notes.
 * @property {number | null} [newPinSize] - Default icon size in pixels.
 * @property {boolean | null} [lockPinDrag] - Prevent off-layer dragging.
 * @property {boolean | null} [labelsAlwaysVisible] - Show inherited note labels without hovering.
 * @property {"inherit" | "show" | "hide" | null} [previewMode] - Default behavior for hover previews.
 * @property {number | null} [previewFontSize] - Default preview font size in pixels.
 * @property {number | null} [previewMaxWidth] - Default preview width limit in pixels.
 * @property {"native" | "none" | "custom" | null} [outlineMode] - Default label stroke mode.
 * @property {string | null} [labelStrokeColor] - Default six-digit hex label stroke color.
 * @property {number | null} [labelStrokeThickness] - Default label stroke width in pixels.
 * @property {"world" | "native" | "bounded" | null} [labelScaleMode] - How inherited labels respond to canvas zoom.
 * @property {number | null} [labelMinSize] - Minimum label size in screen pixels.
 * @property {number | null} [labelMaxSize] - Maximum label size in screen pixels.
 * @property {SceneZoom | null} [pinZoom] - Scene-specific zoom and icon scaling.
 */
