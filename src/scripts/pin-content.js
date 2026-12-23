/**
 * Optional public note content. Only a single GM draft can receive these fields.
 * @module
 */
import { MODULE_ID as id } from "./constants.js";
import { journalLinkChanges } from "./journals/pin-link.js";
import { pageArtwork } from "./journals/page-preview.js";
import { record } from "./pin-options.js";
import { localImage, missingImages } from "./scene-presets.js";
import { controlFor, setControl } from "./style-controls.js";

const ids = ["entryId", "pageId", "destinationSceneId"];
const images = ["overlayImage", "showImageExplicitSource"];
const prose = ["tooltipCustomDescription", "overlayHtml"];
const toggles = ["overlayEnabled", "showImage", "previewLinkedSection"];
const journalKeys = ["entryId", "pageId", "anchor", "previewLinkedSection", "previewArtwork"];
const fields = new Set([...ids, ...images, ...prose, ...toggles, "text", "anchor", "previewArtwork"]);
const formatting = /<\/?(?:p|br|hr|strong|em|b|i|u|s|sub|sup|blockquote|ul|ol|li|h[1-6]|pre|code|span)\s*\/?>/gi;
const inlineLink = /@(UUID|JournalEntry|Actor|Item|Scene|RollTable|Card|Cards|Playlist)\[([^\]\n]+)\]/g;

/** Only permit simple text formatting. Foundry later enriches this HTML for other users.
 * @param {object} content - Optional, independent fields in version 3.
 */
export function validateContent(content) {
  record(content, "pin content");
  if (!Object.keys(content).length) throw new TypeError("Empty content.");
  for (const [key, value] of Object.entries(content)) {
    if (!fields.has(key)) throw new TypeError("Unexpected content field.");
    if (toggles.includes(key)) {
      if (typeof value !== "boolean") throw new TypeError("Invalid content toggle.");
      continue;
    }
    if (typeof value !== "string" || !value.trim() || value.length > (prose.includes(key) ? 24576 : 2048))
      throw new TypeError("Invalid pin content.");
    if (ids.includes(key) && !/^[a-zA-Z0-9_-]{1,64}$/.test(value)) throw new TypeError("Invalid document ID.");
    if (images.includes(key) && !localImage(value)) throw new TypeError("Invalid image.");
    const plain = prose.includes(key) ? value.replace(formatting, "") : value;
    if (!plain.trim() || plain.includes("<") || /@(?:Embed|Macro|User)\[|@UUID\[(?:User|Macro)\.|\[\[/i.test(plain))
      throw new TypeError("Unsupported markup.");
    if (prose.includes(key) && [...value.matchAll(inlineLink)].length > 64)
      throw new RangeError("Too many references.");
  }
  if (
    (content.pageId && !content.entryId) ||
    ((content.anchor || content.previewArtwork) && !content.pageId) ||
    ("previewLinkedSection" in content && !content.anchor) ||
    ("showImage" in content &&
      !(content.showImage ? content.entryId || content.showImageExplicitSource : content.tooltipCustomDescription)) ||
    ("overlayEnabled" in content && !(content.overlayHtml || content.overlayImage))
  )
    throw new TypeError("Incomplete journal link.");
  if (
    content.previewArtwork &&
    !content.previewArtwork.startsWith("JournalEntry." + content.entryId + ".JournalEntryPage." + content.pageId + "#")
  )
    throw new TypeError("Invalid artwork reference.");
  return { ...content };
}

/** @param {HTMLFormElement} form - Open note editor.
 * @param {object} flags - Fallback values for compact profiles.
 * @param {string} key - Pin Cushion flag.
 */
function field(form, flags, key) {
  const input = controlFor(form, key);
  if (!input) return flags[key];
  if (input.type === "checkbox") return input.checked;
  if (input.dataset.dtype === "Boolean") return input.value === "true";
  return input.value;
}

/** Capture only explicit public content, never journal bodies, private overlays or fallback labels.
 * @param {HTMLFormElement} form - Open note editor.
 * @param {object} doc - Original note.
 * @param {object} flags - Fallback values for compact profiles.
 */
export function captureContent(form, doc, flags) {
  const read = (key) => field(form, flags, key);
  const values = {};
  const add = (key, value) => {
    if (!value?.trim()) return;
    if (prose.includes(key) && !value.replace(formatting, "").trim()) return;
    values[key] = value;
  };
  add("text", form.elements.namedItem("text")?.value);
  add("entryId", form.elements.entryId.value);
  if (values.entryId) add("pageId", form.elements.pageId.value);
  if (values.pageId) {
    const unchanged = values.entryId === doc.entryId && values.pageId === doc.pageId;
    add("anchor", form.elements.namedItem("flags.anchor.slug")?.value ?? (unchanged ? doc.flags.anchor?.slug : ""));
    if (values.anchor) values.previewLinkedSection = Boolean(read("previewLinkedSection"));
  }
  add("destinationSceneId", read("destinationSceneId"));
  add("tooltipCustomDescription", read("tooltipCustomDescription"));
  if (read("showImage")) {
    if (values.pageId) add("previewArtwork", read("previewArtwork"));
    if (!values.previewArtwork) add("showImageExplicitSource", read("showImageExplicitSource"));
    if (values.previewArtwork || values.showImageExplicitSource || values.entryId) values.showImage = true;
  } else if (values.tooltipCustomDescription) values.showImage = false;
  if (read("overlayEnabled") && !read("overlayGMOnly")) {
    add("overlayHtml", read("overlayHtml"));
    add("overlayImage", read("overlayImage"));
    if (values.overlayHtml || values.overlayImage) values.overlayEnabled = true;
  }
  return Object.keys(values).length ? validateContent(values) : undefined;
}

/** @param {string} text - Public prose containing Foundry document links.
 * @param {object} relative - Resolved journal page or entry.
 */
async function unresolved(text, relative) {
  const missing = [];
  for (const [, type, ref] of text.matchAll(inlineLink)) {
    const uuid = type === "UUID" ? ref : type + "." + ref;
    const [path, anchor] = uuid.split("#");
    try {
      if (path.startsWith(".") && !relative) throw new Error("Missing relative document.");
      const doc = await foundry.utils.fromUuid(path, { relative });
      if (!doc?.visible) throw new Error("Missing document.");
      if (anchor && doc.documentName === "JournalEntryPage")
        journalLinkChanges(null, { entryId: doc.parent.id, pageId: doc.id, anchor });
    } catch {
      missing.push(uuid);
    }
  }
  return missing;
}

/** Re-evaluate the saved references every time, leaving the original preset intact for later repairs.
 * @param {object} content - Public fields in a named preset or file.
 * @param {boolean} privateOverlay - Preserve the destination's GM-only overlay.
 * @param {boolean} multiple - Suppress content in Mass Edit.
 */
export async function reviewContent(content, privateOverlay = false, multiple = false) {
  const values = validateContent(content);
  const missing = new Set();
  const rows = [];
  const label = (key) => game.i18n.localize(id + "." + key);
  const skip = (...keys) => {
    for (const key of keys) delete values[key];
  };
  if (content.text) rows.push([label("NoteConfig.Label"), content.text]);
  let relative;
  if (content.entryId) {
    const link =
      "JournalEntry." +
      content.entryId +
      (content.pageId ? ".JournalEntryPage." + content.pageId : "") +
      (content.anchor ? "#" + content.anchor : "");
    try {
      const { heading } = journalLinkChanges(null, content);
      const entry = game.journal.get(content.entryId);
      const page = entry.pages.get(content.pageId);
      relative = page ?? entry;
      if (content.previewArtwork && !pageArtwork(page).some((item) => item.key === content.previewArtwork)) {
        missing.add(content.previewArtwork);
        skip(...journalKeys, "showImage");
        relative = undefined;
      } else {
        rows.push([
          game.i18n.localize("DOCUMENT.JournalEntry"),
          [entry.name, page?.name, heading?.text].filter(Boolean).join(" / "),
        ]);
      }
    } catch {
      missing.add(link);
      skip(...journalKeys);
      if (!content.showImageExplicitSource && content.showImage) skip("showImage");
    }
  }
  if (content.destinationSceneId) {
    const scene = game.scenes.get(content.destinationSceneId);
    if (!scene || scene.pack || !(game.user.isGM || scene.testUserPermission(game.user, "OBSERVER"))) {
      missing.add("Scene." + content.destinationSceneId);
      skip("destinationSceneId");
    } else rows.push([label("Navigation.Destination"), scene.name]);
  }
  for (const key of prose) {
    if (!content[key]) continue;
    const broken = await unresolved(content[key], relative);
    if (broken.length) {
      broken.forEach((value) => missing.add(value));
      skip(key);
      if (key === "tooltipCustomDescription" && content.showImage === false) skip("showImage");
    }
    rows.push([
      label(key === "overlayHtml" ? "Advanced.OverlayText" : "NoteConfig.Description"),
      content[key].replace(formatting, " ").replace(/\s+/g, " ").trim(),
    ]);
  }
  for (const key of await missingImages(content, images)) {
    missing.add(content[key]);
    skip(key);
    if (key === "showImageExplicitSource") skip("showImage");
  }
  for (const key of images)
    if (content[key]) rows.push([label(key === "overlayImage" ? "Advanced.OverlayImage" : "ShowImage"), content[key]]);
  if (privateOverlay) skip("overlayEnabled", "overlayImage", "overlayHtml");
  if (!values.overlayHtml && !values.overlayImage) skip("overlayEnabled");
  return {
    values: multiple ? {} : values,
    rows,
    missing: [...missing],
    protectedOverlay: privateOverlay && Boolean(content.overlayHtml || content.overlayImage),
  };
}

/** Add a draft field for settings omitted by a compact sheet.
 * @param {HTMLFormElement} form - Open note editor.
 * @param {string} name - Native form name.
 * @param {string|boolean} value - Validated value to stage.
 */
function stage(form, name, value) {
  let input = form.elements.namedItem(name);
  if (!input) {
    input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    if (typeof value === "boolean") input.dataset.dtype = "Boolean";
    form.append(input);
    if (name === "flags.anchor.slug" || name.endsWith(".previewArtwork")) {
      form.addEventListener("change", (event) => {
        if (["entryId", "pageId"].includes(event.target.name)) input.value = "";
      });
    }
  }
  // An active Foundry ProseMirror reads from its editor state, ignoring assignments to value.
  if (input.matches("prose-mirror")) {
    const editor = new input.constructor({ value });
    for (const attr of ["name", "id", "aria-describedby"])
      if (input.hasAttribute(attr)) editor.setAttribute(attr, input.getAttribute(attr));
    input.replaceWith(editor);
    editor.dispatchEvent(new Event("change", { bubbles: true }));
  } else setControl(input, value);
}

/** Apply a previously reviewed subset, using native change events for the page and heading selectors.
 * @param {HTMLFormElement} form - Single note draft.
 * @param {object} content - Available and explicitly confirmed values.
 */
export async function applyContent(form, content) {
  if (content.entryId) {
    const entry = game.journal.get(content.entryId);
    const page = entry.pages.get(content.pageId);
    for (const [input, doc] of [
      [form.elements.entryId, entry],
      [form.elements.pageId, page],
    ]) {
      if (doc && !Array.from(input.options).some((option) => option.value === doc.id))
        input.add(new Option(doc.name, doc.id));
      if (input.value !== (doc?.id ?? "")) setControl(input, doc?.id ?? "");
    }
    // NoteConfig rebuilds the heading list after its bubbling entry and page changes.
    await Promise.resolve();
    stage(form, "flags.anchor.slug", content.anchor ?? "");
  }
  if (content.text) stage(form, "text", content.text);
  if (content.showImageExplicitSource) stage(form, "flags." + id + ".previewArtwork", "");
  for (const [key, value] of Object.entries(content)) {
    if (!["text", "entryId", "pageId", "anchor"].includes(key)) stage(form, "flags." + id + "." + key, value);
  }
}
