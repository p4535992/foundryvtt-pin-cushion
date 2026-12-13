# Curved, stretched and rotated text pins

First enable [text-only map pins](text-only-pins.md) for the world and turn on **Display the label instead of an icon** on the note. In the **Full** sheet, expand **Pin Cushion → Label**.

1. Set **Text span** in scene pixels. A value of **0** uses the natural width. Try **300** for a river name that should stretch across several squares.
2. Set **Curve depth**. Positive values bend the text downwards and negative values bend it upwards. The middle of the curve stays at the note position.
3. Adjust **Text rotation** in degrees to align the label with the map. Watch the canvas while changing these values, then save. The clickable area follows the lettering.

To return to straight, unstretched text, set span, depth and rotation to **0**.

## Demonstrations

### GM view

![Bend and rotate the bridge label](../images/gm/curved-text-pins.gif)

[Download the GM WebM](../videos/gm/curved-text-pins.webm)

### Player view

![See the lettering follow the shape of the crossing](../images/player/curved-text-pins.gif)

[Download the Player WebM](../videos/player/curved-text-pins.webm)
