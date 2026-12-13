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

function sceneFor(ref) {
  const scene = typeof ref === "string" ? (game.scenes.get(ref) ?? foundry.utils.fromUuidSync(ref)) : ref;
  if (!scene || game.scenes.get(scene.id) !== scene) throw new Error("A world Scene is required.");
  return scene;
}

function noteFor(ref, action) {
  const note = typeof ref === "string" ? foundry.utils.fromUuidSync(ref) : (ref?.document ?? ref);
  if (!note || game.scenes.get(note.parent?.id)?.notes.get(note.id) !== note)
    throw new Error("A saved world Note is required.");
  if (action && (!note.isOwner || !note.canUserModify(game.user, action)))
    throw new Error(`Cannot ${action} this note.`);
  return note;
}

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

function assertKeys(input, keys, label) {
  for (const key of Object.keys(record(input, label))) {
    if (!keys.has(key)) throw new TypeError(`Unknown ${label} field: ${key}`);
  }
}

function validateRange(min, max, label) {
  if (min != null && max != null && min > max) throw new RangeError(`Invalid ${label} range.`);
}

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
        if (value === null && key !== "texture.tint") throw new TypeError(`Invalid value for ${group}.${name}.`);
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

function noteChanges(input, note) {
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
  const opts = spec.options;
  Object.assign(data, optionChanges(opts, pinOptions, prefix, game.user.isGM ? null : playerOptions));
  // Choosing a file in the icon picker switches the active pin from its glyph to that image.
  if (spec.texture?.src && !Object.hasOwn(opts, "fontIcon") && note?.getFlag(MODULE_ID, "fontIcon"))
    data[`${prefix}.fontIcon`] = new foundry.data.operators.ForcedDeletion();
  if (opts.fontIcon && !/^(?:solid|regular|brands):[a-z0-9-]+$/.test(opts.fontIcon))
    throw new TypeError("Use a Font Awesome value returned by icons.search().");
  const old = note?.flags[MODULE_ID] ?? {};
  const legacy = {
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

function readOptions(flags, schema, permitted) {
  const result = {};
  for (const key of Object.keys(schema)) {
    if (Object.hasOwn(flags, key) && (!permitted || permitted.has(key)))
      result[key] = schema[key].fields
        ? readOptions(flags[key] ?? {}, schema[key].fields)
        : foundry.utils.deepClone(flags[key]);
  }
  return result;
}

export const notes = {
  /** Grouped authoring fields, their bounds and who can edit each one. */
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
  build: (spec, scene = canvas.scene) => createData(scene, spec),
  async create(spec, sceneRef = canvas.scene) {
    const [note] = await notes.createMany([spec], sceneRef);
    if (!note) throw new Error("Note creation was cancelled.");
    return note;
  },
  async createMany(specs, sceneRef = canvas.scene) {
    if (!Array.isArray(specs)) throw new TypeError("Expected an array of pin specifications.");
    const scene = sceneFor(sceneRef);
    const drafts = specs.map((spec) => createData(scene, spec));
    if (!drafts.length) return [];
    return scene.createEmbeddedDocuments("Note", drafts, { renderSheet: false });
  },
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
  async update(ref, spec) {
    const note = noteFor(ref, "update");
    const changes = noteChanges(spec, note);
    if ("text" in changes) PinCushion.pinPlayerDefaultsGetSubmitData(changes, note);
    return note.update(changes);
  },
  remove: (ref) => noteFor(ref, "delete").delete(),
  reveal(ref, visible) {
    const note = noteFor(ref, "update");
    if (!game.user.isGM || !game.settings.get(MODULE_ID, "revealedNotes"))
      throw new Error("Revealing a pin requires a GM and the reveal-state world setting.");
    if (typeof visible !== "boolean") throw new TypeError("Expected a boolean reveal state.");
    return note.update(setNoteRevealed({}, visible));
  },
  configure: (ref) => noteFor(ref, "update").sheet.render({ force: true }),
  openJournal(ref) {
    const pin = onMap(ref);
    if (!pin.can(game.user, "view")) throw new Error("Cannot open this pin's journal.");
    return pin._onClickLeft2();
  },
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
  link: (ref, target, heading) => notes.update(ref, { link: heading ? { target, heading } : target }),
  showOnMap: (ref) => JournalTools.showOnMap(noteFor(ref)),
  destinations: (ref) => SceneNavigation.availableDestinations(onMap(ref)),
  openNavigation: (ref) => SceneNavigation.open(onMap(ref)),
  navigate: (ref, sceneId, action = "view") => SceneNavigation.navigate(onMap(ref), sceneId, action),
};

export const scenes = {
  fields: () => foundry.utils.deepClone(sceneOptions),
  getDefaults(ref = canvas.scene) {
    const scene = sceneFor(ref);
    if (!scene.canUserModify(game.user, "update")) throw new Error("Cannot configure this scene.");
    return readOptions(scene.flags[MODULE_ID] ?? {}, sceneOptions);
  },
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
    if (options.pinZoom) {
      const zoom = (key) => merged(current.pinZoom ?? {}, options.pinZoom, key, undefined);
      validateRange(zoom("minScale") ?? 1, zoom("maxScale") ?? 1, "pin scale");
      validateRange(zoom("zoomFloor") ?? 0.1, zoom("zoomCeil"), "zoom");
    }
    return scene.update(changes);
  },
  createJournal: (ref) => SceneNavigation.createSceneNotes(sceneFor(ref).id),
  addNavigationPin: (ref, point) => SceneNavigation.addPin(sceneFor(ref).id, point),
};
