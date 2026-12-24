/**
 * Read journal sections and illustrations for permission-aware pin previews.
 * @module
 */

/** @import { JournalPage } from "../pin-api.js" */

/** Let Simple Quest render its own hidden objectives, rewards, inventories and player-specific data.
 * @param {object} page - Journal page.
 */
export function isQuestPage(page) {
  return Boolean(page?.type?.startsWith("simple-quest."));
}

/** The raw quest body includes objectives with their own disclosure rules.
 * Let the module present those to players, including players who can edit the journal.
 * @param {object} page - A readable journal page.
 * @param {object} [user] - Viewer of the card or map preview.
 */
export function previewBody(page, user = game.user) {
  if (isQuestPage(page) && !user.isGM) return "";
  return page?.text?.content ?? "";
}

/**
 * Work on a detached copy so reading a preview never edits the journal.
 * @param {object} page - Foundry JournalEntryPage document supplying the content.
 * @param {object} user - Viewer of the preview.
 */
function pageContent(page, user) {
  const template = document.createElement("template");
  template.innerHTML = previewBody(page, user);
  return template.content;
}

/**
 * Match Foundry's anchor numbering, including an optional page title and repeated headings.
 * @param {object} page - Foundry JournalEntryPage document supplying the content.
 * @param {object} [user] - Viewer of the preview.
 */
export function pageOutline(page, user = game.user) {
  if (!page?.testUserPermission(user, "OBSERVER")) return;
  const root = pageContent(page, user);
  const title = page.title.show ? document.createElement(`h${page.title.level}`) : null;
  if (title) {
    title.textContent = page.name;
    root.prepend(title);
  }
  const toc = CONFIG.JournalEntryPage.documentClass.buildTOC([...root.children]);
  const headings = Object.values(toc)
    .filter((node) => node.element !== title)
    .sort((a, b) => a.order - b.order);
  title?.remove();
  return { root, headings };
}

/**
 * Extract preview HTML for the selected heading within a readable page.
 * @param {object} page - Foundry JournalEntryPage document supplying the content.
 * @param {string} slug - Foundry heading slug, including any disambiguating suffix.
 * @param {object} [user] - Viewer of the preview.
 * @returns {string} Section HTML or an empty string when the target is missing or inaccessible.
 */
export function sectionPreview(page, slug, user = game.user) {
  const outline = pageOutline(page, user);
  const start = outline?.headings.find((node) => node.slug === slug);
  if (!start || (!page.testUserPermission(user, "OWNER") && start.element.closest(".secret:not(.revealed)"))) return "";
  const end = outline.headings.find((node) => node.order > start.order && node.level <= start.level);
  const range = document.createRange();
  // Trim the copy in place to retain enclosing formatting and secret containers.
  if (end) {
    range.selectNodeContents(outline.root);
    range.setStartBefore(end.element);
    range.deleteContents();
  }
  range.selectNodeContents(outline.root);
  range.setEndBefore(start.element);
  range.deleteContents();
  if (!page.testUserPermission(user, "OWNER"))
    outline.root.querySelectorAll(".secret:not(.revealed)").forEach((secret) => secret.remove());
  const output = document.createElement("template");
  output.content.append(outline.root);
  return output.innerHTML;
}

// Keep file paths from private pages off scene notes. The lookup is repeated with the viewer's permissions.
/**
 * Generate a stable illustration key from its page and media source.
 * @param {object} page - Foundry JournalEntryPage document supplying the content.
 * @param {string} src - Foundry media URL or file path.
 */
function artworkKey(page, src) {
  let hash = 14695981039346656037n;
  for (let i = 0; i < src.length; i++) hash = BigInt.asUintN(64, (hash ^ BigInt(src.charCodeAt(i))) * 1099511628211n);
  return `${page.uuid}#${hash.toString(36)}`;
}

/**
 * List accessible images with stable keys for selecting preview artwork.
 * @param {JournalPage} page - Foundry JournalEntryPage document supplying the content.
 * @param {object} [user] - Viewer of the preview.
 * @returns {{key: string, src: string, label: string}[]} Accessible illustrations in display order, with stable keys for note configuration.
 */
export function pageArtwork(page, user = game.user) {
  if (!page?.testUserPermission(user, page.type === "image" ? "LIMITED" : "OBSERVER")) return [];
  const images = new Map();
  const add = (src, label) => {
    if (!src || images.has(src) || !URL.canParse(src, document.baseURI)) return;
    if (
      !["http:", "https:"].includes(new URL(src, document.baseURI).protocol) &&
      !/^data:image\/(png|jpeg|gif|webp|avif);base64,/i.test(src)
    )
      return;
    const fallback = src.startsWith("data:") ? page.name : src.split("/").pop() || page.name;
    images.set(src, { key: artworkKey(page, src), src, label: label?.trim() || fallback });
  };
  if (page.type === "image") add(page.src, page.name);
  else if (page.type === "text") {
    const root = pageContent(page, user);
    if (!page.testUserPermission(user, "OWNER"))
      root.querySelectorAll(".secret:not(.revealed)").forEach((secret) => secret.remove());
    for (const image of root.querySelectorAll("img[src]")) {
      add(image.getAttribute("src"), image.alt || image.closest("figure")?.querySelector("figcaption")?.textContent);
    }
  }
  return [...images.values()];
}
