# Scene styles and portable presets

A GM can set world defaults in **Configure Settings → Pin Cushion**, adapt one map under **Configure Scene → Pin Cushion**, and customize individual notes. Changing a parent updates the pins that follow it. Their documents stay untouched.

## Follow or override a style

A linked chain follows the parent. Editing a field breaks that link. Click the broken chain to restore inheritance, or click a linked chain to keep its current value through later changes to the parent. Some selectors have a **Use scene setting** or **Use world setting** option instead. **Use scene style** on a note resets the appearance controls available in that profile. Use **Full** to reach every group.

Existing native font, size, anchor, text color and image tint values that differ from Foundry defaults are treated as individual choices. Foundry stores default values even for untouched fields, so an older pin using a default value follows its scene until you pin that value explicitly.

| Setting          | What to expect                                                                                                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Icon and text    | Choose the tint, font, size, position, color and label visibility. [Frame and background](pin-icon-visibility.md) can follow different defaults.                                                               |
| Label effects    | Enable [label effects](label-effects.md) in the world to display custom outlines and shadows.                                                                                                                  |
| Hover preview    | Choose placement, theme, title and description visibility. The length limit applies to text snippets. Personal delay and pointer preferences still apply.                                                      |
| Overlay          | Configure the appearance of an enabled overlay. Its journal, image, HTML, access and enabled state belong to the pin.                                                                                          |
| Local visibility | Zoom thresholds require scene pin zoom. Distance uses the scene grid and requires advanced pin controls. An explicit zero clears the corresponding limit. Alternative player images require the world feature. |

## Keep a preset in this world

1. Edit the scene defaults. Choose **Save preset** and give the draft a name. The world library is saved independently of the scene.
2. Select the preset on another scene and click **Apply**. Review the values. Local presets include new-pin artwork, sheet profile, drag lock, zoom, range and player icon settings. Values left inherited continue following the current world.
3. Save the scene to commit the draft or close it to discard the changes. Applying a preset copies its settings. Editing or deleting a saved preset later leaves existing scenes alone.

**World defaults** clears scene overrides in the draft, including local defaults for new pins and visibility limits. Review the draft before saving.

## Share a visual style with another Foundry server

1. Choose a saved preset or **Current draft**, then click **Export JSON**. The exporter resolves inherited visual values at that point. The library entry stays local.
2. In the other world, open **Configure Scene → Pin Cushion → Import JSON**. Select the file, preview it, choose a local name and save. A name conflict requires confirmation.
3. Select the imported preset, click **Apply**, review the scene draft and save. Local options on the destination scene stay in place. Individual pin overrides still win.

The file contains the format identifier, version and a fixed set of visual fields. It omits the local name, document IDs, players, journal content, permissions, paths, player artwork, new-pin defaults, sheet profile, drag lock, visibility distance and zoom limits. A missing font leaves the destination font unchanged. Feature switches and automatic label scaling follow the destination world.

The importer checks the format, version, fields, ranges and types before saving. Unsupported files or files larger than 32 KiB leave the library and scene unchanged.

## Examples

Download [World map](../presets/world-map.json), [Dungeon](../presets/dungeon.json) or [City](../presets/city.json) and import the JSON file. The world map uses dark lettering on light maps, the dungeon uses a compact gray frame, and the city highlights locations in gold.
