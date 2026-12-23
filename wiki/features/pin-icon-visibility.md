# Pin frames, backgrounds and player icons

Foundry v14 draws a black frame around map icons, even when the image has transparent edges. To remove it, open **Configure Settings → Pin Cushion** as GM and set **Pin frame** to **Hidden**. To place the artwork directly on the map, also set **Pin background** to **Hidden**.

## Choose where the style applies

1. **World** — Configure Settings → Pin Cushion. A new world starts with the native frame and a hidden background.
2. **Scene** — Configure Scene → Pin Cushion → Icon. Choose **Use world setting** to keep following the world default.
3. **Pin** — Edit the note and expand **Pin Cushion → Icon** in the Appearance, Standard or Full profile. Choose **Use scene setting** to follow the scene again.

Each layer has its own **Foundry default**, **Hidden** and **Custom** choices. A pin can inherit its frame and use its own background. A custom frame has a color, width (1–10 pixels) and opacity (0–100%). A custom background has a color and opacity. Saving applies the result to everyone viewing the scene.

For example, hide frames in the world, choose a gold frame on a dark dungeon scene and give one quest marker a blue background. Changing the scene frame also updates that marker.

Existing pins with **Hide icon border** enabled keep their hidden frame. Pins with **Show Background ?** enabled keep the native background. Unchecked legacy boxes follow the inherited settings. A new mode takes precedence over a legacy checkbox.

The colored highlights for hovering and selection still work. GMs can control [Map Notes status borders](pin-status-borders.md) separately.

## Frame and background demonstrations

### GM view

![Hide the outline on Alder Bridge, then set a gold frame and a dark background](../images/gm/pin-frames.gif)

[Download the GM WebM](../videos/gm/pin-frames.webm)

### Player view

![Compare the native outline, a bare icon and a custom frame with and without a fill](../images/player/pin-frames.gif)

[Download the Player WebM](../videos/player/pin-frames.webm)

## Hide the icon for players

Turn on **Enable advanced pin controls** in **Configure Settings → Pin Cushion**. In the **Full** sheet under **Pin Cushion → Icon**, select **Hide icon for players (faded for GMs)**. Set **Label visibility** to **Always** to keep the label on the map. Eligible players can still use the pin. To hide the entire note, use [GM-only pin visibility](gm-only-pins.md).

## Demonstrations

### GM view

![Hide the player-facing icon and keep the label](../images/gm/pin-icon-visibility.gif)

[Download the GM WebM](../videos/gm/pin-icon-visibility.webm)

### Player view

![Find the visible label without the symbol](../images/player/pin-icon-visibility.gif)

[Download the Player WebM](../videos/player/pin-icon-visibility.webm)
