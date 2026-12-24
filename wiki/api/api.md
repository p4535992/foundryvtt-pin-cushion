# Pin Cushion API

Use `game.modules.get("pin-cushion").api` in a Foundry Script macro or from another module after the `ready` hook. A module can check `api?.version === 1` before using the authoring interface. You can create, edit and link notes directly in JavaScript, including on a scene the current user is not viewing.

- [Create a pin on the viewed scene](#create-a-pin-on-the-viewed-scene)
- [Create a journal and pin on a specific scene](#place-a-pin-on-a-specific-scene)
- [Update, copy or import pins](#update-copy-or-import-pins)
- [Pin specification](#pin-specification)
- [Scene defaults, journals and operator actions](#scene-defaults-journals-and-operator-actions)
- [Reveal one selected map note](#reveal-one-selected-map-note)
- [Native Foundry v14 queries](#native-foundry-v14-queries) and [positional compatibility](#positional-compatibility)
- [GM and player demonstrations](#demonstrations)

## Create a pin on the viewed scene

Run this GM macro to save a labelled anchor on the current map.

```js
const { notes } = game.modules.get("pin-cushion").api;
const pin = await notes.create({
    x: 600,
    y: 450,
    icon: { font: "solid:anchor", color: "#478bb8" },
    label: { text: "Harbour", anchor: "bottom", visibility: "always" },
});
```

## Place a pin on a specific scene

This GM macro creates a journal with a page and places a linked pin on an existing scene named **Harbour**. It works while viewing a different map. Change the scene name and coordinates to suit your world.

```js
const api = game.modules.get("pin-cushion")?.api;
const scene = game.scenes.getName("Harbour");
if (!api || !scene) throw new Error("Pin Cushion and a Harbour scene are required.");

const journal = await api.journals.create({
    name: "Pilot's guide",
    permission: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER,
    pages: [{ name: "West quay", type: "text", text: { content: "<p>Ferries leave at dawn.</p>" } }],
});
const page = journal.pages.contents[0];
const pin = await api.notes.create(
    {
        x: 700,
        y: 450,
        link: page,
        icon: { font: "solid:anchor", color: "#478bb8", size: 56 },
        label: { text: "Ferry", anchor: "top", offsetY: -4 },
        preview: { mode: "show", showTitle: true, showDescription: true },
    },
    scene,
);
console.log(pin.uuid);
```

If the journal already exists, pass its document, a page, or its world UUID as `link`. Omit `link` for a standalone pin. Omit `label.text` to let Foundry use the linked title. The optional scene argument accepts a world Scene document, an ID or a UUID. Omitting it uses the viewed scene. Coordinates and label offsets are in pixels.

## Update, copy or import pins

```js
// pin, page and scene are the documents from the example above.
await api.notes.update(pin, { label: { offsetX: 6 }, preview: { theme: "dark" } });
await api.notes.link(pin, page); // Relink an existing pin
await api.notes.link(pin, null); // Detach its journal
await api.notes.update(pin, { preview: { theme: null } }); // Clear this override

const [copy, entrance] = await api.notes.createMany(
    [
        { ...api.notes.read(pin), x: 900, y: 450 },
        { x: 300, y: 250, label: { text: "Entrance" }, icon: { image: "icons/svg/door-closed.svg" } },
    ],
    scene,
);
```

Each update changes only the supplied properties. Clearing a Pin Cushion option with `null` removes its override. An empty tag array clears a pin's tags. Relinking clears a previous heading and an illustration tied to the previous page. Explicit label text, custom preview descriptions, icon settings and placement are preserved.

| Method                              | Result                                                                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `notes.create(spec, scene?)`        | Saves one pin and resolves to its Foundry NoteDocument.                                                                                 |
| `notes.createMany(specs, scene?)`   | Checks the specifications before submitting one native embedded-document creation request. Resolves to the created NoteDocuments.       |
| `notes.build(spec, scene?)`         | Returns native Foundry creation data. Useful for an importer that assembles its own document batch.                                     |
| `notes.read(pin)`                   | Returns an editable plain specification for a note the caller owns. Pass it to `create` to copy a pin. Journal targets are world UUIDs. |
| `notes.update(pin, patch)`          | Saves a partial edit in one document update.                                                                                            |
| `notes.move(pin, {x, y, snap})`     | Moves a pin subject to the drag locks. Grid snapping is optional and uses the viewed scene.                                             |
| `notes.link(pin, target, heading?)` | Sets a journal, page or page heading. Pass `null` to unlink.                                                                            |
| `notes.reveal(pin, visible)`        | Saves the GM's reveal state when the world enables revealed notes.                                                                      |
| `notes.remove(pin)`                 | Deletes the note. Its linked journal remains in the world.                                                                              |
| `notes.fields()`                    | Lists all appearance and behavior groups, field types, choices, bounds and GM restrictions.                                             |

A pin argument accepts a saved NoteDocument, a map Note placeable or a world note UUID. A player with Foundry's permission to create notes can create pins. Players can edit their own native note fields and the module fields `icon.font`, `icon.color` and `label.visibility`. Management controls, including per-player visibility and private overlays, require a GM. The note sheet profile controls the layout presented to an operator. World feature switches still govern rendering and interaction.

## Pin specification

The top-level properties are `x` and `y` (required integers on creation), `elevation`, `levels` (scene level IDs), `sort`, `locked`, `link`, `tags` and the groups below. Colors use six-digit CSS hex strings. `label.anchor` accepts `top`, `bottom`, `left`, `right` or `center`. Omitted offsets keep the automatic placement.

| Group        | Properties                                                                                                                                                                                                                                                                                                                                |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `icon`       | `image`, `tint`, `size`, `font`, `color`, `ratio`, `frameMode`, `frameShape`, `framePadding`, `frameColor`, `frameWidth`, `frameOpacity`, `interactionMode`, `interactionPadding`, `backgroundMode`, `backgroundColor`, `backgroundOpacity`, `background`, `transparent`, `hideBorder`, `hideForPlayers`, `usePlayerImage`, `playerImage` |
| `label`      | `text`, `font`, `size`, `color`, `anchor`, `gmText`, `textOnly`, `width`, `bend`, `rotation`, `offsetX`, `offsetY`, `visibility`, `scale`, `minSize`, `maxSize`                                                                                                                                                                           |
| `outline`    | `mode`, `color`, `opacity`, `width`                                                                                                                                                                                                                                                                                                       |
| `shadow`     | `enabled`, `color`, `opacity`, `distance`, `blur`, `angle`                                                                                                                                                                                                                                                                                |
| `visibility` | `global`, `gmOnly`, `useReveal`, `revealed`, `mode`, `users`, `distance`, `minZoom`, `maxZoom`                                                                                                                                                                                                                                            |
| `preview`    | `mode`, `showImage`, `image`, `artwork`, `linkedSection`, `description`, `textSnippet`, `maxLength`, `placement`, `smartPlacement`, `fontSize`, `maxWidth`, `showTitle`, `preferLabel`, `showDescription`, `theme`, `forceClose`                                                                                                          |
| `overlay`    | `enabled`, `gmOnly`, `page`, `html`, `image`, `position`, `background`, `maxWidth`, `hideDelay`                                                                                                                                                                                                                                           |
| `navigation` | `destination`                                                                                                                                                                                                                                                                                                                             |

- **Icons.** Use `icon.image` for a Foundry image path or `icon.font` for a value such as `"solid:anchor"`. `api.icons.search("anchor", "solid")` returns the names and values offered by the installed picker. Its families are `solid`, `regular` and `brands`. Set `icon.font: null` in an update to return to the image. `icon.tint` colors the image and `icon.color` colors the glyph.
- **Headings and illustrations.** `api.journals.headings(page)` returns accessible `{slug, text, level}` records. Pass `link: {target: page, heading: slug}` when heading links are enabled. `api.journals.artwork(page)` returns accessible `{key, src, label}` records. Pass a key as `preview.artwork` or use `preview.image` for an explicit image.
- **Visibility and overlays.** `visibility.mode` accepts `all`, `selected` or `except`. `visibility.users` contains player user IDs. To display a pin with private GM content, use `overlay: {enabled: true, gmOnly: true, page: privatePage}`. Supply a private world text or image page with no player access to the page or its journal. Public overlay HTML and images belong in `overlay.html` and `overlay.image`.
- **Scaling and navigation.** `label.scale: "bounded"` uses `label.minSize` and `label.maxSize`. `outline.mode: "custom"` enables the configured stroke. `navigation.destination` accepts a destination Scene document, ID or UUID. `notes.destinations(pin)` lists accessible destinations on the map. `notes.navigate(pin, sceneId, action?)` runs `view`, or as GM `activate`, `preload` or `navigation` (toggle in the navigation bar).

### Icon frames and backgrounds

The same style fields work in world settings, scene defaults and the note’s `icon` group. Both `frameMode` and `backgroundMode` accept `native`, `none` or `custom`. On scenes and pins, `inherit` follows the parent. Colors are hex strings. Frame width is an integer from 1 to 10 pixels. Both opacities use whole percentages from 0 to 100. The older `hideBorder` and `background` switches still work when the corresponding mode is absent.

A custom frame takes `frameShape` (`rounded`, `square`, `circle`, `hexFlat`, `hexPoint`, `diamond` or `ellipse`) and `framePadding`. The independent `interactionMode` accepts `native` for the original target, `frame` for the outer frame or `custom` to add `interactionPadding`. Scenes and pins also accept `inherit`. Both paddings are whole scene pixels from 0 to 100. They leave the texture size unchanged. The GM's Map Notes status border is independent.

Existing worlds keep their saved background preference. In macros that change the world setting through `api.settings.set`, replace `enableBackgroundlessPins` with `backgroundMode`. Use `"none"` for the old `true` value and `"native"` for `false`.

```js
await api.settings.set("frameMode", "none");
await api.scenes.setDefaults(scene, {
    frameMode: "custom",
    frameShape: "hexFlat",
    framePadding: 8,
    interactionMode: "custom",
    interactionPadding: 4,
    frameColor: "#ffb839",
    frameWidth: 4,
    frameOpacity: 90,
});
await api.notes.update(pin, {
    icon: { frameMode: "inherit", backgroundMode: "custom", backgroundColor: "#24344d", backgroundOpacity: 80 },
});
```

## Scene defaults, journals and operator actions

The [scene style guide](../features/scene-presets.md) covers the world library and portable JSON files. Use `scenes.fields()` to discover all editable defaults. A scene value of `null` removes the override. For native pin styles, `icon.tint`, `label.font`, `label.size`, `label.color` and `label.anchor` also accept `null` to resume inheritance. The pin export omits inherited native style fields so a copy follows its destination.

```js
await api.scenes.setDefaults(scene, {
    iconTint: "#fff8d5",
    labelFontSize: 28,
    labelVisibility: "always",
    tooltipColor: "dark",
    overlayMaxWidth: 400,
});
await api.notes.update(pin, { label: { color: null }, preview: { maxLength: 200 } });
```

```js
await api.scenes.setDefaults(scene, {
    newPinIcon: "icons/svg/anchor.svg",
    newPinSize: 64,
    labelsAlwaysVisible: true,
    previewMode: "show",
});
const defaults = api.scenes.getDefaults(scene);
```

`scenes.fields()` describes every Pin Cushion scene control, including the note profile, creation defaults, drag lock, zoom, labels and preview sizing. Partial updates preserve sibling settings, including individual `pinZoom` properties. Creation defaults apply to future pins. Explicit options on a new pin take precedence.

| Operation                                | Calls                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create or organise journals              | `journals.create({name, permission?, folder?, pages?})`, `journals.split(page, {level, target, nest, trim})`, `journals.join(folder)`. Creation uses the configured default permission and folder when omitted. Pages use Foundry JournalEntryPage creation data. Split targets are `"pages"` and `"entries"`.                                                            |
| Find pins linked to a journal or page    | `journals.findPins(document)` returns matching notes across scenes for the GM. `notes.showOnMap(pin)` views the scene and pans to that note.                                                                                                                                                                                                                              |
| Create a scene journal or navigation pin | `scenes.createJournal(destination)` creates or reuses its [scene journal](../features/scene-journals.md). `scenes.addNavigationPin(destination, {x,y})` places a navigation pin on the viewed map.                                                                                                                                                                        |
| Use a player's map and preview           | `view.setNotesVisible(boolean)`, `view.showPreview(pin)`, `view.closePreview()`, `notes.openJournal(pin)`. Showing a preview returns whether it was scheduled for that visible pin. The user's delay and permissions apply.                                                                                                                                               |
| Read, update or reset settings           | `settings.keys()`, `settings.get(key)`, `settings.set(key,value)`. The setting retains its Foundry scope and permissions. A GM can call `await settings.resetWorld()` to restore all Pin Cushion world defaults.                                                                                                                                                          |
| Open an operator interface explicitly    | `notes.openCreateDialog({x,y})`, `notes.configure(pin)`, `notes.openNavigation(pin)`, [`journals.showPins(document)`](../features/linked-map-pins.md), `journals.openSplitDialog(page)`, `journals.openJoinDialog(folder)`, `settings.resetDialog()`. `await journals.pick(current?)` returns the chosen journal/page, `null` for unlink, or `undefined` on cancellation. |

> [!IMPORTANT]
> **Optional modules.** With Tagger active, a GM can pass `tags: ["Port", "Travel"]` in a pin specification. Use `api.categories.available` to check availability. `categories.list()` lists tags on accessible map pins. `categories.selection(sceneId?)` and `categories.select(tags, sceneId?)` read or change the current user's filters. Pass `null` for all, `[]` for none, and `""` in the array to include untagged pins. Scene navigation uses Beneos POI when active and Pin Cushion's built-in navigation when enabled. Simple Fog visibility still applies to map actions and previews.

For the underlying document and canvas types, see the [Foundry v14 NoteDocument reference](https://foundryvtt.com/api/v14/classes/foundry.documents.NoteDocument.html) and [Note placeable reference](https://foundryvtt.com/api/v14/classes/foundry.canvas.placeables.Note.html).

## Reveal one selected map note

As GM, enable the world’s [reveal-state setting](../features/revealed-notes.md), switch to **Map Notes** and select exactly one note. Run this Script macro to reveal it.

```js
const api = game.modules.get("pin-cushion")?.api;
const selected = canvas.notes.controlled;
if (!api || !game.user.isGM || selected.length !== 1) {
    return ui.notifications.warn("Select one map note as GM with Pin Cushion active.");
}
if (!game.settings.get("pin-cushion", "revealedNotes")) {
    return ui.notifications.warn("Enable the revealed state on scene Notes first.");
}

await api.notes.reveal(selected[0], true);
```

Pass `false` to mark the pin unrevealed. The viewer’s other visibility checks and journal ownership still apply.

## Native Foundry v14 queries

Pin Cushion registers its query handlers during `init` and activates `api.socket` during `ready`. The module template supplies the `ModuleSocket` service and its `SocketlibProxy` adapter. Queries use Foundry’s [prefixed query registry](https://foundryvtt.com/api/v14/variables/CONFIG.queries.html) and its [User.query and User.queryMany methods](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html).

```js
const api = game.modules.get("pin-cushion").api;
const folderData = await api.socket.executeAsGM("requestEvent", { action: "createFolder" });
const noteData = await api.socket.executeAsGM("setNoteRevealed", {
    notedata: { flags: {} },
    visible: false,
});
```

Both actions require an active GM sender. The service uses the sender identity supplied by Foundry.

| Action            | Result                                                                                                                                                                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `requestEvent`    | Accepts `{ action: "createFolder" }` and requires a GM recipient. Returns serialized data for the requesting GM’s root journal folder. Sequential calls reuse that folder. Concurrent first-time requests can create duplicates.                                                                       |
| `setNoteRevealed` | With the `revealedNotes` setting enabled, returns note data with the requested reveal state (`true` or `false`). Persist the returned data through a Foundry document update to apply its permission checks. To save an existing pin’s reveal state in one call, use `api.notes.reveal(pin, visible)`. |

Native queries require an active service, an active recipient, JSON-compatible payloads and results, and the sender’s `QUERY_USER` permission. A call to `executeAsGM` also requires an active GM. The default timeout is ten seconds. A failed mutation requires an explicit retry. The socket unit tests simulate multiple clients. To verify transport compatibility with a Foundry release, exercise these actions in a licensed world with two connected clients.

### Positional compatibility

`api.socket.compat` accepts positional arguments and uses the same native transport and authorization.

```js
const compat = game.modules.get("pin-cushion").api.socket.compat;
const folderData = await compat.executeAsGM("requestEvent", { action: "createFolder" });
const noteData = await compat.executeAsGM("setNoteRevealed", { flags: {} }, false);
```

> [!IMPORTANT]
> **Migrating a macro from socketlib.** Replace the old socketlib instance with `api.socket.compat`. Pin Cushion handles delivery through Foundry’s native queries.

The adapter preserves sender context and `undefined` results. Native broadcasts return a settled result for each user. Compatibility broadcasts return after dispatch and log asynchronous handler failures.

Use `api.socket` as the canonical service. Where the Foundry module record permits it, `game.modules.get("pin-cushion").socket` also exposes the native service and `.socket.compat` exposes its positional adapter. If installing this alias would change the serialized manifest, Pin Cushion logs a warning. The manifest’s `socket` field remains boolean in `toObject(true)` and `toJSON()`.

Existing local macros can still call `api.requestEventArr`, `api.setNoteRevealedArr`, `api.setNoteRevealed` and `PinCushion.setNoteRevealed`. A local folder request returns the Foundry Folder document. A remote folder request returns its serialized data.

## Demonstrations

### GM view

![Run a reveal macro on the selected note](../images/gm/module-api.gif)

[Download the GM WebM](../videos/gm/module-api.webm)

### Player view

![See the selected landmark appear](../images/player/module-api.gif)

[Download the Player WebM](../videos/player/module-api.webm)
