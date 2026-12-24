/**
 * Apply selected style groups from the Foundry v14 Note Palette.
 * @module
 */
import { MODULE_ID as id } from "./constants.js";
import { noteProfile } from "./note-config-panel.js";
import { noteGroups } from "./pin-options.js";
import { nativeStyle } from "./appearance.js";
import { noteChanges } from "./pin-api.js";
import { copiedPinStyle, pinStylePatch } from "./pin-presets.js";
import { presetsEnabled, unavailableImages } from "./scene-presets.js";
import { tr } from "./style-controls.js";

const preferences = new WeakMap();
const busy = new WeakSet();
const groupLabels = {
  icon: "batchIcons",
  label: "batchLabels",
  effects: "effects",
  preview: "batchPreviews",
  reference: "reference",
  artwork: "batchImages",
  visibility: "batchLimits",
};
const format = (key, count) => game.i18n.format(id + ".Styles." + key, { count });

/** @param {object} app - Native note palette.
 * @param {object} scene - Scene viewed when the action began.
 * @param {object[]} notes - Exact set shown to the GM.
 */
function canApply(app, scene, notes) {
  if (
    !presetsEnabled() ||
    !game.user.isGM ||
    !app.rendered ||
    !app.isSelect ||
    !app.isEditable ||
    canvas.scene !== scene ||
    !canvas.notes.active ||
    noteProfile(scene) === "essentials" ||
    !notes.length
  )
    return false;
  const live = new Set(app.controlled);
  return (
    live.size === notes.length &&
    notes.every(
      (note) =>
        live.has(note) && scene.notes.get(note.id) === note && !note.locked && note.canUserModify(game.user, "update"),
    )
  );
}

/** @param {object} app - Native note palette.
 * @param {HTMLElement} panel - Current palette panel.
 * @param {string} action - Apply a preset, paste or restore scene inheritance.
 * @param {Function} mountPreview - Preview the chosen fields on the first note.
 */
async function run(app, panel, action, mountPreview) {
  const scene = canvas.scene;
  const notes = app.controlled;
  const ready = () => panel.isConnected && canApply(app, scene, notes);
  if (!ready()) return ui.notifications.warn(tr("batchSelection"));
  const dirty = () => app.form.querySelector('button[type="submit"]:not([hidden])');
  if (dirty()) return ui.notifications.warn(tr("batchDirty"));
  const groups = new Set(Array.from(panel.querySelectorAll("[data-pc-group]:checked"), (el) => el.dataset.pcGroup));
  const selected = panel.querySelector("select").value;
  const entry =
    action === "reset"
      ? null
      : action === "paste"
        ? copiedPinStyle()
        : game.settings.get(id, "pinPresets").find((item) => item.id === selected);
  if (!entry && action !== "reset") return ui.notifications.warn(tr(action === "paste" ? "empty" : "batchChoose"));
  const skipped = entry && groups.has("artwork") ? await unavailableImages(entry) : [];
  const warnings = [];
  if (skipped.length) warnings.push(tr("missingImage") + " " + skipped.map((key) => entry.style[key]).join(", "));
  if (groups.has("label") && entry?.style.labelFont && !Object.hasOwn(CONFIG.fontDefinitions, entry.style.labelFont)) {
    skipped.push("labelFont");
    warnings.push(tr("missingFont"));
  }
  const patch = pinStylePatch(entry, groups, skipped);
  if (!Object.keys(patch).length) return ui.notifications.warn(warnings.join(" ") || tr("batchNone"));
  const title = action === "reset" ? tr("resetPin") : action === "paste" ? tr("paste") : entry.name;
  const body = document.createElement("section");
  body.className = "pc-preset-review";
  for (const text of [
    format("batchConfirm", notes.length),
    Array.from(groups, (key) => tr(groupLabels[key])).join(", "),
    ...(action === "reset" ? [tr("batchReset")] : []),
    ...warnings,
  ]) {
    const p = document.createElement("p");
    p.textContent = text;
    if (warnings.includes(text)) p.className = "notification warning";
    body.append(p);
  }
  const confirmed = await foundry.applications.api.DialogV2.confirm({
    window: { title: tr("pinPresets") },
    content: "<strong>" + foundry.utils.escapeHTML(title) + "</strong>" + body.outerHTML,
    render: (_event, dialog) => {
      const style = {};
      for (const [group, values] of Object.entries(patch)) {
        for (const [key, value] of Object.entries(values)) {
          const field = noteGroups[group][key].key;
          const name =
            Object.keys(nativeStyle).find((k) => nativeStyle[k] === field) ??
            (field === "texture.src" ? "image" : field);
          style[name] = value;
        }
      }
      mountPreview?.(dialog.element.querySelector(".pc-preset-review"), notes[0], { style });
    },
    rejectClose: false,
    defaultYes: false,
  });
  if (!confirmed) return;
  if (!ready() || dirty()) return ui.notifications.warn(tr("batchSelection"));
  const updates = notes.map((note) => ({ _id: note.id, ...noteChanges(patch, note) }));
  const saved = await scene.updateEmbeddedDocuments("Note", updates);
  ui.notifications.info(format("batchDone", saved.length));
  if (app.rendered && canvas.scene === scene) await app.render();
}

/** Add a panel only in selection mode. No named inputs enter Foundry's native form.
 * @param {object} app - Foundry NotePalette.
 * @param {HTMLElement} root - Rendered application.
 * @param {Function} [mountPreview] - Attach a preview to the confirmation.
 */
export async function renderPinPalette(app, root, mountPreview) {
  root.querySelector(".pc-pin-palette")?.remove();
  if (!game.user.isGM || !app.isSelect || !canvas.notes?.active || noteProfile(canvas.scene) === "essentials") return;
  const count = app.controlled.length;
  const slot = root.querySelector(".standard-form.scrollable");
  if (!slot || !count) return;
  const state = preferences.get(app) ?? { groups: new Set(["icon", "label", "effects", "preview"]), selected: "" };
  preferences.set(app, state);
  const html = await foundry.applications.handlebars.renderTemplate("modules/" + id + "/templates/pin-palette.hbs", {
    count,
    open: state.open ?? count > 1,
    groups: Object.entries(groupLabels).map(([key, label]) => ({
      key,
      label: tr(label),
      enabled: state.groups.has(key),
    })),
  });
  if (!slot.isConnected || slot.querySelector(".pc-pin-palette")) return;
  slot.insertAdjacentHTML("afterbegin", html);
  const panel = slot.querySelector(".pc-pin-palette");
  panel.hidden = !presetsEnabled();
  const select = panel.querySelector("select");
  const apply = panel.querySelector('[data-pc-batch="apply"]');
  const reload = () => {
    select.replaceChildren(new Option(tr("batchChoose"), ""));
    for (const entry of game.settings.get(id, "pinPresets")) select.add(new Option(entry.name, entry.id));
    select.value = state.selected;
    if (!select.value) select.value = "";
    apply.disabled = !select.value;
  };
  reload();
  select.addEventListener("pc-library-changed", reload);
  panel.querySelector('[data-pc-batch="paste"]').disabled = !copiedPinStyle();
  panel.addEventListener("toggle", () => {
    if (panel.isConnected) state.open = panel.open;
  });
  panel.addEventListener("input", (event) => event.stopPropagation());
  panel.addEventListener("change", (event) => {
    event.stopPropagation();
    state.selected = select.value;
    apply.disabled = !select.value;
    state.groups = new Set(Array.from(panel.querySelectorAll("[data-pc-group]:checked"), (el) => el.dataset.pcGroup));
  });
  panel.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-pc-batch]");
    if (!button || busy.has(app)) return;
    busy.add(app);
    try {
      await run(app, panel, button.dataset.pcBatch, mountPreview);
    } catch (error) {
      console.warn("Pin Cushion | Note palette", error);
      ui.notifications.error(tr("batchError"));
    } finally {
      busy.delete(app);
    }
  });
  app.setPosition({ height: "auto" });
}
