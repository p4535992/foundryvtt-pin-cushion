/**
 * Draft-only Token layer view shared by the world, scene, pin and preset editors.
 * @module
 */
import { MODULE_ID as id } from "./constants.js";
import { nativeStyle, nativeOverride, nativeValue, pinStyle } from "./appearance.js";
import { iconStyle } from "./icon-style.js";
import { pendingPinStyles } from "./style-controls.js";
import { AdvancedPins } from "./advanced-pins.js";
import { notePreviewMode } from "./note-defaults.js";
import { drawPreview } from "./preview-renderer.js";

const tr = (key) => game.i18n.localize(id + ".Live." + key);
const setting = (key) => game.settings.get(id, key);

const owners = new WeakMap();
const profiles = ["off", "small", "large"];
const worldKeys = [
  "enableAdvancedPins",
  "playerIconAutoOverride",
  "enableLabelEffects",
  "enableTextPins",
  "revealedNotes",
  "enableTooltipByDefault",
  "noteGM",
  "enableAutoScaleNamePlatesNote",
  "revealedNotesTintColorRevealed",
  "revealedNotesTintColorNotRevealed",
  "revealedNotesTintColorLink",
  "revealedNotesTintColorNotLink",
];

/** Read the open editor without submitting it or modifying a Foundry document. */
function readDraft(doc, root, override) {
  const note = doc?.documentName === "Note";
  const scene = note ? doc.parent : doc;
  const form = note ? (root?.closest("form") ?? root) : root;
  const flags = { ...doc?.flags?.[id], ...pendingPinStyles.get(form) };
  const inputs = {};
  for (const el of form?.querySelectorAll("[name]") ?? []) {
    const key = el.getAttribute("name");
    if (!key || el.closest(".pc-live")) continue;
    const prefix = (doc ? "flags." : "") + id + ".";
    if (key.startsWith(prefix)) {
      const name = key.slice(prefix.length);
      if (el.dataset.pcInherited === "true") delete flags[name];
      else if (el.value != null)
        flags[name] =
          el.type === "checkbox" ? el.checked : el.type === "number" && el.value !== "" ? Number(el.value) : el.value;
    } else if (note && el.value != null) inputs[key] = el.value;
  }
  const world = Object.fromEntries(worldKeys.map((k) => [k, (!doc ? flags[k] : undefined) ?? setting(k)]));
  if (flags.visibleUsers instanceof Set) flags.visibleUsers = Array.from(flags.visibleUsers);
  if (!doc) flags.PlayerIconPath = flags.playerIconPathDefault ?? flags.PlayerIconPath;
  if (note) {
    for (const [key, path] of Object.entries(nativeStyle)) {
      const el = form?.elements.namedItem(path);
      if (el?.dataset.pcInherited === "true") delete flags[key];
      else if (inputs[path] != null)
        flags[key] =
          key === "labelAnchor"
            ? Object.keys(CONST.TEXT_ANCHOR_POINTS)
                .find((name) => CONST.TEXT_ANCHOR_POINTS[name] === Number(inputs[path]))
                ?.toLowerCase()
            : inputs[path];
      else if (nativeOverride(doc, key)) flags[key] = nativeValue(doc, key);
    }
    flags.iconSize = Number(inputs.iconSize) || doc.iconSize;
    flags.image = inputs["icon.custom"] || inputs["icon.selected"] || doc.texture.src;
  }
  if (override) {
    if (override.image) delete flags.fontIcon;
    for (const [key, value] of Object.entries(override)) {
      if (value == null && note && (key.endsWith("Mode") || key === "labelVisibility")) flags[key] = "inherit";
      else if (value == null) delete flags[key];
      else flags[key] = value;
    }
  }
  if (!note)
    flags.image =
      flags.newPinIcon || flags.defaultNoteImageOnCreate || setting("defaultNoteImageOnCreate") || "icons/svg/book.svg";
  const parent = note ? scene : undefined;
  const visible = AdvancedPins.labelMode(flags, parent);
  if (visible !== "inherit") flags.labelVisibility = visible;
  const zoom = { ...scene?.flags?.[id]?.pinZoom, ...flags.pinZoom };
  for (const [k, v] of Object.entries(flags)) if (k.startsWith("pinZoom.")) zoom[k.slice(8)] = v;
  const docScene = {
    flags: { [id]: { ...parent?.flags?.[id], pinZoom: zoom } },
    dimensions: { size: scene?.grid?.size || 100 },
  };
  const draft = { flags: { [id]: flags }, parent: docScene };
  flags.nativeOverrides = {};
  for (const [key, path] of Object.entries(nativeStyle)) {
    if (flags[key] == null) continue;
    flags.nativeOverrides[key] = true;
    foundry.utils.setProperty(
      draft,
      path,
      key === "labelAnchor" ? CONST.TEXT_ANCHOR_POINTS[String(flags[key]).toUpperCase()] : flags[key],
    );
  }
  const target = note ? game.journal.get(inputs.entryId ?? doc.entryId) : null;
  const page = target?.pages.get(inputs.pageId ?? doc?.pageId);
  const text = note ? (inputs.text ?? doc.text) : tr("sample");
  if (note) {
    const unchanged = target?.id === doc.entryId && page?.id === doc.pageId;
    draft.flags.anchor = { slug: inputs["flags.anchor.slug"] ?? (unchanged ? doc.flags.anchor?.slug : "") };
    Object.assign(draft, {
      entry: target,
      entryId: target?.id,
      page,
      pageId: page?.id,
      text,
      author: doc.author,
      getFlag: (scope, key) => draft.flags[scope]?.[key],
    });
  }
  const mode = notePreviewMode(flags);
  const preview = mode === "inherit" ? (parent?.flags?.[id]?.previewMode ?? "inherit") : mode;
  return {
    draft,
    note,
    authorId: note ? doc._source.author : undefined,
    world,
    frame: iconStyle(parent, flags),
    target: page ?? target,
    text,
    gridless: scene?.grid?.type === CONST.GRID_TYPES.GRIDLESS,
    flags,
    zoom,
    preview: preview === "show" || (preview !== "hide" && world.enableTooltipByDefault),
  };
}

const title = `<i class="fa-solid fa-eye"></i> <span data-label="title"></span><small></small>`;
const toolbar = `
<div class="pc-live-bar">
<select data-view></select>
<button type="button" data-tool-pc="before"><i class="fa-solid fa-clock-rotate-left"></i></button>
<button type="button" data-tool-pc="hover"><i class="fa-solid fa-hand-pointer"></i></button>
<button type="button" data-tool-pc="area"><i class="fa-solid fa-vector-square"></i></button>
<button type="button" data-tool-pc="large"><i class="fa-solid fa-expand"></i></button>
</div>
<div class="pc-live-stage">
<canvas width="0" height="0"></canvas><div class="pc-live-card" hidden></div><span role="status"></span>
</div>
<div class="pc-live-tools">
<label><i class="fa-solid fa-magnifying-glass"></i> <input type="range" min="10" max="300" step="5" value="100"><span>100%</span></label>
<label hidden><i class="fa-solid fa-ruler"></i><input type="text" inputmode="decimal" value="0"></label>
</div><div class="pc-live-help" hidden></div>`;

/** Register the one world switch independently of preset availability. */
export function registerLivePreview() {
  const sync = (enabled) => {
    for (const widget of document.querySelectorAll(".pc-live")) {
      widget.hidden = !enabled;
      if (enabled) widget.dispatchEvent(new Event("pc-redraw"));
    }
  };
  game.settings.register(id, "livePinPreview", {
    name: id + ".Live.title",
    hint: id + ".Live.hint",
    type: Boolean,
    scope: "world",
    config: true,
    default: true,
    onChange: sync,
  });
  Hooks.on("deleteSetting", (s) => {
    if (s.key === id + ".livePinPreview") sync(true);
  });
  Hooks.on("renderSceneConfig", (app, html) => {
    const tab = html.querySelector(".pc-scene-tab");
    if (tab && !tab.querySelector(".pc-live")) mountPreview(tab, app.document);
  });
  Hooks.on("renderSettingsConfig", (app, html) => {
    const tab = html.querySelector('section.tab[data-tab="' + id + '"]');
    if (tab) mountPreview(tab);
  });
}

/** Dock the preview on a note. Other editors share the compact widget. Unnamed controls stay out of form data. */
export function mountPreview(root, doc, proposal) {
  if (!root || !globalThis.PIXI || !globalThis.canvas?.ready) return;
  const preference = [id, game.world.id, game.user.id, "preview.size"].join(".");
  const review = !!proposal;
  const docked = !review && doc?.documentName === "Note";
  const form = review ? root : (root.closest("form") ?? root);
  const previous = owners.get(form);
  previous?.abort();
  root.querySelector(".pc-live")?.remove();
  if (form.dataset.pcNoteProfile === "essentials") return;
  const controller = new AbortController();
  owners.set(form, controller);
  const el = document.createElement(docked ? "aside" : "details");
  el.className = docked ? "pc-live pc-note-preview" : "pc-live";
  el.hidden = !setting("livePinPreview");
  const heading = document.createElement(docked ? "div" : "summary");
  heading.className = "pc-live-title";
  heading.innerHTML = title;
  el.innerHTML = toolbar;
  el.prepend(heading);
  if (docked) {
    el.setAttribute("aria-label", tr("title"));
    el.querySelector('[data-tool-pc="large"]').remove();
    el.querySelector(".pc-live-card").remove();
    el.insertAdjacentHTML(
      "beforeend",
      `<section class="pc-live-tooltip">
      <div class="pc-live-title"><i class="fa-solid fa-comment-dots" aria-hidden="true"></i> <span></span></div>
      <div class="pc-live-content"></div>
    </section>`,
    );
    el.querySelector(".pc-live-tooltip span").textContent = tr("tooltip");
  }
  const one = (selector) => el.querySelector(selector);
  one("[data-label]").textContent = tr("title");
  const caption = one("small");
  const stage = one(".pc-live-stage"),
    canvasEl = one("canvas"),
    status = one('[role="status"]'),
    card = one(".pc-live-card"),
    tooltip = one(".pc-live-content");
  const select = one("select"),
    zoom = one('[type="range"]'),
    distance = one('[inputmode="decimal"]');
  select.ariaLabel = tr("viewer");
  canvasEl.setAttribute("aria-label", tr("title"));
  zoom.ariaLabel = tr("zoom");
  distance.ariaLabel = distance.title = tr("distance");
  distance.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
    }
  });
  if (game.user.isGM) {
    select.add(new Option(tr("gm"), ""));
    select.add(new Option(tr("player"), "*"));
    for (const u of game.users) if (!u.isGM) select.add(new Option(u.name, u.id));
  } else {
    select.add(new Option(game.user.name, game.user.id));
    select.disabled = true;
  }
  const saved = docked || review ? null : localStorage.getItem(preference);
  const initial = profiles.includes(saved) ? saved : "small";
  const state = { large: docked || initial === "large", before: false, area: false, hover: false };
  const controls = [...el.querySelectorAll("[data-tool-pc]")];
  if (!review)
    form.addEventListener(
      "pc-review",
      (event) => {
        const { panel, style } = event.detail;
        mountPreview(panel, doc, { form: root, style });
      },
      { signal: controller.signal },
    );
  const base = readDraft(doc, review ? proposal.form : root);
  const example = !doc || doc.documentName === "Scene";
  if (!review && !example)
    form.addEventListener(
      "submit",
      () => {
        clearTimeout(timer);
      },
      { signal: controller.signal },
    );
  let over = false,
    pressed = false,
    timer,
    revision = 0,
    hit;
  const visible = () => (docked || el.open) && !el.hidden && el.isConnected && !controller.signal.aborted;
  const render = async () => {
    if (!visible() || !stage.clientWidth) return;
    const serial = ++revision;
    const source = state.before ? base : readDraft(doc, review ? proposal.form : root, proposal?.style);
    const { world } = source;
    const player = !!select.value;
    const user = game.user.isGM ? game.users.get(select.value) : game.user;
    const view = {
      player,
      hover: over || state.hover,
      selected: pressed,
      area: state.area,
      zoom: Number(zoom.value) / 100,
      distance: Math.max(0, Number(distance.value.replace(",", ".")) || 0),
      user,
    };
    caption.textContent = state.before ? tr("before") : review ? tr("proposal") : example ? tr("sample") : tr("tokens");
    const help = one(".pc-live-help");
    help.hidden = !state.large;
    help.textContent = tr("simulation");
    distance.parentElement.hidden = !(
      player &&
      !source.gridless &&
      world.enableAdvancedPins &&
      Number(pinStyle(source.draft, "visibleDistance")) > 0
    );
    zoom.nextElementSibling.textContent = zoom.value + "%";
    const active = () => serial === revision && visible();
    try {
      const result = await drawPreview(source, view, { canvasEl, stage, status, card, tooltip, active });
      if (active()) {
        hit = result;
        el.dataset.ready = "true";
      }
    } catch (error) {
      if (active()) {
        canvasEl.hidden = true;
        status.textContent = tr("error");
        console.warn("Pin Cushion | Live preview", error);
      }
    }
  };
  const update = () => {
    revision++;
    clearTimeout(timer);
    timer = setTimeout(render, el.dataset.ready ? 45 : 0);
  };
  if (docked) {
    // Permission and content changes can arrive while a different application owns the focus.
    for (const event of [
      "updateJournalEntry",
      "updateJournalEntryPage",
      "deleteJournalEntry",
      "deleteJournalEntryPage",
      "updateUser",
      "deleteUser",
    ]) {
      const hook = Hooks.on(event, () => {
        tooltip.replaceChildren();
        update();
      });
      controller.signal.addEventListener("abort", () => Hooks.off(event, hook));
    }
  }
  const refresh = () => {
    el.classList.toggle("pc-large", state.large);
    for (const b of controls) {
      const key = b.dataset.toolPc;
      b.setAttribute("aria-pressed", String(state[key]));
      b.title = b.ariaLabel = tr(key === "large" && state.large ? "small" : key);
      if (key === "large") b.firstChild.className = "fa-solid fa-" + (state.large ? "compress" : "expand");
    }
    update();
  };
  for (const b of controls) {
    b.addEventListener("click", (event) => {
      event.stopPropagation();
      const key = b.dataset.toolPc;
      state[key] = !state[key];
      if (key === "large" && !review) localStorage.setItem(preference, state.large ? "large" : "small");
      refresh();
    });
  }
  el.addEventListener("pc-redraw", update);
  for (const event of ["input", "change"]) {
    el.addEventListener(event, (e) => {
      e.stopPropagation();
      update();
    });
    if (!review)
      form.addEventListener(
        event,
        (e) => {
          if (!el.contains(e.target)) {
            state.before = false;
            refresh();
          }
        },
        { signal: controller.signal },
      );
  }
  const inside = (e) => {
    const rect = canvasEl.getBoundingClientRect();
    return !canvasEl.hidden && hit?.(e.clientX - rect.left, e.clientY - rect.top);
  };
  stage.addEventListener("pointermove", (e) => {
    const next = !!inside(e);
    if (over !== next) {
      over = next;
      stage.style.cursor = over ? "pointer" : "";
      update();
    }
  });
  stage.addEventListener("pointerleave", () => {
    if (over) {
      over = false;
      update();
    }
  });
  stage.addEventListener("click", (e) => {
    e.stopPropagation();
    pressed = !!inside(e) && !pressed;
    update();
  });
  if (!docked) {
    el.open = review || initial !== "off";
    el.addEventListener("toggle", () => {
      if (!review) localStorage.setItem(preference, el.open ? (state.large ? "large" : "small") : "off");
      update();
    });
  }
  const resize = new ResizeObserver(() => {
    if (!el.isConnected) controller.abort();
    else if (stage.clientWidth !== canvasEl.width || stage.clientHeight !== canvasEl.height) update();
  });
  resize.observe(stage);
  controller.signal.addEventListener("abort", () => {
    resize.disconnect();
    clearTimeout(timer);
    el.remove();
  });
  if (docked) root.after(el);
  else root.prepend(el);
  refresh();
}
