# Preview delay, visibility and dismissal controls

1. In **Configure Settings → Pin Cushion**, the GM can turn on **Enable Tooltip By Default** for inherited journal previews and set **Preview Delay** in milliseconds. The initial delay is **500 ms**.
2. For one map, choose **Scene Configuration → Pin Cushion → Hover preview → Journal preview** and select **Use world setting**, **Show** or **Hide**. To override that choice on one pin, use **Journal preview** in its **Pin Cushion → Interactions → Hover preview** section.
3. To change only your waiting time, set **My journal preview delay** in the module settings. Choose **0** to follow the world delay again.

After a journal preview opens, you have **300 ms** to move from the pin onto it. It stays open while hovered or focused. Enable force removal on a pin if its preview should close as soon as the pointer leaves. A saved follow-mouse preview also closes immediately. [Custom overlays](rich-overlays.md) use the opening delay but have their own dismissal delay.

## Demonstrations

### GM view

![Choose and test a personal hover delay](../images/gm/preview-timing.gif)

[Download the GM WebM](../videos/gm/preview-timing.webm)

### Player view

![Wait for the preview using the player’s own delay](../images/player/preview-timing.gif)

[Download the Player WebM](../videos/player/preview-timing.webm)
