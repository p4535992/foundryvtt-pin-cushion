# Using map pins on the Token and Map Notes layers

Use **Tokens** to run the encounter and interact with visible locations. Use **Map Notes** when precise placement matters or a token covers the note.

## On the Token layer

Choose the **Select** tool. If the pins are hidden, press **Shift + N** or use Foundry’s **Toggle Notes Display** button on the Map Notes toolbar. This changes your own display. Each player’s permissions and visibility rules still apply. [Show or hide map notes](note-display.md)

**Foundry v14** lets you double-left-click a visible pin to open its linked journal entry or page. Players normally need Observer access to read it. Limited access is enough to open a linked image page. [Foundry’s Map Notes guide](https://foundryvtt.com/article/map-notes/)

**Pin Cushion** adds these actions while you stay on the Token layer.

If a visible pin overlaps a token, clicking the shared area selects the token when you have permission to control it. You can still click any part of the pin outside the token. If the entire pin lies inside the token, switch to **Map Notes** to use it. This also applies to text-only pins.

| What you want to do      | How to do it                                                                                                                                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Read a preview           | Hover over the pin. If previews are enabled, Pin Cushion shows the journal content available to you. [Journal previews](journal-previews.md)                                                                                                            |
| Move a pin               | As a GM or assistant GM, click and drag the pin. The world setting **Enable drag note on token layer if GM** is on by default. If the scene locks dragging on other layers, move the pin on the Map Notes layer. [GM pin dragging](gm-note-dragging.md) |
| Edit a pin               | Point at a pin you can edit and press **Alt + Shift + N** to open its configuration. [Keyboard shortcuts](note-shortcuts.md)                                                                                                                            |
| Hide a pin from players  | As a GM or assistant GM, point at the pin and press **Alt + Shift + G**. Press it again to restore the pin’s usual visibility rules. [GM-only pins](gm-only-pins.md)                                                                                    |
| Travel to a linked scene | Right-click the scene pin. GMs and assistants can click the route icon to open **Pin Scene Navigation**. Players with Observer access to a destination can click **Go to Scene**. [Scene navigation](scene-navigation.md)                               |

## On the Map Notes layer

Switch to **Map Notes** to place new pins or work with existing ones. This layer shows the pins you can see even when your personal **Toggle Notes Display** is off.

- **Check access before editing.** GMs and assistant GMs can hover over a pin to see [player permissions](pin-status-borders.md#check-player-access). Players keep the configured hover preview.
- **Place a note with Foundry.** Choose **Create Map Note** and click an empty spot. To pin an existing journal entry or page, drag it from the journal onto the map.
- **Create a pin and a journal together with Pin Cushion.** With **Select Notes** active, double-left-click an empty spot. This requires permission to create both map notes and journal entries. [Pin creation](pin-creation.md)
- **Edit or move an existing note with Foundry.** With **Select Notes** active, double-right-click the pin to configure it, or drag an unlocked pin to reposition it. Both actions require permission to edit the note.
- **Use a selected pin with Pin Cushion.** Select one pin and move the pointer over empty canvas. The edit and GM-only shortcuts now act on that selection. On the Token layer, point at the pin when using either shortcut. [Keyboard shortcuts](note-shortcuts.md)

## Demonstrations

### GM view

![Open the journal while working on Tokens](../images/gm/token-layer-integration.gif)

[Download the GM WebM](../videos/gm/token-layer-integration.webm)

### Player view

![Use a journal pin from the Token layer](../images/player/token-layer-integration.gif)

[Download the Player WebM](../videos/player/token-layer-integration.webm)
