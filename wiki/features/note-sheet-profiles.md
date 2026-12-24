# Note sheet detail levels

As GM, choose **Configure Settings → Pin Cushion → Note sheet detail** for the world. To use a different editor on one map, open **Scene Configuration → Pin Cushion → Note sheet detail**, choose a level and save. Close and reopen the note sheet to see the new layout. **Use world setting** restores inheritance on the scene.

| Level              | When to use it                                                                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Essentials**     | Link a journal, set the public label and global visibility, and choose an icon or image and its color.                                        |
| **Appearance**     | Also adjust icon size, label font, text size, color, position and when the label appears.                                                     |
| **Standard**       | Give GMs **Visibility** for GM-only visibility and ordinary journal previews. Reveal controls appear when enabled for the world.              |
| **Full** (default) | Expose the native page selector, heading links, manual label offsets and all enabled pin controls, including overlays and scene destinations. |

## Edit a pin

In **Standard** and **Full**, use **Note** for Foundry's fields and **Pin Cushion** for the module's controls. The tabs share one draft. Switch between them freely and save once. Closing the sheet without saving discards the edits.

- **Icon** and **Label** control the pin's appearance. In Full, the native image, size and text fields remain on **Note**.
- **Visibility** groups audience controls and any available Tagger fields. Standard also puts the journal preview switch here.
- **Interactions** includes reference cards and, in Full, hover previews and scene navigation when available.
- **Presets** appears for GMs when the world enables presets.

The [live preview](pin-icon-visibility.md#live-pin-preview) stays visible as you switch tabs or scroll. Wide sheets show it on the right. Narrow sheets put a smaller preview above the fields. Appearance keeps its compact sections and the preview. Essentials keeps a single page without a preview.

![The Note tab with the shared pin and tooltip preview on the right](../images/gm/note-editor.png)

[See the narrow layout](../images/gm/note-narrow.png) · [See the Pin Cushion tab](../images/gm/pin-live-preview.png)

GMs can use [Pin presets](pin-presets.md) in **Appearance**, **Standard** and **Full**. Applying a preset can change style settings hidden by the current profile.

Every profile includes the searchable [journal and page picker](relink-journal-pins.md). Switching profiles changes the editor. Previously saved options continue to affect the map. Players who can edit a note get appearance controls. GM sharing and management controls require a GM account.

> [!IMPORTANT]
> **[Tagger](https://github.com/fantasycalendar/FoundryVTT-Tagger) is optional.** With Tagger 1.6.0+ active, GMs using the **Full** profile also get Tagger’s editor in the note sheet. [Tag a pin and filter the map](pin-categories.md)

## Demonstrations

### GM view

![Compare the Full editor with the Essentials layout on the same scene](../images/gm/note-sheet-profiles.gif)

[Download the GM WebM](../videos/gm/note-sheet-profiles.webm)

### Player view

![Use the saved pin with its existing appearance and journal](../images/player/note-sheet-profiles.gif)

[Download the Player WebM](../videos/player/note-sheet-profiles.webm)
