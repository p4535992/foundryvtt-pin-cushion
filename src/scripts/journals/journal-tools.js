/**
 * Find journal pins and manage GM workflows for splitting pages and joining folders.
 * @module
 */

/** @import { JournalPage, SplitOptions } from "../pin-api.js" */

import CONSTANTS from "../constants.js";
import { headingLevels, previewTitles, splitHtml } from "./journal-dom.js";
import { pageOutline } from "./page-preview.js";
import { DENSITY, planSort, childLevel, absolutize, rewriteLinks, mergeOwnership } from "./journal-data.js";

// Pin Cushion owns document planning, source preservation and permission checks.
const enabled = () => game.settings.get(CONSTANTS.MODULE_ID, "enableJournalTools");
const t = (key, data) =>
  data
    ? game.i18n.format(`pin-cushion.JournalTools.${key}`, data)
    : game.i18n.localize(`pin-cushion.JournalTools.${key}`);
const escape = (text) => foundry.utils.escapeHTML(String(text ?? ""));
const buildTOC = (elements) => CONFIG.JournalEntryPage.documentClass.buildTOC(elements);
const busy = new Set();
const report = (error) => ui.notifications.error(error.message);

/**
 * Freeze inherited permissions before copying a page into a different journal.
 * @param {object} page - Foundry JournalEntryPage document supplying the content.
 */
function ownershipFor(page) {
  const inherit = CONST.DOCUMENT_OWNERSHIP_LEVELS.INHERIT;
  const source = page.toObject().ownership;
  const defaultLevel =
    source.default === inherit || source.default === undefined ? (page.parent.ownership.default ?? 0) : source.default;
  return { default: defaultLevel, ...Object.fromEntries(game.users.map((user) => [user.id, page.getUserLevel(user)])) };
}

/** @param {object} doc - Journal or page whose GM ownership and world membership must be checked. */
function requireAccess(doc) {
  if (!enabled() || !game.user.isGM || doc?.pack || !doc?.isOwner) throw new Error(t("Denied"));
}

/** GM operations for finding linked pins, splitting journal pages and joining a folder. */
export class JournalTools {
  /**
   * Find saved notes across world scenes linked to the requested journal or page.
   * @param {object} document - World JournalEntry or JournalEntryPage whose linked notes should be located.
   */
  static findLinkedPins(document) {
    const page = document?.documentName === "JournalEntryPage" ? document : null;
    const journal = page?.parent ?? document;
    if (!game.user.isGM || !journal || game.journal.get(journal.id) !== journal) throw new Error(t("Denied"));
    return game.scenes.contents
      .toSorted((a, b) => a.name.localeCompare(b.name))
      .flatMap((scene) =>
        scene.notes.filter((note) => note.entryId === journal.id && (!page || note.pageId === page.id)),
      );
  }

  /**
   * Let the GM choose a linked pin from a list grouped by scene.
   * @param {object} document - World JournalEntry or JournalEntryPage whose linked notes should be located.
   */
  static async showLinkedPins(document) {
    if (!document || !game.user.isGM || document.pack) return;
    const page = document.documentName === "JournalEntryPage" ? document : null;
    const journal = page?.parent ?? document;
    if (game.journal.get(journal.id) !== journal) return;
    const outlines = new Map();
    const byScene = Map.groupBy(this.findLinkedPins(document), (note) => note.parent);
    const groups = [];
    for (const [scene, notes] of byScene) {
      const options = [];
      for (const note of notes) {
        const target = journal.pages.get(note.pageId);
        const slug = note.flags.anchor?.slug;
        let heading;
        if (slug && target) {
          if (!outlines.has(target.id)) outlines.set(target.id, pageOutline(target)?.headings ?? []);
          heading = outlines.get(target.id).find((node) => node.slug === slug)?.text;
        }
        const label = [...new Set([note.label, target?.name, heading ?? slug].filter(Boolean))].join(" / ");
        options.push(
          `<option value="${escape(note.uuid)}">${escape(label || journal.name)} (${note.x}, ${note.y})</option>`,
        );
      }
      if (options.length) groups.push(`<optgroup label="${escape(scene.name)}">${options.join("")}</optgroup>`);
    }
    const label = game.i18n.localize("pin-cushion.JournalPins.Linked");
    if (!groups.length) return ui.notifications.info("pin-cushion.JournalPins.NoPins", { localize: true });
    const uuid = await foundry.applications.api.DialogV2.prompt({
      window: { title: `${label} — ${document.name}` },
      content: `<select class="pin-cushion-linked-pins" name="pin" size="8" aria-label="${escape(label)}">${groups.join("")}</select>`,
      render: (_event, dialog) => {
        dialog.element.querySelector("select").selectedIndex = 0;
      },
      rejectClose: false,
      ok: {
        label: game.i18n.localize("pin-cushion.JournalPins.ShowOnMap"),
        callback: (_event, button) => button.form.elements.pin.value,
      },
    });
    if (!uuid || !game.user.isGM) return;
    const note = foundry.utils.fromUuidSync(uuid);
    if (!note || note.entryId !== journal.id || (page && note.pageId !== page.id))
      return ui.notifications.warn("pin-cushion.JournalPins.MissingPin", { localize: true });
    if (page && journal.sheet.rendered) await journal.sheet.minimize();
    return this.showOnMap(note);
  }

  /**
   * View the note's scene and level, activate Map Notes and pan to the pin.
   * @param {object} note - Saved Foundry NoteDocument identifying the scene and position to show.
   */
  static async showOnMap(note) {
    const scene = note?.parent;
    if (!game.user.isGM || !scene || game.scenes.get(scene.id)?.notes.get(note.id) !== note)
      throw new Error(t("Denied"));
    const level = Array.from(note.levels).find((id) => scene.levels.has(id));
    if (canvas.scene !== scene || (level && !note.levels.has(canvas.level?.id))) await scene.view({ level });
    if (canvas.scene !== scene || !canvas.ready) return;
    if (!canvas.notes.active) canvas.notes.activate();
    // On a freshly drawn scene the PIXI icon can still be waiting for its first position refresh.
    await canvas.animatePan({ x: note.x, y: note.y, scale: 1.5, duration: 250 });
  }

  /**
   * Check GM access and whether a world HTML page has eligible headings.
   * @param {object} page - Foundry JournalEntryPage document supplying the content.
   */
  static canSplit(page) {
    return (
      enabled() &&
      game.user.isGM &&
      page?.parent?.isOwner &&
      !page.pack &&
      page.type === "text" &&
      page.text.format === CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML &&
      Object.keys(headingLevels(page.text.content, buildTOC)).length > 0
    );
  }

  /**
   * Create one page per section, optionally in separate journals, and update links after a successful split.
   * @param {JournalPage} page - Foundry JournalEntryPage document supplying the content.
   * @param {SplitOptions} [options] - Heading level, target, nesting, trimming and optional source snapshot.
   * @returns {Promise<JournalPage[]>} The created journal pages, in section order.
   */
  static async split(page, { level, target = "pages", nest = true, trim = false, expectedContent } = {}) {
    requireAccess(page?.parent);
    if (
      !this.canSplit(page) ||
      !Number.isInteger(level) ||
      level < 1 ||
      level > 6 ||
      !["pages", "entries"].includes(target)
    )
      throw new Error(t("NoHeadings"));
    if (expectedContent !== undefined && expectedContent !== page.text.content) throw new Error(t("Changed"));
    const journal = page.parent;
    const sourceContent = page.text.content;
    if (busy.has(journal.uuid)) throw new Error(t("Busy"));
    busy.add(journal.uuid);
    try {
      const partition = splitHtml(sourceContent, level, buildTOC);
      if (!partition.sections.length) throw new Error(t("NoHeadings"));
      const separate = target === "entries";
      const order = planSort(journal.pages.contents, page.id, partition.sections.length);
      // Assign identities before writing so returned document ordering cannot change link targets.
      const drafts = partition.sections.map((section, index) => ({
        _id: foundry.utils.randomID(),
        name: section.title || `${page.name} ${index + 1}`,
        type: "text",
        sort: separate ? DENSITY : order.sorts[index],
        ownership: ownershipFor(page),
        ...(separate ? {} : { category: page.category }),
        title: { show: true, level: separate ? 1 : nest ? childLevel(page.title.level) : page.title.level },
        text: {
          format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML,
          content: separate ? absolutize(section.html, journal.uuid) : section.html,
        },
      }));
      let created;
      if (separate) {
        const destination = await foundry.documents.Folder.create({
          name: page.name,
          type: "JournalEntry",
          folder: journal.folder?.id ?? null,
          sorting: "m",
        });
        if (!destination) throw new Error(t("Incomplete"));
        const entries = drafts.map((draft, index) => ({
          name: draft.name,
          folder: destination.id,
          ownership: draft.ownership,
          sort: (index + 1) * DENSITY,
          pages: [draft],
        }));
        const documents = await foundry.documents.JournalEntry.createDocuments(entries, { keepEmbeddedIds: true });
        created = documents.flatMap((document) => document.pages.contents);
      } else {
        created = await journal.createEmbeddedDocuments("JournalEntryPage", drafts, { keepId: true });
      }
      const byId = new Map(created.map((document) => [document.id, document]));
      const made = drafts.map((draft) => byId.get(draft._id));
      if (made.some((document) => !document)) throw new Error(t("Incomplete"));
      if (!separate && order.updates.length) await journal.updateEmbeddedDocuments("JournalEntryPage", order.updates);
      const { intro, sections } = partition;
      if (trim) {
        if (page.text.content !== sourceContent) throw new Error(t("Changed"));
        // A separate full copy remains available even if a later link update fails.
        const backup = page.toObject();
        delete backup._id;
        backup.name = `${page.name} (${t("Backup")})`;
        backup.sort = Math.max(...journal.pages.map((p) => p.sort), 0) + DENSITY;
        backup.flags = {
          ...backup.flags,
          [CONSTANTS.MODULE_ID]: { ...backup.flags?.[CONSTANTS.MODULE_ID], splitBackupOf: page.uuid },
        };
        const [saved] = await journal.createEmbeddedDocuments("JournalEntryPage", [backup]);
        if (!saved) throw new Error(t("Incomplete"));
        const moves = this.linkMoves(sections, made);
        await this.fixLinks(page, moves);
        if (page.text.content !== sourceContent) throw new Error(t("Changed"));
        const revisedIntro = rewriteLinks(intro, {
          from: page.uuid,
          fromId: page.id,
          here: journal.id,
          origin: journal.id,
          moves,
        });
        await page.update({ "text.content": revisedIntro.html, "text.format": CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML });
      }
      ui.notifications.info(t("Done", { count: made.length }));
      return made;
    } finally {
      busy.delete(journal.uuid);
    }
  }

  /**
   * Map original section anchors to the pages created by a split.
   * @param {object[]} sections - Ordered split sections with their original and replacement heading slugs.
   * @param {object[]} made - Created journal pages in matching section order.
   */
  static linkMoves(sections, made) {
    const moves = new Map();
    sections.forEach((section, i) => {
      for (const { old, slug } of section.moves)
        moves.set(old, { uuid: made[i].uuid, id: made[i].id, journal: made[i].parent.id, slug });
    });
    return moves;
  }

  /**
   * Retarget world journal links and scene notes that refer to moved headings.
   * @param {object} page - Foundry JournalEntryPage document supplying the content.
   * @param {Map<string, object>} moves - New page and heading targets indexed by the original slug.
   */
  static async fixLinks(page, moves) {
    requireAccess(page.parent);
    for (const journal of game.journal) {
      if (!journal.isOwner) continue;
      const updates = [];
      for (const candidate of journal.pages) {
        if (candidate === page || candidate.type !== "text" || candidate.getFlag(CONSTANTS.MODULE_ID, "splitBackupOf"))
          continue;
        const field = candidate.text.format === CONST.JOURNAL_ENTRY_PAGE_FORMATS.MARKDOWN ? "markdown" : "content";
        const out = rewriteLinks(candidate.text[field], {
          from: page.uuid,
          fromId: page.id,
          here: journal.id,
          origin: page.parent.id,
          moves,
        });
        if (out.count) updates.push({ _id: candidate.id, [`text.${field}`]: out.html });
      }
      if (updates.length) await journal.updateEmbeddedDocuments("JournalEntryPage", updates);
    }
  }

  /**
   * Return the folder's journals in directory order.
   * @param {object} folder - Foundry Folder containing the source journal entries.
   */
  static folderJournals(folder) {
    return [...folder.contents].sort((a, b) =>
      folder.sorting === "a" ? a.name.localeCompare(b.name) : a.sort - b.sort,
    );
  }

  /**
   * Copy the folder's journals into a combined journal, preserving source documents.
   * @param {object} folder - Foundry Folder containing the source journal entries.
   */
  static async join(folder) {
    requireAccess(folder);
    if (folder.type !== "JournalEntry") throw new Error(t("Denied"));
    const journals = this.folderJournals(folder);
    if (!journals.length || journals.some((journal) => !journal.isOwner || journal.pack)) throw new Error(t("Denied"));
    if (busy.has(folder.uuid)) throw new Error(t("Busy"));
    busy.add(folder.uuid);
    try {
      const pages = journals.flatMap((journal) =>
        [...journal.pages]
          .sort((a, b) => a.sort - b.sort)
          .map((page) => {
            const data = page.toObject();
            delete data._id;
            delete data.category;
            data.name = journal.pages.size === 1 ? journal.name : data.name;
            data.ownership = ownershipFor(page);
            if (data.text) {
              data.text.content = absolutize(data.text.content, journal.uuid);
              if (data.text.markdown) data.text.markdown = absolutize(data.text.markdown, journal.uuid);
            }
            return data;
          }),
      );
      pages.forEach((page, i) => {
        page.sort = (i + 1) * DENSITY;
      });
      return await foundry.documents.JournalEntry.create({
        name: folder.name,
        folder: folder.folder?.id ?? null,
        pages,
        ownership: mergeOwnership(
          journals.map((journal) => ({
            default: journal.ownership.default ?? 0,
            ...Object.fromEntries(game.users.map((user) => [user.id, journal.getUserLevel(user)])),
          })),
        ),
      });
    } finally {
      busy.delete(folder.uuid);
    }
  }

  /**
   * Preview heading boundaries and confirm how to split the selected page.
   * @param {object} page - Foundry JournalEntryPage document supplying the content.
   * @param {object[]} [pages] - Candidate journal pages offered in the split dialog.
   */
  static async openSplit(page, pages = [page]) {
    pages = pages.filter((candidate) => this.canSplit(candidate));
    if (!pages.length) throw new Error(t("NoHeadings"));
    let previewPage;
    let previewContent;
    const result = await foundry.applications.api.DialogV2.prompt({
      window: { title: t("Title") },
      position: { width: 500 },
      rejectClose: false,
      content: `<div class="form-group"><label>${t("Page")}</label><select name="page">${pages.map((p) => `<option value="${p.id}" ${p === page ? "selected" : ""}>${escape(p.name)}</option>`).join("")}</select></div>
        <div class="form-group"><label>${t("Level")}</label><select name="level"></select></div>
        <div class="form-group"><label>${t("Target")}</label><select name="target"><option value="pages">${t("Pages")}</option><option value="entries">${t("Entries")}</option></select></div>
        <label><input type="checkbox" name="nest" checked> ${t("Nest")}</label>
        <label><input type="checkbox" name="trim"> ${t("Trim")}</label><p class="hint">${t("KeepHint")}</p>
        <fieldset><legend>${t("Preview")}</legend><ol class="pin-cushion-split-preview"></ol></fieldset>`,
      render: (_event, dialog) => {
        const form = dialog.element.querySelector("form") ?? dialog.element;
        const update = (newPage = false) => {
          previewPage = pages.find((p) => p.id === form.elements.page.value);
          previewContent = previewPage.text.content;
          if (newPage) {
            const levels = Object.keys(headingLevels(previewContent, buildTOC)).map(Number).sort();
            const pick = levels.find((level) => previewTitles(previewContent, level, buildTOC).length > 1) ?? levels[0];
            form.elements.level.innerHTML = levels
              .map((level) => `<option value="${level}" ${level === pick ? "selected" : ""}>H${level}</option>`)
              .join("");
          }
          form.querySelector(".pin-cushion-split-preview").innerHTML = previewTitles(
            previewContent,
            Number(form.elements.level.value),
            buildTOC,
          )
            .map((title) => `<li>${escape(title)}</li>`)
            .join("");
        };
        form.elements.page.addEventListener("change", () => update(true));
        form.elements.level.addEventListener("change", () => update());
        update(true);
      },
      ok: {
        label: t("Split"),
        callback: (_event, button) => ({
          level: Number(button.form.elements.level.value),
          target: button.form.elements.target.value,
          nest: button.form.elements.nest.checked,
          trim: button.form.elements.trim.checked,
        }),
      },
    });
    if (result) return this.split(previewPage, { ...result, expectedContent: previewContent });
  }

  /**
   * Preview the journals in a folder before creating the combined journal.
   * @param {object} folder - Foundry Folder containing the source journal entries.
   */
  static async openJoin(folder) {
    requireAccess(folder);
    const journals = this.folderJournals(folder);
    const snapshot = JSON.stringify(journals.map((journal) => journal.toObject()));
    const confirmed = await foundry.applications.api.DialogV2.confirm({
      window: { title: t("Join") },
      rejectClose: false,
      defaultYes: false,
      content: `<p>${t("JoinHint")}</p><ul>${journals.map((journal) => `<li>${escape(journal.name)} (${journal.pages.size})</li>`).join("")}</ul>`,
    });
    if (!confirmed) return;
    if (snapshot !== JSON.stringify(this.folderJournals(folder).map((journal) => journal.toObject())))
      throw new Error(t("Changed"));
    return this.join(folder);
  }

  /** Add split, join and linked-pin actions to the journal interface. */
  static registerHooks() {
    Hooks.on("getJournalEntryPageContextOptions", (app, options) => {
      if (!game.user.isGM) return;
      const page = (element) => app.document.pages.get(element.closest("[data-page-id]")?.dataset.pageId);
      if (!app.document.pack)
        options.push({
          label: game.i18n.localize("pin-cushion.JournalPins.Linked"),
          icon: "fa-solid fa-map-location-dot",
          visible: (element) => !!page(element),
          onClick: (_event, element) => this.showLinkedPins(page(element)).catch(report),
        });
      if (!enabled()) return;
      options.push({
        label: t("Split"),
        icon: "fa-solid fa-scissors",
        visible: (element) => this.canSplit(page(element)),
        onClick: (_event, element) => this.openSplit(page(element)).catch(report),
      });
    });
    Hooks.on("getJournalEntryContextOptions", (app, options) => {
      if (!game.user.isGM) return;
      if (app.collection === game.journal)
        options.push({
          label: game.i18n.localize("pin-cushion.JournalPins.Linked"),
          icon: "fa-solid fa-map-location-dot",
          onClick: (_event, element) =>
            this.showLinkedPins(game.journal.get(element.closest("[data-entry-id]")?.dataset.entryId)).catch(report),
        });
      if (!enabled()) return;
      const pages = (element) =>
        app.collection?.get(element.closest("[data-entry-id]")?.dataset.entryId)?.pages.contents ?? [];
      options.push({
        label: t("Split"),
        icon: "fa-solid fa-scissors",
        visible: (element) => pages(element).some((page) => this.canSplit(page)),
        onClick: (_event, element) => this.openSplit(pages(element)[0], pages(element)).catch(report),
      });
    });
    Hooks.on("getFolderContextOptions", (app, options) => {
      if (!enabled() || !game.user.isGM || app.collection !== game.journal) return;
      const folder = (element) => game.folders.get(element.closest("[data-folder-id]")?.dataset.folderId);
      options.push({
        label: t("Join"),
        icon: "fa-solid fa-object-group",
        visible: (element) => folder(element)?.contents.length > 0,
        onClick: (_event, element) => this.openJoin(folder(element)).catch(report),
      });
    });
  }
}
