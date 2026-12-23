# Scene styles and portable presets

A GM can set world defaults in **Configure Settings → Pin Cushion**, adapt one map under **Configure Scene → Pin Cushion**, and customize individual notes. Changing a parent updates the pins that follow it. Their documents stay untouched.

**Enable scene and pin presets** is on by default in the Pin Cushion module settings. Turning it off hides the scene and [pin preset tools](pin-presets.md) for the world. You can still edit individual settings and their inheritance. Turn the option back on to use your saved presets again.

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

## Share a style with another Foundry server

1. Choose a saved preset or **Current draft**, then click **Export JSON**. The exporter resolves inherited visual values at that point. The library entry stays local.
2. In the other world, open **Configure Scene → Pin Cushion → Import JSON**. Select the file, preview it, choose a local name and save. A name conflict requires confirmation.
3. Select the imported preset, click **Apply**, review the scene draft and save. Individual pin overrides still win.

Version 2 includes relative paths for the default image of new pins and the alternative player icon. It also carries the player icon switch. The destination world must have the [player icon feature](player-pin-icons.md) enabled to show that icon. The JSON contains references to the images. Copy the files separately if the other server lacks them. The preview lists unavailable paths and the destination keeps its corresponding icons. Apply the saved preset again after installing any missing files.

Paths must be relative to Foundry's data directory, such as `icons/svg/book.svg`. Review the paths before sharing, since a directory name can identify the source world. External URLs, absolute paths and paths with query strings are excluded from export. The file also omits the local preset name, document IDs, user lists, journal content, permissions, new-pin size, sheet profile and drag lock. A missing font leaves the destination font unchanged.

The importer checks the format, version, fields, ranges and types before saving. Unsupported files or files larger than 32 KiB leave the library and scene unchanged. Version 1 files still apply their original visual fields and leave the additional options untouched.

## Distance and zoom

The exporter preserves token distance and minimum and maximum zoom values, including explicit zeroes. A zero clears the corresponding limit. Distance uses the destination scene's units and requires a grid and advanced pin controls. Check the scale if the maps use different units. Zoom limits take effect when [pin zoom](pin-zoom.md) is enabled on the scene.

Scene files also carry the zoom switch, minimum and maximum icon scale, zoom range and HUD scale. A pin file can change its own limits without changing these settings for the entire map.

## Examples

You can also import these scene styles on a single note using [Pin presets](pin-presets.md). The other pins on the scene keep their current styles.

Download [World map](../presets/world-map.json), [Dungeon](../presets/dungeon.json) or [City](../presets/city.json) and import the JSON file. The world map uses dark lettering on light maps, the dungeon uses a compact gray frame, and the city highlights locations in gold.

## Demonstrations

### Restore inheritance

#### GM view

![Link the bridge label color back to the scene and change the scene default](../images/gm/style-inheritance.gif)

[Download the GM WebM](../videos/gm/style-inheritance.webm)

#### Player view

![Watch the bridge keep its own color until the GM restores inheritance](../images/player/style-inheritance.gif)

[Download the Player WebM](../videos/player/style-inheritance.webm)

### Scene presets

#### GM view

![Import City, save it as Riverford Gold and export the applied scene style](../images/gm/scene-presets.gif)

[Download the GM WebM](../videos/gm/scene-presets.webm)

#### Player view

![Watch the City, Dungeon and World Map styles change while the Toll House keeps its blue frame](../images/player/scene-presets.gif)

[Download the Player WebM](../videos/player/scene-presets.webm)
