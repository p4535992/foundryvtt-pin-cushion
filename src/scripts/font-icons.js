/**
 * Index Foundry's bundled Font Awesome assets and bind the searchable pin icon picker.
 * @module
 */

import { playerIcon as playerIconPath, pinStyle } from "./appearance.js";
import CONSTANTS from "./constants.js";

// Only index the Font Awesome sheet shipped by Foundry, including its grouped aliases.
let catalog;
const imageListeners = new WeakMap();
function getCatalog() {
  if (catalog) return catalog;
  const icons = new Map();
  function read(sheet) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      return;
    }
    const url = sheet.href && new URL(sheet.href, document.baseURI);
    const bundled = url?.origin === location.origin && url.pathname.includes("/fonts/fontawesome/css/");
    let brands = false;
    for (const rule of rules) {
      if (rule.styleSheet) read(rule.styleSheet);
      if (!bundled) continue;
      if (rule.type === CSSRule.FONT_FACE_RULE) {
        brands = /Brands/i.test(rule.style.fontFamily);
        continue;
      }
      const value = rule.style?.getPropertyValue("--fa").trim();
      if (!value || !rule.selectorText) continue;
      const literal = /^["'](.+)["']$/u.exec(value)?.[1];
      if (!literal) continue;
      const escape = /^\\([\da-f]{1,6})\s*$/i.exec(literal);
      const glyph = escape ? String.fromCodePoint(parseInt(escape[1], 16)) : literal;
      if ([...glyph].length !== 1) continue;
      for (const selector of rule.selectorText.split(",")) {
        const name = /^\.fa-([a-z0-9-]+)$/.exec(selector.trim())?.[1];
        if (name) icons.set(`${brands ? "brands" : "classic"}:${name}`, { name, glyph, brands });
      }
    }
  }
  for (const sheet of document.styleSheets) read(sheet);
  if (!icons.size) return icons;
  catalog = new Map([...icons].sort(([left], [right]) => left.localeCompare(right)));
  return catalog;
}

/** Resolve a stored symbol against the installed Font Awesome catalog.
 * @param {string} value - Stored icon identifier in family:name form. */
export function findIcon(value) {
  const match = /^(solid|regular|brands):([a-z0-9-]+)$/.exec(value ?? "");
  if (!match) return null;
  const [, family, name] = match;
  const entry = getCatalog().get(`${family === "brands" ? "brands" : "classic"}:${name}`);
  return entry ? { ...entry, family, className: `fa-${family} fa-${name}` } : null;
}

/**
 * Search the same installed Font Awesome catalog as the configuration sheet.
 * @param {string} [query] - Case-insensitive icon name or fragment. An empty query lists the family.
 * @param {"solid" | "regular" | "brands"} [family] - Installed Font Awesome family to search.
 * @returns {{name:string, value:string}[]} Matching names and values ready for the icon picker or API.
 */
export function searchFontIcons(query = "", family = "solid") {
  if (!["solid", "regular", "brands"].includes(family)) throw new TypeError("Unknown Font Awesome family.");
  const term = query.trim().toLowerCase().replace(/^fa-/, "").replace(/\s+/g, "-");
  return Array.from(getCatalog().values())
    .filter((icon) => icon.brands === (family === "brands") && icon.name.includes(term))
    .map(({ name }) => ({ name, value: `${family}:${name}` }));
}

/**
 * Initialize the native picker without sending a draft edit to the note sheet.
 * @param {HTMLElement} picker - Native Foundry file picker element to initialize.
 * @param {string} src - Foundry media URL or file path.
 */
export function initializeIconFile(picker, src) {
  if (picker.value === src) return;
  // The v14 file-picker setter dispatches a change. Initializing a field is not an edit to the live preview.
  const stop = (event) => event.stopPropagation();
  picker.addEventListener("change", stop);
  try {
    picker.value = src;
  } finally {
    picker.removeEventListener("change", stop);
  }
}

/**
 * Search in the note sheet without submitting search/filter inputs as document fields.
 * @param {HTMLElement} panel - Rendered Pin Cushion note configuration panel.
 */
export function prepareFontIconPicker(panel) {
  const picker = panel.querySelector("[data-font-picker]");
  const form = panel.closest("form");
  const presets = form.elements.namedItem("icon.selected");
  const custom = form.elements.namedItem("icon.custom");
  const images = Array.from(presets?.options ?? [])
    .filter((option) => option.value)
    .map((option) => ({ name: option.label, src: option.value }));
  const get = (selector) => picker.querySelector(selector);
  const localize = (key) => game.i18n.localize(`${CONSTANTS.MODULE_ID}.FontIcon.${key}`);
  const value = get("[data-font-value]");
  const color = get('input[type="color"]');
  const browse = get("[data-font-browse]");
  const clear = get("[data-font-clear]");
  const browser = get("[data-font-browser]");
  const search = get('input[type="search"]');
  const family = get("select");
  const results = get("[data-font-results]");
  const more = get("[data-font-more]");
  const hint = get(".hint");
  hint.id = `${panel.closest("form").id}-font-icon-hint`;
  browse.id = `${hint.id}-button`;
  browse.closest(".form-group").querySelector("label").htmlFor = browse.id;
  browse.setAttribute("aria-describedby", hint.id);
  browser.id = `${hint.id}-browser`;
  browse.setAttribute("aria-controls", browser.id);
  let limit = 48;

  // Keep the native image field as the submit and preview source for both presets and files.
  if (presets && custom) {
    if (presets.value) initializeIconFile(custom, presets.value);
    presets.value = "";
    presets.closest(".form-group").hidden = true;
    custom.closest(".form-group").hidden = false;
    const previous = imageListeners.get(custom);
    if (previous) custom.removeEventListener("change", previous);
    const useImage = () => {
      value.value = "";
      showSelection();
    };
    custom.addEventListener("change", useImage);
    imageListeners.set(custom, useImage);
  }
  function showColors() {
    const browsingFonts = !browser.hidden && family.value !== "images";
    color.closest(".form-group").hidden = !value.value && !browsingFonts;
    const tint = form.elements.namedItem("texture.tint")?.closest(".form-group");
    if (tint) tint.hidden = !!value.value;
  }
  function showSelection() {
    const icon = findIcon(value.value);
    browse.querySelector("i").className = icon?.className ?? "fa-solid fa-icons";
    browse.querySelector("span").textContent = icon?.name ?? localize("Choose");
    clear.hidden = !value.value;
    picker.style.setProperty("--pc-icon-color", color.value);
    showColors();
  }
  function showResults() {
    const query = search.value.trim().toLowerCase().replace(/^fa-/, "").replace(/\s+/g, "-");
    const imageMode = family.value === "images";
    const matches = imageMode
      ? images.filter(
          (image) =>
            image.name.toLowerCase().replace(/\s+/g, "-").includes(query) || image.src.toLowerCase().includes(query),
        )
      : searchFontIcons(query, family.value);
    const tiles = document.createDocumentFragment();
    for (const entry of matches.slice(0, limit)) {
      const { name } = entry;
      const button = document.createElement("button");
      button.type = "button";
      if (imageMode) button.dataset.imageChoice = entry.src;
      else button.dataset.fontChoice = entry.value;
      button.setAttribute(
        "aria-pressed",
        String(imageMode ? !value.value && custom?.value === entry.src : button.dataset.fontChoice === value.value),
      );
      button.setAttribute("aria-label", name);
      button.title = name;
      const icon = document.createElement(imageMode ? "img" : "i");
      if (imageMode) {
        icon.src = entry.src;
        icon.alt = "";
      } else icon.className = `fa-${family.value} fa-${name}`;
      icon.setAttribute("aria-hidden", "true");
      button.append(icon);
      tiles.append(button);
    }
    const firstNew = results.childElementCount;
    results.replaceChildren(tiles);
    showColors();
    more.hidden = limit >= matches.length;
    get("[data-font-status]").textContent = matches.length
      ? game.i18n.format(`${CONSTANTS.MODULE_ID}.FontIcon.Count`, {
          shown: results.childElementCount,
          total: matches.length,
        })
      : localize("Empty");
    return results.children[firstNew];
  }
  function setOpen(open) {
    browser.hidden = !open;
    browse.setAttribute("aria-expanded", String(open));
    if (open) {
      family.value = findIcon(value.value)?.family ?? family.value;
      limit = 48;
      showResults();
      search.focus();
    } else {
      showColors();
      browse.focus();
    }
  }
  function choose(choice) {
    value.value = choice;
    showSelection();
    setOpen(false);
    value.dispatchEvent(new Event("change", { bubbles: true }));
  }
  browse.addEventListener("click", () => setOpen(browser.hidden));
  clear.addEventListener("click", () => choose(""));
  results.addEventListener("click", (event) => {
    const image = event.target.closest("[data-image-choice]");
    if (image && custom) {
      custom.value = image.dataset.imageChoice;
      custom.dispatchEvent(new Event("change", { bubbles: true }));
      setOpen(false);
      return;
    }
    const tile = event.target.closest("[data-font-choice]");
    if (tile) choose(tile.dataset.fontChoice);
  });
  more.addEventListener("click", () => {
    limit += 48;
    showResults()?.focus();
  });
  search.addEventListener("input", () => {
    limit = 48;
    showResults();
  });
  family.addEventListener("change", (event) => {
    event.stopPropagation();
    limit = 48;
    showResults();
  });
  browser.addEventListener("keydown", (event) => {
    if (event.key === "Escape" || (event.key === "Enter" && event.target === search)) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") setOpen(false);
      else results.firstElementChild?.focus();
    }
  });
  value.addEventListener("change", showSelection);
  color.addEventListener("input", showSelection);
  showSelection();
}

const rendered = new WeakMap();

/**
 * Use the installed webfont to draw a white mask. Foundry tints the native map sprite.
 * @param {object} icon - Resolved catalog entry with its Font Awesome family and glyph metadata.
 */
export async function createGlyphTexture(icon) {
  const probe = document.createElement("i");
  probe.className = icon.className;
  probe.hidden = true;
  document.body.append(probe);
  const style = getComputedStyle(probe, "::before");
  const font = `${style.fontWeight} 128px ${style.fontFamily}`;
  probe.remove();
  if (!(await document.fonts.load(font, icon.glyph)).length) return null;
  const surface = document.createElement("canvas");
  surface.width = surface.height = 256;
  const ctx = surface.getContext("2d");
  ctx.font = font;
  const m = ctx.measureText(icon.glyph);
  const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  if (!(width > 0 && height > 0)) return null;
  const scale = 240 / Math.max(width, height);
  ctx.translate(128, 128);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#fff";
  ctx.fillText(icon.glyph, m.actualBoundingBoxLeft - width / 2, m.actualBoundingBoxAscent - height / 2);
  return new PIXI.Texture(new PIXI.BaseTexture(surface));
}

/**
 * A control owns its generated texture; late font loads cannot replace a newer draft.
 * @param {object} note - Canvas Note placeable whose appearance or interaction is being evaluated.
 * @param {Record<string, unknown>} flags - Saved Pin Cushion flags from the note document.
 */
export function refreshFontIcon(note, flags) {
  const control = note.controlIcon;
  const playerImage = playerIconPath(note.document);
  const value = !flags.pinIsTransparent && !playerImage && flags.fontIcon;
  let state = rendered.get(control);
  if (!value && !state) return;
  if (!state) {
    state = { value: "", texture: null };
    rendered.set(control, state);
    control.once("destroyed", () => {
      rendered.delete(control);
      state.texture?.destroy(true);
    });
  }
  if ((value || "") !== state.value) {
    state.value = value || "";
    control.texture = flags.pinIsTransparent ? PIXI.Texture.EMPTY : note.document.texture.src;
    control.icon.tint = note.document.texture.tint ?? 0xffffff;
    state.texture?.destroy(true);
    state.texture = null;
    const icon = findIcon(value);
    if (icon) {
      createGlyphTexture(icon)
        .then((texture) => {
          if (!texture) return;
          if (!rendered.has(control) || state.value !== value) return texture.destroy(true);
          state.texture?.destroy(true);
          state.texture = control.texture = texture;
          note.renderFlags.set({ refreshState: true });
        })
        .catch((error) => console.warn("Pin Cushion | Could not render Font Awesome icon", value, error));
    }
  }
  if (state.texture) {
    const color = flags.fontIconColor || pinStyle(note.document, "iconTint");
    control.icon.tint = /^#[a-f\d]{6}$/i.test(color) ? Number.parseInt(color.slice(1), 16) : 0xffffff;
  }
}
