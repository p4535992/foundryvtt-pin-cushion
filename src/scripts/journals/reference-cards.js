/**
 * Independent read-only views. The open workspace belongs to this user and scene.
 * @module
 */
import { MODULE_ID as id } from "../constants.js";
import { PinCushionPixiHelpers } from "../pixi/pin-cushion-pixi-helpers.js";
import { isQuestPage, pageOutline, previewBody } from "./page-preview.js";
import { JournalTools } from "./journal-tools.js";
import { moduleSocket } from "../socket/module-socket.js";
import { canReadPage, cardBounds, cardLabel as t, resolveReference } from "./reference-data.js";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const cards = new Map();
let scene, tray, timer;
const setting = (key) => game.settings.get(id, key);
const keyFor = (ref) => JSON.stringify([ref.uuid, ref.anchor, ref.noteId, ref.preview]);
const storageKey = () => [id, "reference", game.world.id, game.user.id, scene].join(".");
const bounds = (position) => cardBounds(position, window.innerWidth, window.innerHeight - 58);
const simpleQuest = () => game.modules.get("simple-quest")?.active && typeof ui.simpleQuest?.openToPage === "function";
const enhanced = () =>
  game.modules.get("monks-enhanced-journal")?.active &&
  typeof game.MonksEnhancedJournal?.openJournalEntry === "function";

/** Report an inaccessible reference without putting private text in a notification. */
export function report(error) {
  console.warn("Pin Cushion | Reference card", error);
  ui.notifications.warn(t("unavailable"));
}

function stored() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey()));
    if (Array.isArray(data)) return data.filter((item) => item?.ref && typeof item.ref.uuid === "string");
  } catch (error) {
    console.warn("Pin Cushion | Reference layout", error);
  }
  return [];
}

function save() {
  clearTimeout(timer);
  if (!scene) return;
  const remember = setting("rememberCards");
  const restore = setting("restoreCards");
  const records = [];
  for (const card of cards.values()) {
    if (!card.rendered || card.invalid) continue;
    records.push({
      ref: card.ref,
      open: restore,
      group: card.group,
      collapsed: card.minimized,
      position: remember ? card.rect : undefined,
    });
  }
  if (remember) {
    const keys = new Set(cards.keys());
    for (const entry of stored()) {
      if (keys.has(keyFor(entry.ref)) || !entry.position || records.length >= 80) continue;
      records.push({ ref: entry.ref, position: entry.position, open: false });
    }
  }
  try {
    if (!remember && !restore) localStorage.removeItem(storageKey());
    else localStorage.setItem(storageKey(), JSON.stringify(records));
  } catch (error) {
    console.warn("Pin Cushion | Reference layout", error);
  }
}

function scheduleSave() {
  clearTimeout(timer);
  timer = setTimeout(save, 180);
}

function button(label, icon, action) {
  const b = document.createElement("button");
  b.type = "button";
  b.title = label;
  b.setAttribute("aria-label", label);
  const i = document.createElement("i");
  i.className = "fa-solid " + icon;
  b.append(i);
  b.addEventListener("click", () => Promise.resolve(action()).catch(report));
  return b;
}

async function tile(list) {
  const columns = Math.min(
    list.length,
    Math.max(1, Math.floor(innerWidth / 310)),
    Math.ceil(Math.sqrt((list.length * innerWidth) / innerHeight)),
  );
  const rows = Math.ceil(list.length / columns);
  const width = Math.min(640, Math.floor((innerWidth - 24) / columns));
  const start = Math.max(12, Math.floor((innerWidth - width * columns) / 2));
  const height = Math.min(
    Math.floor((innerHeight - 140) / rows),
    Math.max(setting("cardHeight"), Math.round(innerHeight * 0.58)),
  );
  for (const [index, card] of list.entries()) {
    await card.maximize();
    card.setPosition(
      bounds({
        left: start + (index % columns) * width,
        top: 10 + Math.floor(index / columns) * height,
        width: width - 6,
        height: height - 6,
      }),
    );
    card.bringToFront();
  }
}

function refreshTray() {
  if (!tray) {
    tray = document.createElement("nav");
    tray.className = "pc-card-tray";
    tray.setAttribute("aria-label", t("title"));
    document.body.append(tray);
  }
  const list = [...cards.values()].filter((card) => card.rendered && !card.invalid);
  tray.replaceChildren();
  const bar = document.getElementById("hotbar")?.getBoundingClientRect();
  tray.style.bottom = bar?.height && bar.top > innerHeight * 0.6 ? Math.max(8, innerHeight - bar.top + 6) + "px" : "";
  tray.hidden = !list.length && !tray.classList.contains("pc-dropping");
  const hint = document.createElement("span");
  hint.className = "pc-card-drop-hint";
  hint.textContent = t("drop");
  tray.append(hint);
  if (!list.length) return;
  const arrange = button(t("tile"), "fa-table-columns", () => tile(list));
  tray.append(arrange);
  const groups = Map.groupBy(list, (card) => card.group);
  for (const [name, items] of groups) {
    if (name) {
      const group = button(name, "fa-folder-open", async () => {
        for (const c of list) if (!items.includes(c)) await c.minimize();
        await tile(items);
      });
      group.className = "pc-card-group";
      group.append(name);
      tray.append(group);
    }
    for (const card of items) {
      const tab = button(card.title, card.minimized ? "fa-window-restore" : "fa-bookmark", async () => {
        await card.maximize();
        card.bringToFront();
      });
      const text = document.createElement("span");
      text.textContent = card.title;
      tab.append(text);
      tab.setAttribute("aria-pressed", String(!card.minimized));
      tray.append(tab);
    }
  }
}

/** Display the tray as a drop target while a journal page is being dragged.
 * @param {boolean} active - Show the journal drop target even when no cards are open. */
export function showDropTarget(active) {
  if (!active && !tray?.classList.contains("pc-dropping")) return;
  if (!tray) refreshTray();
  tray.classList.toggle("pc-dropping", active);
  refreshTray();
}

function action(key, icon, primary = false) {
  return { key, icon, primary, label: t(key), draggable: key === "create" };
}

function actionsFor({ page, note }, ref) {
  const buttons = [];
  if (page) {
    const quest = isQuestPage(page);
    if (quest && simpleQuest()) buttons.push(action("quest", "fa-compass", true));
    buttons.push(action("journal", "fa-book-open", !buttons.length));
    if (!quest && enhanced()) buttons.push(action("enhanced", "fa-book-atlas"));
  }
  if (note) buttons.push(action("locate", "fa-location-crosshairs"));
  if (game.user.isGM && page && !page.pack) {
    buttons.push(action("find", "fa-map-location-dot"));
    if (canvas.ready) buttons.push(action("create", "fa-map-pin"));
    if (!isQuestPage(page)) buttons.push(action("show", "fa-users"));
    if (!ref.preview) buttons.push(action("send", "fa-paper-plane"));
  }
  buttons.push(action("group", "fa-folder-plus"), action("minimize", "fa-window-minimize"));
  return buttons;
}

function readers(page, anchor) {
  // A heading slug can contain the title of a secret. Filter it before transmitting the reference.
  const heading = anchor && pageOutline(page)?.headings.find((node) => node.slug === anchor);
  if (anchor && !heading) return [];
  const secret = heading && heading.element.closest(".secret:not(.revealed)");
  return game.users.filter(
    (user) =>
      user.active && !user.isGM && canReadPage(page, user) && (!secret || page.testUserPermission(user, "OWNER")),
  );
}

async function share(page, anchor) {
  if (!readers(page, anchor).length) return ui.notifications.info(t("noPlayers"));
  const confirm = await DialogV2.confirm({
    window: { title: t("send") },
    content: "<p>" + t("sendHint") + "</p>",
    rejectClose: false,
  });
  if (!confirm || !canReadPage(page)) return;
  const recipients = readers(page, anchor).map((user) => user.id);
  if (recipients.length) await moduleSocket.executeForUsers("referenceCard", recipients, { uuid: page.uuid, anchor });
}

function dragData(page, anchor) {
  const data = page.toDragData();
  if (anchor) data.anchor = { slug: anchor };
  return data;
}

class ReferenceCard extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["pc-reference-card"],
    window: { icon: "fa-solid fa-bookmark", resizable: true, minimizable: true },
    position: { width: 420, height: 470 },
  };
  static PARTS = {
    card: { template: "modules/" + id + "/templates/reference-card.hbs", scrollable: [".pc-card-body"] },
  };

  constructor(ref, position, group) {
    super({ id: "pc-reference-" + foundry.utils.randomID(), position });
    this.ref = ref;
    this.rect = position;
    this.group = group;
    this.name = t("title");
  }

  get title() {
    return this.name;
  }

  async _prepareContext(options) {
    const base = await super._prepareContext(options);
    const data = await resolveReference(this.ref);
    if (!data) return { ...base, denied: true };
    const { page, note, section } = data;
    const quest = isQuestPage(page);
    const limited = page && !page.testUserPermission(game.user, "OBSERVER");
    const context = {
      ...base,
      actions: actionsFor(data, this.ref),
      source: limited ? "" : (page?.parent.name ?? canvas.scene?.name),
    };
    this.name = limited ? t("title") : page?.name || note?.document.label || t("title");
    if (this.ref.preview && !quest) {
      const preview = await PinCushionPixiHelpers._manageContentHtmlFromNote(note);
      if (!preview.showDescription || !preview.content) return { ...base, denied: true };
      this.name = preview.title || t("title");
      context.html = preview.content;
      context.actions = context.actions.filter((item) => !["send", "show"].includes(item.key));
    } else if (quest) {
      const description = previewBody(page);
      if (description) {
        context.html = await foundry.applications.ux.TextEditor.implementation.enrichHTML(description, {
          secrets: page.isOwner,
          relativeTo: page,
        });
      }
      context.notice = t(simpleQuest() ? "questHint" : "readSource");
    } else if (page?.type === "image") {
      context.image = page.src;
    } else if (["pdf", "video"].includes(page?.type)) {
      context.media = page;
    } else if (section || page?.text?.content) {
      const html = section || page.text.content;
      context.html = await foundry.applications.ux.TextEditor.implementation.enrichHTML(html, {
        secrets: page.isOwner,
        relativeTo: page,
      });
      if (section) {
        const node = document.createElement("template");
        node.innerHTML = section;
        this.name = node.content.querySelector("h1,h2,h3,h4,h5,h6")?.textContent || this.name;
        context.source = page.parent.name + " / " + page.name;
      }
    } else context.notice = t("readSource");
    return { ...context, name: this.name };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    if (context.denied || cards.get(keyFor(this.ref)) !== this) {
      this.invalid = true;
      this.element.hidden = true;
      void this.close({ animate: false });
      return;
    }
    this.window.title.textContent = this.name;
    await this.media?.close({ animate: false });
    this.media = null;
    if (context.media) {
      const { JournalEntryPagePDFSheet, JournalEntryPageVideoSheet } = foundry.applications.sheets.journal;
      const View = context.media.type === "pdf" ? JournalEntryPagePDFSheet : JournalEntryPageVideoSheet;
      this.media = new View({
        document: context.media,
        mode: "view",
        tag: "div",
        id: this.id + "-media",
        window: { frame: false, positioned: false },
      });
      await this.media.render({ force: true });
      this.element.querySelector(".pc-card-body").append(this.media.element);
    }
    const layout = this.element.querySelector(".pc-card-layout");
    for (const block of layout.querySelectorAll(".pc-card-body secret-block")) block.revealable = false;
    for (const button of layout.querySelectorAll(":scope > .pc-card-actions > [data-pc-card]")) {
      button.addEventListener("click", () => this.perform(button.dataset.pcCard).catch(report));
      if (button.draggable)
        button.addEventListener("dragstart", (event) => {
          const page = foundry.utils.fromUuidSync(this.ref.uuid);
          if (canReadPage(page))
            event.dataTransfer.setData("text/plain", JSON.stringify(dragData(page, this.ref.anchor)));
        });
    }
    refreshTray();
    scheduleSave();
  }

  async perform(key) {
    if (key === "minimize") return this.minimize();
    if (key === "group") {
      const name = await DialogV2.prompt({
        window: { title: t("group") },
        content: "<label>" + t("groupName") + '<input name="group" maxlength="40"></label>',
        render: (_event, dialog) => {
          dialog.element.querySelector("input").value = this.group;
        },
        ok: { callback: (_event, button) => button.form.elements.group.value.trim() },
        rejectClose: false,
      });
      if (typeof name === "string") {
        this.group = name;
        refreshTray();
        save();
      }
      return;
    }
    const data = await resolveReference(this.ref);
    if (!data) return this.close();
    const { page, note } = data;
    const anchor = this.ref.anchor;
    if (key === "locate" && note?.isVisible) return canvas.animatePan({ x: note.center.x, y: note.center.y });
    if (!page) return;
    if (key === "quest" && simpleQuest()) return ui.simpleQuest.openToPage(page.uuid);
    if (key === "enhanced" && enhanced()) {
      if (await game.MonksEnhancedJournal.openJournalEntry(page.parent, { pageId: page.id, anchor, newtab: true }))
        return;
      key = "journal";
    }
    if (key === "journal") return page.parent.sheet.render({ force: true, pageId: page.id, anchor });
    if (!game.user.isGM || page.pack) return;
    if (key === "find") return JournalTools.showLinkedPins(page);
    if (key === "show") return foundry.documents.collections.Journal.showDialog(page);
    if (key === "send") return share(page, anchor);
    if (key === "create" && canvas.ready) {
      await canvas.notes.activate();
      const p = canvas.clientCoordinatesFromCanvas(canvas.stage.pivot);
      const event = new DragEvent("drop", { clientX: p.x, clientY: p.y });
      return canvas.notes._onDropData(event, dragData(page, anchor));
    }
  }

  async minimize() {
    await super.minimize();
    if (this.minimized && this.element) this.element.hidden = true;
    refreshTray();
    scheduleSave();
  }

  async maximize() {
    if (this.element && !this.invalid) this.element.hidden = false;
    await super.maximize();
    refreshTray();
    scheduleSave();
  }

  _onPosition(position) {
    super._onPosition(position);
    if (!this.minimized) {
      this.rect = bounds(this.position);
      scheduleSave();
    }
  }

  async _preClose(options) {
    save();
    await super._preClose(options);
  }

  _onClose(options) {
    super._onClose(options);
    void this.media?.close({ animate: false });
    const key = keyFor(this.ref);
    if (cards.get(key) === this) {
      cards.delete(key);
      refreshTray();
      save();
    }
  }
}

/** Open or focus one card per source, note and section.
 * @param {object} target - Page UUID, optional note and heading.
 * @param {object} [state] - Saved card geometry and group.
 */
export async function openReference(target, state) {
  const ref = {
    uuid: target.uuid,
    anchor: target.anchor || "",
    noteId: target.noteId,
    preview: Boolean(target.preview),
  };
  const key = keyFor(ref);
  const started = scene;
  if (!(await resolveReference(ref)) || started !== scene) {
    if (!state) ui.notifications.warn(t("unavailable"));
    return false;
  }
  const existing = cards.get(key);
  if (existing) {
    await existing.maximize();
    existing.bringToFront();
    return true;
  }
  const prior = setting("rememberCards") && (state ?? stored().find((item) => keyFor(item.ref) === key));
  const offset = (cards.size % 7) * 34;
  const position = bounds(
    prior?.position ?? {
      width: setting("cardWidth"),
      height: setting("cardHeight"),
      left: 84 + offset,
      top: 74 + offset,
    },
  );
  const card = new ReferenceCard(ref, position, state?.group || "");
  cards.set(key, card);
  try {
    await card.render({ force: true });
    if (state?.collapsed) await card.minimize();
    return true;
  } catch (error) {
    cards.delete(key);
    await card.close({ animate: false });
    throw error;
  }
}

function leaveScene() {
  save();
  scene = undefined;
  const previous = [...cards.values()];
  cards.clear();
  if (tray) {
    tray.classList.remove("pc-dropping");
    refreshTray();
  }
  for (const card of previous) {
    if (card.element) card.element.hidden = true;
    void card.close({ animate: false }).catch(report);
  }
}

async function restoreScene() {
  scene = canvas.scene?.id;
  if (!scene || !setting("restoreCards")) return;
  const start = scene;
  const items = stored();
  for (const item of items) {
    if (start !== scene) return;
    if (item.open) await openReference(item.ref, item).catch(report);
  }
  save();
}

function refresh(doc) {
  for (const card of cards.values()) {
    const ref = card.ref;
    if (doc?.documentName === "User" && doc !== game.user) continue;
    if (doc?.documentName === "Note" && (ref.noteId !== doc.id || doc.parent !== canvas.scene)) continue;
    if (doc?.documentName === "Scene" && doc !== canvas.scene) continue;
    if (doc?.documentName === "Setting" && !doc.key.startsWith(id + ".")) continue;
    if (doc?.documentName === "JournalEntry" && !ref.preview && !ref.uuid.startsWith(doc.uuid + ".")) continue;
    if (doc?.documentName === "JournalEntryPage" && !ref.preview && doc.uuid !== ref.uuid) continue;
    void card.render().catch((error) => {
      report(error);
      void card.close({ animate: false });
    });
  }
}

/** Keep cards in sync with their source and close them on lost access. */
export function registerCardWorkspace() {
  for (const [key, type, value] of [
    ["cardWidth", Number, 420],
    ["cardHeight", Number, 470],
    ["rememberCards", Boolean, true],
    ["restoreCards", Boolean, false],
  ])
    game.settings.register(id, key, {
      name: id + ".Cards." + key,
      type,
      scope: "client",
      config: true,
      default: value,
      ...(type === Number ? { range: { min: key === "cardWidth" ? 290 : 220, max: 1200, step: 10 } } : {}),
      onChange: scheduleSave,
    });
  moduleSocket.register("referenceCard", async (message) => {
    if (
      !message ||
      typeof message.uuid !== "string" ||
      !/^JournalEntry\.[\w-]+\.JournalEntryPage\.[\w-]+$/.test(message.uuid) ||
      typeof message.anchor !== "string"
    )
      return false;
    return openReference({ uuid: message.uuid, anchor: message.anchor });
  });
  Hooks.on("canvasReady", () => restoreScene().catch(report));
  Hooks.on("canvasTearDown", leaveScene);
  for (const type of ["JournalEntryPage", "JournalEntry", "Note", "User", "Scene", "Setting"]) {
    Hooks.on("update" + type, refresh);
    Hooks.on("delete" + type, refresh);
  }
  const checkVisibility = () => {
    for (const card of cards.values())
      if (card.ref.noteId && !canvas.scene?.notes.get(card.ref.noteId)?.object?.isVisible)
        void card.close({ animate: false });
  };
  for (const event of ["sightRefresh", "canvasPan", id + ".categoryFilterChanged"]) Hooks.on(event, checkVisibility);
  window.addEventListener("pagehide", save);
  window.addEventListener("resize", () => {
    for (const card of cards.values()) if (!card.minimized) card.setPosition(bounds(card.rect));
  });
}
