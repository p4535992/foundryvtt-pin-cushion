# Pin frames, backgrounds and player icons

Foundry draws a black frame around map icons, even when the image has transparent edges. To remove it, open **Configure Settings → Pin Cushion** as GM and set **Pin frame** to **Hidden**. To place the artwork directly on the map, also set **Pin background** to **Hidden**.

## Choose where the style applies

1. **World** — Configure Settings → Pin Cushion. A new world starts with the native frame and a hidden background.
2. **Scene** — Configure Scene → Pin Cushion → Icon. Choose **Use world setting** to keep following the world default.
3. **Pin** — Edit the note and open **Pin Cushion → Icon** in the Appearance, Standard or Full profile. Choose **Use scene setting** to follow the scene again.

Each layer has its own **Foundry default**, **Hidden** and **Custom** choices. A pin can inherit its frame and use its own background. A custom frame has a color, width (1–10 pixels) and opacity (0–100%). A custom background has a color and opacity. Saving applies the result to everyone viewing the scene.

For example, hide frames in the world, choose a gold frame on a dark dungeon scene and give one quest marker a blue background. Changing the scene frame also updates that marker.

Existing pins with **Hide icon border** enabled keep their hidden frame. Pins with **Show Background ?** enabled keep the native background. Unchecked legacy boxes follow the inherited settings. A new mode takes precedence over a legacy checkbox.

The colored highlights for hovering and selection still work. GMs can control [Map Notes status borders](pin-status-borders.md) separately.

## Shape and click area

On the **Token** layer, the frame is part of the pin's appearance for everyone who can see it. Choose **Custom** under **Pin frame**, then set **Frame shape** and **Frame padding (px)**. Choose a rounded rectangle, square, circle, flat-topped or pointed hexagon, diamond or ellipse. The background follows the shape. Padding adds up to 100 scene pixels around the artwork without resizing or masking it. On a square image with opaque corners, increase the padding until the corners clear a circular frame.

Choose **Click area** independently at world, scene or pin level.

| Choice                  | Where clicks and hover work                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| Native                  | The original icon target, even if the frame extends beyond it. This is the default.      |
| Match frame             | Anywhere inside the frame, including its stroke.                                         |
| Frame with extra margin | The same target plus up to 100 extra pixels. This leaves the drawing and label in place. |

For a 40 px pin, try a circle with 10 px of padding and a 2 px stroke. Its outer diameter is 62 px. An 8 px extra click margin gives you a 78 px target. The image stays 40 px wide.

An interactive token under the pointer still takes priority on the Token layer. Text-only notes keep their text-shaped targets. On **Map Notes**, the GM's [status border](pin-status-borders.md) remains a separate rectangle around the visible pin. Its color and pattern describe the note's status. An extra click margin leaves that rectangle unchanged.

![Choose a square, circle or hexagon, then show the extra click margin in blue](../images/gm/pin-frame-shapes.gif)

[Download the GM WebM](../videos/gm/pin-frame-shapes.webm) · [Inspect the frame and click area at full size](../images/gm/pin-frame-shapes.png)

![Player view of the same icon with a square, a circle and both hexagon orientations](../images/player/pin-frame-shapes.gif)

[Download the Player WebM](../videos/player/pin-frame-shapes.webm)

## Live pin preview

**Configure Settings → Pin Cushion → Live pin preview** is on by default and works independently of presets. World and scene settings use a sample pin. In Appearance, Standard and Full, the preview of the current note stays visible alongside the fields or above them on narrow sheets. Switching tabs preserves your chosen viewer and zoom. Essentials omits the widget.

- Switch between GM, a generic player and a named player. Choose a named player to check their access to linked content and the pin's player list.
- Use **Original** to compare the draft with the starting values. **Show click area** marks the target in blue. Move over the pin, click it or use **Simulate hover** to check interaction feedback.
- Use the zoom slider and, for a player with a distance limit on a gridded map, enter a simulated token distance. Large previews scale down to fit. In world settings, scene settings and preset dialogs, choose **Expand** for these controls.

On a note sheet, **Tooltip preview** below the pin shows the Token layer journal preview or overlay as you edit. Select **GM** or a named player to check the content for that viewer. The generic player view prompts you to choose an account. The [GM access table](pin-status-borders.md#check-player-access) appears only when hovering over a pin on Map Notes.

The simulation uses basic formatting and local images. Links and dice rolls stay inactive. World, scene and preset previews use sample content. Fog, vision and personal filters depend on the actual canvas. Save the form to apply your edits.

![Compare the edited pin with the original and check the tooltip below the pin](../images/gm/pin-live-preview.gif)

[Download the GM WebM](../videos/gm/pin-live-preview.webm) · [Inspect the pin and tooltip at full size](../images/gm/pin-live-preview.png)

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
