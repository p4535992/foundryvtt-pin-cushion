/**
 * Journal and map entry points for reference cards.
 * @module
 */
import { MODULE_ID as id } from "../constants.js";
import { pinStyle } from "../appearance.js";
import { cardsEnabled, cardLabel as t, canReadPage, noteReference, readablePage } from "./reference-data.js";
import { openReference, registerCardWorkspace, report, showDropTarget } from "./reference-cards.js";

function pageButton(page) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pc-open-reference icon fa-solid fa-bookmark";
  button.setAttribute("aria-label", t("open"));
  button.title = t("open");
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    void openReference({ uuid: page.uuid }).catch(report);
  });
  return button;
}

function renderJournal(app) {
  for (const node of app.element.querySelectorAll(".journal-entry-page[data-page-id]")) {
    if (node.querySelector(":scope > .pc-open-reference")) continue;
    const page = app.document.pages.get(node.dataset.pageId);
    if (cardsEnabled() && canReadPage(page)) node.prepend(pageButton(page));
  }
}

async function fromLink(uuid, anchor) {
  const page = readablePage(await foundry.utils.fromUuid(uuid));
  if (!page) return ui.notifications.warn(t("unavailable"));
  return openReference({ uuid: page.uuid, anchor });
}

function linked(target) {
  const link = target?.closest?.("a[data-uuid],.content-link[data-uuid]");
  if (!link || !cardsEnabled() || !/(?:^|\.)JournalEntry(?:Page)?\./.test(link.dataset.uuid)) return;
  const [uuid, hash] = link.dataset.uuid.split("#");
  return { uuid, anchor: link.dataset.hash || link.dataset.anchor || hash };
}

function fromHover() {
  const target =
    document.querySelector(":hover:is(a[data-uuid],.content-link[data-uuid],.pc-open-reference,.pc-pin-reference)") ??
    document.activeElement;
  const ref = linked(target);
  if (ref) {
    void fromLink(ref.uuid, ref.anchor).catch(report);
    return true;
  }
  if (target?.matches(".pc-open-reference,.pc-pin-reference")) {
    target.click();
    return true;
  }
  const note = globalThis.canvas?.ready && canvas.notes.hover;
  const source = note && noteReference(note);
  if (!source) return false;
  void openReference(source).catch(report);
  return true;
}

/** Register optional controls while leaving ordinary journal clicks and drop behavior intact. */
export function registerReferences() {
  registerCardWorkspace();
  game.keybindings.register(id, "openReference", {
    name: id + ".Cards.open",
    editable: [{ key: "KeyR", modifiers: ["Alt", "Shift"] }],
    onDown: fromHover,
    repeat: false,
  });
  game.settings.register(id, "referenceGesture", {
    scope: "client",
    config: true,
    name: id + ".Cards.gesture",
    type: String,
    default: "auto",
    choices: { auto: id + ".Cards.auto", alt: "Alt", shift: "Shift", off: id + ".Cards.off" },
  });
  Hooks.on(id + ".renderInteractivePreview", (hud) => {
    const ref = noteReference(hud.object, true);
    if (!ref || !pinStyle(hud.object.document, "referenceButton") || !hud.data.contentTooltip) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pc-pin-reference icon fa-solid fa-thumbtack";
    button.title = t("pin");
    button.setAttribute("aria-label", button.title);
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      void openReference(ref).catch(report);
      button.blur();
      hud.dismiss();
    });
    hud.element.querySelector(".pin-cushion-preview")?.prepend(button);
  });
  Hooks.on("renderJournalEntrySheet", renderJournal);
  Hooks.on("getJournalEntryPageContextOptions", (app, options) => {
    const page = (el) => app.document.pages.get(el.closest("[data-page-id]")?.dataset.pageId);
    options.push({
      label: t("open"),
      icon: "fa-solid fa-bookmark",
      visible: (el) => cardsEnabled() && canReadPage(page(el)),
      onClick: (_event, el) =>
        openReference({ uuid: page(el).uuid, anchor: el.closest("[data-anchor]")?.dataset.anchor }).catch(report),
    });
  });
  Hooks.on("activateNote", (note) => {
    if (!pinStyle(note.document, "referenceOpen")) return;
    const ref = noteReference(note);
    if (!ref) return;
    void openReference(ref).catch(report);
    return false;
  });
  document.addEventListener(
    "click",
    (event) => {
      if (
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.defaultPrevented ||
        (!event.altKey && !event.shiftKey)
      )
        return;
      const gesture = game.settings.get(id, "referenceGesture");
      if (gesture === "off" || (gesture === "auto" && game.modules.get("monks-enhanced-journal")?.active)) return;
      if (gesture === "shift" ? !event.shiftKey || event.altKey : !event.altKey || event.shiftKey) return;
      const ref = linked(event.target);
      if (!ref) return;
      event.preventDefault();
      event.stopPropagation();
      void fromLink(ref.uuid, ref.anchor).catch(report);
    },
    true,
  );
  document.addEventListener(
    "dragstart",
    (event) => {
      if (
        !cardsEnabled() ||
        !event.target.closest?.(".toc [data-page-id],a[data-uuid*=JournalEntry],[data-pc-card=create]")
      )
        return;
      showDropTarget(true);
    },
    true,
  );
  document.addEventListener("dragend", () => showDropTarget(false), true);
  document.addEventListener("dragover", (event) => {
    if (event.target.closest?.(".pc-card-tray")) event.preventDefault();
  });
  document.addEventListener(
    "drop",
    (event) => {
      if (!event.target.closest?.(".pc-card-tray")) return;
      event.preventDefault();
      event.stopPropagation();
      showDropTarget(false);
      const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
      if (["JournalEntry", "JournalEntryPage"].includes(data.type) && data.uuid)
        void fromLink(data.uuid, data.anchor?.slug || data.hash).catch(report);
    },
    true,
  );
}
