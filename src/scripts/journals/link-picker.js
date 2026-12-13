/**
 * Browse the world journal tree to link an existing map note.
 * @module
 */

import { MODULE_ID } from "../constants.js";

const t = (key) => game.i18n.localize(`${MODULE_ID}.LinkPicker.${key}`);

/**
 * Build visible folder, journal and page rows from a Foundry directory node.
 * @param {object} node - Folder node from the initialized Foundry journal directory tree.
 * @param {object | null} entry - World JournalEntry initially selected in the picker.
 * @param {object | null} page - World JournalEntryPage initially selected, if any.
 */
function directoryBranch(node, entry, page) {
  const folders = node.children
    .filter((child) => child.visible)
    .map((child) => ({
      ...directoryBranch(child, entry, page),
      name: child.folder.name,
      open:
        child.folder.expanded ||
        entry?.folder?.id === child.folder.id ||
        entry?.folder?.ancestors.some((f) => f.id === child.folder.id),
    }));
  const journals = node.entries
    .filter((journal) => journal.visible)
    .map((journal) => ({
      id: journal.id,
      name: journal.name,
      uuid: journal.uuid,
      selected: journal === entry && !page,
      open: journal === entry,
      pages: journal.pages.contents
        .filter((p) => p.visible)
        .sort((a, b) => a.sort - b.sort)
        .map((p) => ({ name: p.name, uuid: p.uuid, selected: p === page })),
    }));
  return { folders, journals };
}

/**
 * Expand or collapse the pages in a journal row.
 * @param {HTMLButtonElement} button - Toggle belonging to a journal row in the picker.
 * @param {boolean} expanded - Whether its page rows should be visible.
 */
function expandPages(button, expanded) {
  button.setAttribute("aria-expanded", String(expanded));
  button.closest("[data-node]").querySelector(":scope > ul").hidden = !expanded;
}

/**
 * Bind the search field to the picker's visible directory tree.
 * @param {HTMLElement} root - Root element of the rendered application.
 */
function prepareSearch(root) {
  const tree = root.querySelector(".pc-journal-tree");
  const search = root.querySelector("input[type=search]");
  const clean = (text) => foundry.applications.ux.SearchFilter.cleanQuery(text).trim().toLocaleLowerCase();
  const names = new Map(Array.from(tree.querySelectorAll("[data-node]"), (node) => [node, clean(node.dataset.name)]));
  const previous = new Map();
  search.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const term = clean(search.value);
    const visible = Array.from(tree.querySelectorAll("input")).filter((input) => input.getClientRects().length);
    const first = visible.find((input) => names.get(input.closest("[data-node]")).includes(term)) ?? visible[0];
    if (first) {
      first.checked = true;
      first.focus();
    }
  });
  root.addEventListener("click", (event) => {
    const button = event.target.closest(".pc-page-disclosure");
    if (button) expandPages(button, button.getAttribute("aria-expanded") !== "true");
  });
  search.addEventListener("input", () => {
    const term = clean(search.value);
    function filter(node, ancestorMatch) {
      const match = ancestorMatch || names.get(node).includes(term);
      const folder = node.querySelector(":scope > details");
      const pages = node.querySelector(":scope > div > .pc-page-disclosure");
      const children = (folder ?? node).querySelector(":scope > ul");
      let childMatch = false;
      if (children) {
        for (const child of children.children) if (filter(child, match)) childMatch = true;
        const control = folder ?? pages;
        if (term && !previous.has(control)) previous.set(control, folder ? folder.open : !children.hidden);
        const expanded = term ? childMatch : previous.get(control);
        if (expanded !== undefined) {
          if (folder) folder.open = expanded;
          else expandPages(pages, expanded);
        }
      }
      node.hidden = !(match || childMatch);
      return !node.hidden;
    }
    let matches = false;
    for (const node of tree.children) if (filter(node, false)) matches = true;
    root.querySelector("[data-no-results]").hidden = matches;
    if (!term) previous.clear();
  });
  search.focus();
}

/**
 * Resolve to a selected world document, null for Unlink, or undefined on cancellation.
 * @param {object | null} entry - World JournalEntry initially selected in the picker.
 * @param {object | null} page - World JournalEntryPage initially selected, if any.
 * @param {Function} addThumbnails - Directory thumbnail renderer called with the application and rendered journal tree.
 */
export async function pickJournal(entry, page, addThumbnails) {
  game.journal.initializeTree();
  // DialogV2 accepts a trusted container; the template escapes all document names.
  const content = document.createElement("div");
  content.innerHTML = await foundry.applications.handlebars.renderTemplate(
    `modules/${MODULE_ID}/templates/journal-link-picker.hbs`,
    {
      tree: directoryBranch(game.journal.tree, entry, page),
      unlinked: !entry,
    },
  );
  const target = await foundry.applications.api.DialogV2.prompt({
    window: { title: t("Browse") },
    position: { width: 480 },
    modal: true,
    rejectClose: false,
    content,
    render: (_event, dialog) => {
      addThumbnails(ui.journal, dialog.element);
      prepareSearch(dialog.element);
    },
    ok: {
      label: t("Choose"),
      callback: (_event, submit) => submit.form.querySelector('input[name="target"]:checked')?.value ?? null,
    },
  });
  if (typeof target !== "string") return;
  const picked = target ? foundry.utils.fromUuidSync(target) : null;
  const pickedPage = picked?.documentName === "JournalEntryPage" ? picked : null;
  const journal = pickedPage?.parent ?? picked;
  if (target && (!journal?.visible || (pickedPage && !pickedPage.visible))) {
    ui.notifications.warn(t("Unavailable"));
    return;
  }
  return pickedPage ?? journal ?? null;
}

/**
 * Keep Foundry's native form fields and preview lifecycle behind the searchable selector.
 * @param {HTMLFormElement} form - Note configuration form containing the native journal and page fields.
 * @param {Function} addThumbnails - Directory thumbnail renderer called with the application and rendered journal tree.
 */
export function prepareJournalLinkPicker(form, addThumbnails) {
  const entryField = form.elements.entryId;
  const pageField = form.elements.pageId;
  if (!entryField || !pageField || entryField.disabled) return;
  const fields = entryField.closest(".form-fields");
  if (fields.querySelector(".pc-journal-browse")) return;
  entryField.hidden = true;
  const button = document.createElement("button");
  button.type = "button";
  button.id = `${form.id}-pc-journal-browse`;
  const fieldLabel = fields.closest(".form-group")?.querySelector("label");
  if (fieldLabel) fieldLabel.htmlFor = button.id;
  button.className = "pc-journal-browse";
  button.setAttribute("aria-haspopup", "dialog");
  button.title = t("Browse");
  const icon = document.createElement("i");
  icon.className = "fa-solid fa-magnifying-glass";
  icon.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  button.append(icon, label);
  entryField.after(button);
  const currentEntry = () => game.journal.get(entryField.value);
  const refresh = () => {
    const journal = currentEntry();
    const page = journal?.pages.get(pageField.value);
    const journalName = journal?.visible ? journal.name : "";
    const pageName = journalName && page?.visible ? page.name : "";
    label.textContent = [journalName, pageName].filter(Boolean).join(" / ") || t("Browse");
    button.setAttribute("aria-label", journalName ? `${t("Browse")} — ${label.textContent}` : t("Browse"));
    const mapLabel = form.elements.namedItem("text");
    if (mapLabel) mapLabel.placeholder = pageName || journalName || game.i18n.localize("NOTE.Unknown");
  };
  refresh();
  pageField.addEventListener("change", refresh);
  entryField.addEventListener("change", () => queueMicrotask(refresh));
  button.addEventListener("click", async () => {
    const entry = currentEntry();
    const page = entry?.pages.get(pageField.value);
    const picked = await pickJournal(entry, page, addThumbnails);
    if (picked === undefined || !button.isConnected) return;
    const pickedPage = picked?.documentName === "JournalEntryPage" ? picked : null;
    const journal = pickedPage?.parent ?? picked;
    if (entryField.value !== (journal?.id ?? "")) {
      if (journal && !Array.from(entryField.options).some((option) => option.value === journal.id))
        entryField.add(new Option(journal.name, journal.id));
      entryField.value = journal?.id ?? "";
      entryField.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (pageField.value !== (pickedPage?.id ?? "")) {
      if (pickedPage && !Array.from(pageField.options).some((option) => option.value === pickedPage.id))
        pageField.add(new Option(pickedPage.name, pickedPage.id));
      pageField.value = pickedPage?.id ?? "";
      pageField.dispatchEvent(new Event("change", { bubbles: true }));
    }
    refresh();
  });
}
