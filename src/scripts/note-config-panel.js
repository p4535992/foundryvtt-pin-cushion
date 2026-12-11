import CONSTANTS from "./constants.js";
import { AdvancedPins } from "./advanced-pins.js";

const openSections = new WeakMap();

/** Add accessible help to a Pin Cushion field inserted into the native part of the sheet. */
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

/** Connect the module's controls to the native NoteConfig form and its draft. */
export function prepareNotePanel(app, panel) {
  const sections = panel.querySelectorAll("details[data-section]");
  const state = openSections.get(app) ?? new Map();
  openSections.set(app, state);
  for (const section of sections) {
    const key = section.dataset.section;
    if (state.has(key)) section.open = state.get(key);
    section.addEventListener("toggle", () => {
      if (panel.isConnected) state.set(key, section.open);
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
    for (const group of dependents) {
      const field = fieldFor(group.dataset.showWhen);
      const value = field?.type === "checkbox" ? field.checked : (field?.value ?? false);
      group.hidden = !(group.dataset.values ?? "true").split(" ").includes(String(value));
    }
    previewOptions.hidden = fieldFor("doNotShowJournalPreview").checked && !fieldFor("overlayEnabled")?.checked;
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
