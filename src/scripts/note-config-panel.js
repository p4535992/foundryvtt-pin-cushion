/**
 * Render the selected configuration profile and bind note appearance controls.
 * @module
 */

import CONSTANTS from "./constants.js";
import { AdvancedPins } from "./advanced-pins.js";
import { pageArtwork } from "./journals/page-preview.js";

/**
 * Resolve the world journal page currently selected in the form.
 * @param {HTMLElement} panel - Rendered Pin Cushion note configuration panel.
 */
function linkedArtworkPage(panel) {
  const form = panel.closest("form");
  return game.journal.get(form.elements.entryId.value)?.pages.get(form.elements.pageId.value);
}

/**
 * Refresh the artwork choices when the linked journal page changes.
 * @param {Event} event - Interaction event that triggered the operation.
 */
function changeArtworkPage(event) {
  if (!["pageId", "entryId"].includes(event.target.name)) return;
  const form = event.currentTarget;
  queueMicrotask(() => {
    const field = form.querySelector("[data-page-artwork]");
    if (!field?.value) return;
    if (!field.value.startsWith(`${linkedArtworkPage(form)?.uuid}#`)) {
      field.value = "";
      refreshArtworkThumbnail(form);
    }
  });
}

/**
 * Update the illustration thumbnail to match the current page and artwork selection.
 * @param {HTMLElement} panel - Rendered Pin Cushion note configuration panel.
 */
export function refreshArtworkThumbnail(panel) {
  const field = panel.querySelector("[data-page-artwork]");
  if (!field) return;
  const thumbnail = panel.querySelector("[data-artwork-thumbnail]");
  const choice = field.value && pageArtwork(linkedArtworkPage(panel)).find((image) => image.key === field.value);
  thumbnail.hidden = !choice;
  if (choice) {
    thumbnail.src = choice.src;
    thumbnail.alt = choice.label;
  } else thumbnail.removeAttribute("src");
}

/**
 * Offer accessible page illustrations and apply the selected preview image.
 * @param {HTMLElement} panel - Rendered Pin Cushion note configuration panel.
 */
export async function choosePageArtwork(panel) {
  const form = panel.closest("form");
  const page = linkedArtworkPage(panel);
  const images = pageArtwork(page);
  const field = panel.querySelector("[data-page-artwork]");
  const t = (key) => game.i18n.localize(`pin-cushion.JournalPins.${key}`);
  const escape = foundry.utils.escapeHTML;
  const choices = images.map(
    ({ key, src, label }) => `<label><input type="radio" name="illustration"
    value="${escape(key)}" ${key === field.value ? "checked" : ""}><img src="${escape(src)}" alt="" loading="lazy"><span>${escape(label)}</span></label>`,
  );
  const current = images.some((image) => image.key === field.value);
  const result = await foundry.applications.api.DialogV2.prompt({
    window: { title: t("ChooseImage") },
    rejectClose: false,
    content: `<div class="pin-cushion-artwork-grid">
      <label><input type="radio" name="illustration" value="" ${current ? "" : "checked"}><span>${t("DefaultImage")}</span></label>
      ${choices.join("")}</div>${images.length ? "" : `<p>${t("NoImages")}</p>`}`,
    ok: { label: game.i18n.localize("Save"), callback: (_event, button) => button.form.elements.illustration.value },
  });
  if (typeof result !== "string" || !panel.isConnected || linkedArtworkPage(panel)?.uuid !== page?.uuid) return;
  if (result) {
    const file = form.elements.namedItem(`flags.${CONSTANTS.MODULE_ID}.showImageExplicitSource`);
    file.value = "";
    file.dispatchEvent(new Event("change", { bubbles: true }));
  }
  field.value = result;
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

const openSections = new WeakMap();
export const noteProfiles = {
  essentials: "pin-cushion.NoteProfiles.Essentials",
  appearance: "pin-cushion.NoteProfiles.Appearance",
  standard: "pin-cushion.NoteProfiles.Standard",
  full: "pin-cushion.NoteProfiles.Full",
};

/**
 * Resolve the note sheet profile from scene and world settings.
 * @param {object} scene - Foundry Scene document whose saved Pin Cushion settings apply.
 */
export function noteProfile(scene) {
  const override = scene?.getFlag(CONSTANTS.MODULE_ID, "noteConfigProfile");
  if (Object.hasOwn(noteProfiles, override)) return override;
  const world = game.settings.get(CONSTANTS.MODULE_ID, "noteConfigProfile");
  return Object.hasOwn(noteProfiles, world) ? world : "full";
}

/**
 * Render the selected configuration profile and bind controls to the native note form.
 * @param {string} profile - Effective note sheet profile selected for this scene.
 * @param {Record<string, unknown>} data - Template context with note values, defaults and permissions.
 * @returns {Promise<string>} Rendered HTML for the selected note sheet profile.
 */
export async function renderNotePanel(profile, data) {
  const base = `modules/${CONSTANTS.MODULE_ID}/templates`;
  const templates = foundry.applications.handlebars;
  const partials = { pcNoteIconPicker: `${base}/note-icon-picker.hbs` };
  if (["appearance", "standard"].includes(profile)) partials.pcNoteAppearance = `${base}/note-appearance.hbs`;
  if (profile !== "essentials" && data.canManage) partials.pcNotePresets = base + "/note-presets.hbs";
  if (profile !== "essentials") partials.pcNoteToggle = `${base}/note-toggle.hbs`;
  await templates.loadTemplates(partials);
  return templates.renderTemplate(`${base}/note-config-${profile}.hbs`, data);
}

/**
 * Apply the profile's visibility rules to Foundry's native form controls.
 * @param {HTMLElement} body - Container holding Foundry's native note configuration fields.
 * @param {string} profile - Effective note sheet profile selected for this scene.
 */
export function filterNativeNoteFields(body, profile) {
  body.closest("form").dataset.pcNoteProfile = profile;
  const hide = (selector, group, hidden) => {
    const row = body.querySelector(selector)?.closest(group);
    row?.classList.toggle("pin-cushion-filtered", hidden);
  };
  hide('input[id$="-author"]', ".form-group", profile !== "full");
  hide('[name="pageId"]', ".form-group", profile !== "full");
  hide('[name="x"]', "fieldset", profile !== "full");
  for (const name of ["iconSize", "textColor", "fontFamily", "fontSize", "textAnchor"])
    hide(`[name="${name}"]`, ".form-group", profile === "essentials");
}

/**
 * Reuse the native widgets so Foundry retains its draft, validation and change listeners.
 * @param {HTMLElement} body - Container holding Foundry's native note configuration fields.
 * @param {HTMLElement} panel - Rendered Pin Cushion note configuration panel.
 * @param {HTMLElement | null} previous - Previously rendered panel containing any native fieldsets to restore.
 */
export function placeNativeNoteSections(body, panel, previous) {
  for (const [section, field] of [
    ["icon", "iconSize"],
    ["label", "text"],
  ]) {
    const fieldset = body.querySelector(`[name="${field}"]`)?.closest("fieldset");
    if (!fieldset) continue;
    const slot = panel.querySelector(`[data-native-section="${section}"]`);
    if (slot) {
      fieldset.classList.add("pin-cushion-native-fields");
      slot.replaceWith(fieldset);
    } else if (previous?.contains(fieldset)) {
      fieldset.classList.remove("pin-cushion-native-fields");
      previous.before(fieldset);
    }
  }
}

/**
 * Add accessible help to a Pin Cushion field inserted into the native part of the sheet.
 * @param {object} app - Foundry application whose document or rendered interface is being updated.
 * @param {HTMLElement} group - Form group containing the control and label.
 * @param {HTMLInputElement} control - Native form control to associate with the help text.
 * @param {string} key - NoteHelp localization key used to describe this control.
 */
export function addNoteFieldHint(app, group, control, key) {
  const hint = document.createElement("p");
  hint.className = "hint";
  hint.textContent = game.i18n.localize(`${CONSTANTS.MODULE_ID}.NoteHelp.${key}`);
  control.id ||= `${app.id}-${control.name}`;
  hint.id = `${control.id}-hint`;
  group.querySelector("label").htmlFor = control.id;
  control.setAttribute("aria-describedby", hint.id);
  group.append(hint);
}

/**
 * Connect the module's controls to the native NoteConfig form and its draft.
 * @param {object} app - Foundry application whose document or rendered interface is being updated.
 * @param {HTMLElement} panel - Rendered Pin Cushion note configuration panel.
 */
export function prepareNotePanel(app, panel) {
  panel.closest("form").addEventListener("change", changeArtworkPage);
  const sections = panel.querySelectorAll("details[data-section], details[data-pc-pin-presets]");
  const state = openSections.get(app) ?? new Map();
  openSections.set(app, state);
  for (const section of sections) {
    const key = section.dataset.section ?? "presets";
    if (state.has(key)) section.open = state.get(key);
    section.addEventListener("toggle", () => {
      if (panel.isConnected && !section.classList.contains("pc-single-section")) state.set(key, section.open);
    });
  }

  // Each sheet needs distinct label targets, including when two notes are open.
  for (const group of panel.querySelectorAll(".form-group")) {
    const label = group.querySelector(":scope > label");
    const control = group.querySelector(":scope > .form-fields > [name], :scope > prose-mirror[name]");
    if (!label || !control || control.type === "hidden") continue;
    control.id ||= `${app.id}-${control.name}`;
    label.htmlFor = control.id;
    const hint = group.querySelector(":scope > .hint");
    if (hint) {
      hint.id = `${control.id}-hint`;
      control.setAttribute("aria-describedby", hint.id);
    }
  }

  const fields = panel.closest("form").elements;
  const fieldFor = (key) => fields.namedItem(`flags.${CONSTANTS.MODULE_ID}.${key}`);
  const dependents = panel.querySelectorAll("[data-show-when]");
  const previewOptions = panel.querySelector("[data-preview-options]");
  const pageSelect = fieldFor("overlayPage");
  let privatePagesLoaded = false;
  const refresh = () => {
    if (pageSelect) {
      pageSelect.disabled = !(fieldFor("overlayEnabled").checked && fieldFor("overlayGMOnly").checked);
      if (!pageSelect.disabled && !privatePagesLoaded) {
        const selected = app.document.getFlag(CONSTANTS.MODULE_ID, "overlayPage");
        const options = game.journal.contents.flatMap((journal) =>
          journal.pages.contents
            .filter((page) => AdvancedPins.privatePageAvailable(page))
            .map((page) => new Option(`${journal.name} / ${page.name}`, page.uuid, false, page.uuid === selected)),
        );
        options.sort((a, b) => a.text.localeCompare(b.text, game.i18n.lang));
        pageSelect.append(...options);
        privatePagesLoaded = true;
      }
    }
    const minZoom = fieldFor("minZoomLevel");
    const maxZoom = fieldFor("maxZoomLevel");
    if (maxZoom) {
      const reversed = maxZoom.valueAsNumber > 0 && maxZoom.valueAsNumber < minZoom.valueAsNumber;
      maxZoom.setCustomValidity(reversed ? game.i18n.localize("pin-cushion.PinZoom.RangeError") : "");
    }
    const preview = fieldFor("previewMode");
    const previewMode = preview?.value === "inherit" ? preview.dataset.scenePreview : preview?.value;
    const minSize = fieldFor("labelMinSize");
    const maxSize = fieldFor("labelMaxSize");
    if (maxSize && minSize)
      maxSize.setCustomValidity(
        fieldFor("labelScaleMode")?.value === "bounded" && maxSize.valueAsNumber < minSize.valueAsNumber
          ? game.i18n.localize("pin-cushion.PinZoom.RangeError")
          : "",
      );
    for (const group of dependents) {
      const field = fieldFor(group.dataset.showWhen);
      const value =
        group.dataset.showWhen === "previewMode"
          ? previewMode
          : field?.type === "checkbox"
            ? field.checked
            : (field?.value ?? false);
      group.hidden = !(group.dataset.values ?? "true").split(" ").includes(String(value));
    }
    if (previewOptions) previewOptions.hidden = previewMode === "hide" && !fieldFor("overlayEnabled")?.checked;
  };
  refresh();
  panel.addEventListener("change", refresh);
  panel.addEventListener(
    "invalid",
    (event) => {
      const section = event.target.closest("details");
      if (section) section.open = true;
    },
    true,
  );
}

const editors = new WeakMap();

// Preserve the original field names and form listeners when changing pages.
const pages = [
  ["icon", "NoteConfig.Icon", ["icon"]],
  ["label", "NoteConfig.Label", ["label"]],
  ["visibility", "NoteConfig.Visibility", ["visibility", "visibility-preview", "tagger"]],
  ["interactions", "NoteProfiles.Interactions", ["preview", "reference", "navigation"]],
  ["presets", "NoteProfiles.Presets", ["presets"]],
];

function tabBar(body, type, choices, activate) {
  const bar = document.createElement("div");
  bar.className = "pc-note-tabs pc-note-" + type;
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", type === "main" ? game.i18n.localize("pin-cushion.NoteProfiles.Note") : "Pin Cushion");
  for (const [key, label] of choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.pcTab = key;
    button.setAttribute("role", "tab");
    button.id = body.id + "-pc-" + key;
    button.setAttribute("aria-controls", type === "main" ? body.id : body.querySelector(".pin-cushion-options").id);
    button.textContent = label;
    if (type === "main") {
      const icon = document.createElement("i");
      icon.className = "fa-solid fa-" + (key === "note" ? "file-lines" : "map-pin");
      icon.setAttribute("aria-hidden", "true");
      button.prepend(icon);
    }
    button.addEventListener("click", () => activate(key));
    bar.append(button);
  }
  bar.addEventListener("keydown", (event) => {
    const buttons = [...bar.querySelectorAll("button:not([hidden])")];
    const index = buttons.indexOf(event.target);
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (typeof next !== "number" || index < 0) return;
    event.preventDefault();
    event.stopPropagation();
    const button = buttons[(next + buttons.length) % buttons.length];
    button.click();
    button.focus();
  });
  body.before(bar);
  return bar;
}

function markTab(bar, key, page) {
  for (const button of bar.children) {
    const active = button.dataset.pcTab === key;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
    if (active) page.setAttribute("aria-labelledby", button.id);
  }
}

/** Show the note defaults and Pin Cushion controls as two pages of one native form.
 * @param {object} app - Foundry note editor.
 * @param {HTMLElement} body - Original scrollable body.
 * @param {HTMLElement} panel - Pin Cushion fieldset.
 * @param {string} layout - Profile filtered by edit permissions.
 */
export function layoutNoteEditor(app, body, panel, layout) {
  const previous = editors.get(app);
  previous?.controller.abort();
  const form = body.closest("form");
  const content = body.parentElement;
  const preview = content.querySelector(":scope > .pc-note-preview");
  const tabbed = layout === "standard" || layout === "full";
  const editor = tabbed || !!preview;
  form.classList.toggle("pc-note-editor", editor);
  delete body.dataset.pcPage;
  if (!editor) {
    editors.delete(app);
    if (!app.minimized) app.setPosition({ height: "auto", ...(previous ? { width: app.options.position.width } : {}) });
    return;
  }
  const controller = new AbortController();
  const state = {
    controller,
    main: previous?.main ?? "note",
    group: previous?.group ?? "icon",
    scroll: previous?.scroll ?? new Map(),
  };
  editors.set(app, state);
  const position = () => {
    if (app.minimized || !form.isConnected) return;
    const rect = form.getBoundingClientRect();
    const width = Math.min(preview && !preview.hidden ? 916 : 568, window.innerWidth - 20);
    const height = Math.min(800, window.innerHeight - 64);
    const center = (start, size, target, limit) =>
      Math.max(0, Math.min(limit - target, Math.round(start + (size - target) / 2)));
    app.setPosition({
      width,
      height,
      left: center(rect.left, rect.width, width, window.innerWidth),
      top: center(rect.top, rect.height, height, window.innerHeight),
    });
  };
  if (preview) {
    const resize = new MutationObserver(position);
    resize.observe(preview, { attributes: true, attributeFilter: ["hidden"] });
    controller.signal.addEventListener("abort", () => resize.disconnect());
  }
  if (tabbed) {
    body.id ||= app.id + "-pc-body";
    panel.id = app.id + "-pc-controls";
    body.setAttribute("role", "tabpanel");
    panel.setAttribute("role", "tabpanel");
    const translate = (key) => game.i18n.localize("pin-cushion." + key);
    const groups = new Map();
    for (const [key, label, sections] of pages) {
      const fields = sections
        .map((section) =>
          panel.querySelector(
            section === "presets" ? ":scope > .pc-note-presets" : ':scope > [data-section="' + section + '"]',
          ),
        )
        .filter(Boolean);
      if (!fields.length) continue;
      groups.set(key, { label: translate(label), fields });
      for (const field of fields) {
        field.dataset.pcGroup = key;
        if (fields.length === 1) {
          field.open = true;
          field.classList.add("pc-single-section");
        } else if (field.dataset.section === "preview" && !openSections.get(app)?.has("preview")) field.open = true;
      }
    }
    const main = tabBar(
      body,
      "main",
      [
        ["note", translate("NoteProfiles.Note")],
        ["pin", "Pin Cushion"],
      ],
      (key) => show(key, state.group),
    );
    const sub = tabBar(
      body,
      "groups",
      Array.from(groups, ([key, { label }]) => [key, label]),
      (key) => show("pin", key),
    );
    const presets = panel.querySelector(".pc-note-presets");
    const presetTab = sub.querySelector('[data-pc-tab="presets"]');
    const page = () => (state.main === "note" ? "note" : state.group);
    const show = (tab, group) => {
      if (body.dataset.pcPage) state.scroll.set(page(), body.scrollTop);
      if (presetTab) presetTab.hidden = presets.hidden;
      if (!groups.has(group) || (group === "presets" && presets?.hidden)) group = "icon";
      state.main = tab;
      state.group = group;
      body.dataset.pcPage = tab;
      sub.hidden = tab === "note";
      markTab(main, tab, body);
      markTab(sub, group, panel);
      for (const [key, { fields }] of groups)
        for (const field of fields) field.classList.toggle("pc-tab-hidden", key !== group);
      body.scrollTop = state.scroll.get(page()) ?? 0;
    };
    if (presets) {
      const observer = new MutationObserver(() => show(state.main, state.group));
      observer.observe(presets, { attributes: true, attributeFilter: ["hidden"] });
      controller.signal.addEventListener("abort", () => observer.disconnect());
    }
    body.addEventListener(
      "invalid",
      (event) => {
        // Only the first invalid field needs focus, even if several tabs contain errors.
        const first = Array.from(form.elements).find((el) => el.willValidate && el.validity?.valid === false);
        if (first && first !== event.target) return;
        const group = event.target.closest("[data-pc-group]")?.dataset.pcGroup;
        show(group ? "pin" : "note", group ?? state.group);
      },
      { capture: true, signal: controller.signal },
    );
    controller.signal.addEventListener("abort", () => {
      main.remove();
      sub.remove();
      body.removeAttribute("role");
      body.removeAttribute("aria-labelledby");
    });
    show(state.main, state.group);
  }
  position();
}
