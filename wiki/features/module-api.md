# Macro API and native Foundry communication

Once the world is ready, a Foundry Script macro can access Pin Cushion through `game.modules.get("pin-cushion").api`.

## Reveal one selected map note

As GM, enable the world’s [reveal-state setting](revealed-notes.md), switch to **Map Notes** and select exactly one note. Run this Script macro to reveal it.

```js
const api = game.modules.get("pin-cushion")?.api;
const selected = canvas.notes.controlled;
if (!api || !game.user.isGM || selected.length !== 1) {
    return ui.notifications.warn("Select one map note as GM with Pin Cushion active.");
}
if (!game.settings.get("pin-cushion", "revealedNotes")) {
    return ui.notifications.warn("Enable the revealed state on scene Notes first.");
}

const changes = await api.setNoteRevealed({}, true);
await selected[0].document.update(changes);
```

Pass `false` to mark the pin unrevealed. The helper prepares the reveal flags. The document update saves them. The viewer’s other visibility checks and journal ownership still apply.

## Open existing module tools

A GM macro can call `api.journalTools.showLinkedPins(journal)` with a world JournalEntry document to open the [linked pins list](linked-map-pins.md), or `api.sceneNavigation.createSceneNotes(scene.id)` to [create or reuse the scene journal](scene-journals.md) when scene navigation is available.

For supported remote GM actions, use `api.socket.executeAsGM` with Foundry’s native queries. The socket guide lists action names, payloads, returned values and the positional adapter for existing macros. [Native socket API](../socket-api.md)

## Demonstrations

### GM view

![Run a reveal macro on the selected note](../images/gm/module-api.gif)

[Download the GM WebM](../videos/gm/module-api.webm)

### Player view

![See the selected landmark appear](../images/player/module-api.gif)

[Download the Player WebM](../videos/player/module-api.webm)
