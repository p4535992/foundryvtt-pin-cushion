import CONSTANTS from "./constants.js";

// Only index the Font Awesome sheet shipped by Foundry, including its grouped aliases.
let catalog;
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

function findIcon(value) {
  const match = /^(solid|regular|brands):([a-z0-9-]+)$/.exec(value ?? "");
  if (!match) return null;
  const [, family, name] = match;
  const entry = getCatalog().get(`${family === "brands" ? "brands" : "classic"}:${name}`);
  return entry ? { ...entry, family, className: `fa-${family} fa-${name}` } : null;
}

/** Search in the note sheet without submitting search/filter inputs as document fields. */
export function prepareFontIconPicker(panel) {
  const picker = panel.querySelector("[data-font-picker]");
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

  function showSelection() {
    const icon = findIcon(value.value);
    browse.querySelector("i").className = icon?.className ?? "fa-solid fa-icons";
    browse.querySelector("span").textContent = icon?.name ?? localize("Choose");
    clear.hidden = !value.value;
    picker.style.setProperty("--pc-icon-color", color.value);
  }
  function showResults() {
    const query = search.value.trim().toLowerCase().replace(/^fa-/, "").replace(/\s+/g, "-");
    const matches = Array.from(getCatalog().values()).filter(
      (icon) => icon.brands === (family.value === "brands") && icon.name.includes(query),
    );
    const tiles = document.createDocumentFragment();
    for (const { name } of matches.slice(0, limit)) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.fontChoice = `${family.value}:${name}`;
      button.setAttribute("aria-pressed", String(button.dataset.fontChoice === value.value));
      button.setAttribute("aria-label", name);
      button.title = name;
      const icon = document.createElement("i");
      icon.className = `fa-${family.value} fa-${name}`;
      icon.setAttribute("aria-hidden", "true");
      button.append(icon);
      tiles.append(button);
    }
    const firstNew = results.childElementCount;
    results.replaceChildren(tiles);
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
    } else browse.focus();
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
  color.addEventListener("input", showSelection);
  showSelection();
}

const rendered = new WeakMap();

/** Use the installed webfont to draw a white mask. Foundry tints the native map sprite. */
async function createGlyphTexture(icon) {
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

/** A control owns its generated texture; late font loads cannot replace a newer draft. */
export function refreshFontIcon(note, flags) {
  const control = note.controlIcon;
  const playerImage =
    !game.user.isGM &&
    flags.PlayerIconState &&
    flags.PlayerIconPath &&
    game.settings.get(CONSTANTS.MODULE_ID, "playerIconAutoOverride");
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
  if (state.texture)
    control.icon.tint = /^#[a-f\d]{6}$/i.test(flags.fontIconColor)
      ? Number.parseInt(flags.fontIconColor.slice(1), 16)
      : 0xffffff;
}
