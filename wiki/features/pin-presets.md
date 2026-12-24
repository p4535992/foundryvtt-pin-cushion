# Pin presets

As GM, open an editable map note. In [Standard or Full](note-sheet-profiles.md), choose **Pin Cushion → Presets**. In Appearance, expand **Pin presets**. Essentials omits the panel.

**Configure Settings → Pin Cushion → Enable scene and pin presets** is on by default. Turn it off to hide the preset panels on notes, scenes and the Note Palette, including copy, paste and JSON transfer. Saved presets and applied styles stay in place.

## Match another note

1. Open the source note and click **Copy style**. You can copy unsaved edits. Check **Include the icon when copying, saving or exporting** first if you also want the same image or Font Awesome symbol.
2. Open the destination note and click **Paste style**. The copy keeps the visual values in effect on the source scene. It lasts until you copy another style or reload Foundry.
3. Review the draft and save the note, or close the sheet to discard the changes.

Styles include the icon size, tint, proportions, [frame shape, padding, click area](pin-icon-visibility.md#shape-and-click-area), background, label appearance, offsets, text effects, hover preview and overlay appearance. They can also carry a separate player icon, token distance and zoom limits. The destination keeps its text, coordinates, journal links, private notes, overlay content, GM-only setting and player access list. Applying a style can update fields hidden by a compact profile. Use **Full** to inspect them.

## Reuse a style in this world

Click **Save preset** and name the current draft. On another note, select the preset and click **Apply**. Review the values, confirm and save the note. Inherited fields keep following the destination scene and world. For example, save a custom frame with the label color linked to the scene. The same preset can then use white labels on a dungeon map and dark labels on a city map.

With [Live pin preview](pin-icon-visibility.md#live-pin-preview) enabled, save, import and apply dialogs show the proposed style. Use **Original** to compare it with the current draft. For a selection in the Note Palette, the preview shows the chosen groups on the first selected note. Other notes keep their own unselected settings.

Saving or deleting a preset changes the world's pin library immediately. Existing notes keep the styles already applied to them.

## Include public content and links

1. On the source note choose **Current draft** and check **Include public content and links when saving or exporting the draft**. Click **Save preset** for this world or **Export JSON** for a different server. Exporting a saved preset uses its saved contents. Look for **(Content)** after its name.
2. On the destination note, import the JSON or choose a saved preset. Review the resolved names and any missing references. Saving the preset adds it to the world library and leaves the note unchanged.
3. Click **Apply** and check **Also apply available content and links**. Leave it unchecked to apply just the style. Save the note to commit the draft.

**Use only public text.** Anyone in the world can read the stored preset data. Review the ordinary label and custom description even on pins hidden from players. GM labels, GM-only overlays, access rules, user lists and ownership settings stay out of presets.

Version 3 adds the explicit map label, custom preview description, preview image or page illustration, active public overlay text and image, linked journal, page, heading and destination scene when set. The file carries document IDs and relative image paths. You supply the actual documents and image files in the destination world. Text supports simple formatting such as paragraphs, bold, italics and lists. Remove embedded media, secrets, macros, inline rolls and HTML attributes before exporting.

For example, importing a tower pin can bring over its description even if its journal page is missing. The preview lists the unresolved reference and the note keeps its existing journal link. An unavailable link inside a description or overlay, such as `@UUID[JournalEntry.…]`, leaves that text field unchanged. After restoring the original IDs, apply the saved preset again. If IDs differ, use the note’s journal picker to choose the local page. Pin Cushion never matches documents by name.

Copy and paste, the palette and mass edits transfer only style. Scene presets keep their own format.

## Style several notes at once

1. As GM, save a preset or copy a style on a source note. Close its sheet before selecting the destination notes.
2. Switch to **Map Notes → Select**. Drag a rectangle around the notes or hold **Shift** while clicking each icon. Open the **Palette** tool and expand **Pin presets**.
3. Choose the groups to change. Icon and frame, label, text effects, previews and overlays are selected by default. Select [Reference cards](reference-cards.md) to change how pins open, **Images and player icons** to replace artwork or **Distance and zoom** to change visibility limits.
4. Choose a saved preset and click **Apply preset**, or click **Paste style** to use the current copy. **Use scene style** restores the selected fields that can inherit. The note's own image, size and manual offsets stay in place when resetting.
5. Check the count and groups, then confirm. The palette updates the selection immediately in a single batch. Cancel to leave all notes unchanged.

The palette checks the selection again before saving. If you have pending changes in Foundry's own controls, apply or reset them first. Deselect locked notes before retrying. Notes outside the selection, note text, coordinates, journal links, private content and player access lists stay unchanged.

### Using Baileywiki Mass Edit

The palette works independently of [Baileywiki Mass Edit](https://foundryvtt.com/packages/multi-token-edit). With that module enabled, **Shift + E** opens its own editor. Review its field checkboxes and use **Apply on Current Scene**. In compact profiles Mass Edit only submits fields available on its form. Use the native **Palette → Pin presets** panel to include settings hidden by the current profile.

## Share a style between worlds

1. Select **Current draft** or a saved preset and click **Export JSON**. Inherited values are resolved using the current scene. The local preset keeps its links.
2. Open **Pin presets** on a note in the other world. Choose **Import JSON**, select the file, review the values and save it under a local name.
3. Click **Apply**, confirm and save the destination note. If a font is unavailable, the destination keeps its current font.

Style-only version 2 files can carry a Font Awesome symbol or the relative path of the primary image. The primary icon checkbox is independent of the alternative player icon. The exporter includes the player icon setting and its relative path when configured. These files omit document IDs and note content. To include them, see [Include public content and links](#include-public-content-and-links).

The importer checks image paths during preview and again when you apply the preset. If a file is missing, the warning lists its path. The note keeps the corresponding icon and the remaining settings still apply. Install the file at the same path and apply the saved preset again to use it.

The importer accepts pin styles and [scene style files](scene-presets.md#examples) up to 32 KiB, including version 1. When you import a scene style on a note, the scene's default image for new pins can become the note's icon. The map's zoom configuration, the note's icon size and label offsets stay unchanged. [Distance and zoom limits](scene-presets.md#distance-and-zoom) apply to the individual pin.

## Demonstrations

### Copy a style and save a preset

#### GM view

![Copy the bridge style to the Toll House and save it as Gold landmarks](../images/gm/pin-presets.gif)

[Download the GM WebM](../videos/gm/pin-presets.webm)

#### Player view

![Compare two matching pins that still open different journal pages](../images/player/pin-presets.gif)

[Download the Player WebM](../videos/player/pin-presets.webm)

### Transfer public content

#### GM view

![Export a night crossing notice and import it where the linked page is missing](../images/gm/pin-preset-content.gif)

[Download the GM WebM](../videos/gm/pin-preset-content.webm)

#### Player view

![Read the imported notice and open the local Alder Bridge page from its card](../images/player/pin-preset-content.gif)

[Download the Player WebM](../videos/player/pin-preset-content.webm)

### Style a selection

#### GM view

![Use the Foundry v14 Note Palette to apply Gold landmarks to two selected pins](../images/gm/bulk-pin-styles.gif)

[Download the GM WebM](../videos/gm/bulk-pin-styles.webm)

#### Player view

![See the bridge and watchtower change together while the Toll House stays the same](../images/player/bulk-pin-styles.gif)

[Download the Player WebM](../videos/player/bulk-pin-styles.webm)
