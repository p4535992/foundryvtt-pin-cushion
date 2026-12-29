# Changelog

## [Unreleased]

## [14.0.5] - 2026-12-29

### Fixed

- Journal previews stay open when the world clock advances. You can keep reading with Shadowdark's **Realtime Light Tracking** enabled, with or without Tagger ([#127](https://github.com/p4535992/foundryvtt-pin-cushion/issues/127)).

## [14.0.4] - 2026-12-24

### Added

- Choose a [frame shape and click area](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.4/wiki/features/pin-icon-visibility.md#shape-and-click-area) for the world, a scene or a single pin. Add space around the artwork without resizing it. Keep the original click area, match the frame or add an extra margin. GM status borders stay independent.
- Use the [live pin preview](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.4/wiki/features/pin-icon-visibility.md#live-pin-preview) to compare edits with the original, highlight the click area and simulate zoom or token distance. On a note sheet, choose a player to check their view of the pin and its Token layer tooltip before saving.
- GMs and assistant GMs can hover over a pin on **Map Notes** to [check player access](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.4/wiki/features/pin-status-borders.md#check-player-access). The table shows who can see the marker, open it with a double-click and read the linked journal or page. It includes offline players.

### Changed

- The **Standard** and **Full** [note editors](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.4/wiki/features/note-sheet-profiles.md#edit-a-pin) now separate Foundry fields and Pin Cushion controls into two tabs. Both share one draft and save together. The preview stays on the right or moves above the fields on narrow sheets.
- Pin and scene presets, bulk styling and the [JavaScript API](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.4/wiki/api/api.md) support the new frame and click area settings.

## [14.0.3] - 2026-12-24

### Added

- Open [journal reference cards](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.3/wiki/features/reference-cards.md) from pins, pages and headings. Compare sections side by side, restore cards per scene and share them with players who can read the page. Cards can open the original page in Monk’s Enhanced Journal or Simple Quest.
- Hide or customize [pin frames and backgrounds](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.3/wiki/features/pin-icon-visibility.md) independently for the world, a scene or a single pin. Choose colors, opacity and frame width. Existing visibility choices, hover highlights, selection and GM status borders are preserved. [#126](https://github.com/p4535992/foundryvtt-pin-cushion/issues/126)
- Set [world and scene defaults](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.3/wiki/features/scene-presets.md) for icon tint, labels, previews, overlays and visibility limits. Override individual settings on a pin or restore inheritance.
- Save named scene and [pin presets](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.3/wiki/features/pin-presets.md), copy styles between notes and exchange JSON files across worlds. The **Appearance**, **Standard** and **Full** note sheets include these tools. GMs can turn off **Enable scene and pin presets** without losing saved presets or applied styles. It is on by default.
- Use the Foundry v14 Note Palette to [style several notes at once](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.3/wiki/features/pin-presets.md#style-several-notes-at-once). Choose which groups to apply, paste or reset to scene defaults and confirm the selection count.
- Export relative image paths, alternative player icons, distance and zoom limits. Pin presets can also include [public content and document links](https://github.com/p4535992/foundryvtt-pin-cushion/blob/14.0.3/wiki/features/pin-presets.md#include-public-content-and-links). Review missing images and references before applying a preset. Unavailable resources leave the corresponding fields unchanged. Version 1 files still work.

### Fixed

- Baileywiki Mass Edit now leaves inherited tint, font size and text color unchecked when opening the editor. Applying a preset selects the corresponding image fields.

## [14.0.2] - 2026-12-19

### Fixed

- Package only runtime files from `src/` and compiled packs. Keep the wiki, tests and repository documents out of the module ZIP.

## [14.0.1] - 2026-12-13

### Added

- **Map Pin Presets** includes one system-independent compendium scene with 192 ready-to-link notes. Eight category panels organize 48 Font Awesome icons. Each icon comes in Small (32 px), Medium (Foundry’s default of 40 px), Large (64 px) and Huge (96 px). Each variant carries its category for use with Tagger.
- Copy a preset to another scene and drop a journal or page onto it. The preset adopts the linked title and keeps its icon, color, size and category. A label you have already edited stays on the pin.
- GMs and assistant GMs can read a pin’s link and player visibility from its border on the Map Notes layer. The border color identifies the link. Solid, double and dashed lines indicate all players, limited access and hidden pins. **Show pin status borders** is enabled by default for the world. Each GM can also hide their own borders from the toolbar legend.
- Added Italian localization for the Pin Cushion interface.

## [14.0.0] - 2026-12-13

### Added

- Search the journal folder tree from an existing pin, or drop a journal entry, page or heading onto the pin to change its link. GMs can find a journal's pins across scenes.
- Create text-only pins with curved or rotated labels and clickable text. Choose from Foundry's bundled Font Awesome icons, tint a glyph, and add an outline or shadow to a label (#25).
- Choose the level of detail on the note sheet for the world or for one scene. Set scene defaults for new pin icons, sizes, label visibility, scaling and previews, then override them on individual pins.
- Link a pin to another scene and let players travel there when they have access. Beneos Point of Interest Teleporter handles navigation when enabled. Pin Cushion handles it independently otherwise.
- Filter map pins by Tagger category and hide pins under Simple Fog when the respective optional modules are active.
- Configure previews and overlays for individual players or just the GM. Preview a linked journal section, choose an illustration from the page, or use the pin label as the preview title.
- Show journal thumbnails in compendiums (#103). GMs can also preview a journal split by heading or combine journals in a folder while retaining page permissions.
- Create and edit pins from JavaScript, including batches on a scene the GM is not viewing. The API guide includes examples for linked journals, scene defaults and native Foundry queries.

### Changed

- Pin Cushion requires Foundry VTT v14 and libWrapper. Native Foundry queries handle networking. Modules that use positional socket calls can use `api.socket.compat`.
- Journal previews use Foundry's native rendering and retain saved palettes, twelve placement choices and mouse positioning. Users can choose their own hover delay and preview anchor.
- Note sheets group related controls and provide inline help. Label presets and arrow controls support fine adjustments while preserving existing offsets. Foundry manages each user's map-note visibility at startup.
- The six bundled translations group settings under `Settings`. The obsolete About template and its labels have been removed.
- The build uses a locked npm toolchain and produces a versioned manifest and ZIP from an isolated production build.

### Fixed

- Align labels to the visible edges of stretched icons (#99). Apply scene and pin outline overrides, including zero width (#124).
- Respect page permissions and remove unrevealed secrets from player previews. Use the linked journal title by default and keep enriched links readable with PF2e Dorako UI (#94, #106).
- Apply the GM's preview size defaults to player clients, including scene and pin overrides (#118). Keep long interactive previews clear of the pin so it still opens on double-click.
- Give overlapping tokens priority on the Token layer while keeping exposed pins clickable (#122). GMs can drag unlocked pins from that layer and save their new positions.
- Preserve linked headings, player defaults, label offsets and reveal tints when editing notes. Canceling a note configuration discards draft changes.

## Previous versions

### 13.0.0-13.0.1-13.0.2 [BETA]

- V13 update ty to @bb46003 and the PR https://github.com/p4535992/foundryvtt-pin-cushion/pull/111
- V13 update ty to @bb46003 and the PR https://github.com/p4535992/foundryvtt-pin-cushion/pull/113
- V13 update ty to @bb46003 and the PR https://github.com/p4535992/foundryvtt-pin-cushion/pull/115

### 12.0.3

- Bug fix: https://github.com/p4535992/foundryvtt-pin-cushion/issues/104

### 12.0.2

- Try to rework/repatch https://github.com/p4535992/foundryvtt-pin-cushion/issues/99
- Add a trick settings for do a better vertical alignment when ratio is !=1. Need some more expert than me for avoid this...

### 12.0.1

- Try to rework/repatch https://github.com/p4535992/foundryvtt-pin-cushion/issues/99

### 12.0.0 [BETA]

- Fix: #100 ty to @LeRatierBretonnien
- Fix: #97 ty to @LeRatierBretonnien
- Fix: #93 ty to @LeRatierBretonnien

### 1.10.5

- Add patch for v12: https://github.com/p4535992/foundryvtt-pin-cushion/pull/98

### 1.10.4

- Update manifest for v12

### 1.10.0-1-2-3 [BREAKING CHANGES]

- Try something new, but without success

### 1.9.11

- Bug fix: https://github.com/p4535992/foundryvtt-pin-cushion/issues/89
- Add feature: https://github.com/p4535992/foundryvtt-pin-cushion/issues/90

### 1.9.10

- Add a trick settings for do a better center alignment when ratio is !=1. Need some more expert than me for avoid this...

### 1.9.9

- Made module settings "Auto scale text nameplates of the note" by default false for bad feedback

### 1.9.8

- Update setting "specificFolder" with default empty voice

### 1.9.7

- Fix deprecation

### 1.9.6

- Update html template
- Bug fix "as possible": https://github.com/p4535992/foundryvtt-pin-cushion/issues/85
- New Feature: Journal Directory Pages

### 1.9.4-5

- BUg fixing
- Fast fix wrapper to wrapped

### 1.9.3

- Bug fix: https://github.com/p4535992/foundryvtt-pin-cushion/issues/66
- Bug fix: https://github.com/p4535992/foundryvtt-pin-cushion/issues/52

### 1.9.2

- Removed old setting for "one click creation" because is supported now on v11
- Add new setting 'Default image icon for on creation of a note' for set a default image when creating a note on the canvas
- Bug fix: https://github.com/p4535992/foundryvtt-pin-cushion/issues/76
- Add new feature: Auto scale text nameplates of the note (by default is true)
- Add new feature: Drag not on token layer if you are a GM

### 1.9.0-1

- Update to v11

### 1.8.37

- Some little update

### 1.8.3-36

- Bug fix : https://github.com/p4535992/foundryvtt-pin-cushion/issues/73

### 1.8.34

- Removed \_canControl check.

### 1.8.33

- Bug fix: https://github.com/p4535992/foundryvtt-pin-cushion/issues/72
- Bug fix: https://github.com/p4535992/foundryvtt-pin-cushion/issues/67
- Add feature suggested from https://github.com/foundryvtt/foundryvtt/issues/8770
- Check for: https://github.com/p4535992/foundryvtt-pin-cushion/issues/66
- Add feature: https://github.com/p4535992/foundryvtt-pin-cushion/issues/60
- Add embedded integration from https://github.com/aMediocreDad/jal for try to solve issue https://github.com/p4535992/foundryvtt-pin-cushion/issues/64
- Bug fix: https://github.com/p4535992/foundryvtt-pin-cushion/issues/69 added "Page Section" field

### 1.8.32

-Update labels

### 1.8.31

- Update languages
- Fix some Player Views issue (ty to @aquavitae)

### 1.8.30

- Update japanese language

### 1.8.29

- Rollback to 1.8.27

### 1.8.28

- Little update

### 1.8.27

- Little update

### 1.8.26

- Add module setting "Enable tooltip by default"

### 1.8.25

- Bug fix : https://github.com/p4535992/foundryvtt-pin-cushion/issues/50

### 1.8.24

- Bug fix https://github.com/p4535992/foundryvtt-pin-cushion/issues/49

### 1.8.23

- Bug fix put a static thumbnail for pdf

### 1.8.22

- Bug fix pdf thumbnail

### 1.8.21

- Add a new tab for pin cushion

### 1.8.16

- Better integration with MJE

### 1.8.11-12-13-14-15

- Integration with the page system

### 1.8.8-9-10

- Bug fix: [[BUG] Enable revealed state on scene notes fails canvas drawing](https://github.com/p4535992/foundryvtt-pin-cushion/issues/37)

### [1.8.2-3-4-5-6]

- Bug fix stupid mistake....

### [1.8.1]

- Bug fix: https://github.com/p4535992/foundryvtt-pin-cushion/issues/28

### [1.8.0]

- Update for fvtt10

### [1.7.10-11]

- Add `One click note creation` feature, you can enable this with a module settings.

### [1.7.9]

- Bug fix "Is Pin transparent ?"

### [1.7.8]

- NEW Feature "Show only to GM ?" : Quite simply regardless of the associated permissions it shows the note only to the gm, it is very useful when used with this other module to prepare notes for the GM or random encounter with the Ironmonk modules https://foundryvtt.com/packages/journal-icon-numbers, personally it saves me a lot of time in not continuously setting the permissions on the associated journal.
- NEW Feature "Is Pin transparent ?" : Now with a simple checkbox on the note configuration it is possible to make the icon transparent without wasting time looking for the transparent image file. Very useful for people who use maps with icons printed on the map and just want to show the tooltip when the cursor is over that image and it saves me a lot of time. NOTE: This configuration is applied only to the icon image of the note , not the image tooltip.
- Some clean up in preparation for fvtt v10

### [1.7.7]

- Bug fix [Show Player Labaer name instead Journal entry name](https://github.com/p4535992/foundryvtt-pin-cushion/issues/21)

### [1.7.6]

- Bug fix [[BUG] ressing ALT does not reveal all notes labels anymore](https://github.com/p4535992/foundryvtt-pin-cushion/issues/22)
- Bug fix [Show Player Labaer name instead Journal entry name](https://github.com/p4535992/foundryvtt-pin-cushion/issues/21)

### [1.7.5]

- Bug fix [[BUG] Default Journal Entry Permission not respected](https://github.com/p4535992/foundryvtt-pin-cushion/issues/20)

### [1.7.4]

- Bug fix [[BUG] Default Journal Entry Permission not respected](https://github.com/p4535992/foundryvtt-pin-cushion/issues/20)
- Bug fix [[BUG] Default Journal Entry Folder not respected](https://github.com/p4535992/foundryvtt-pin-cushion/issues/19)

### [1.7.3]

- Bug fix [[BUG] Default Journal Entry Permission not respected](https://github.com/p4535992/foundryvtt-pin-cushion/issues/20)
- Bug fix [Always (when hover) show name of pin up (above) to others pin](https://github.com/p4535992/foundryvtt-pin-cushion/issues/16)
- Bug fix [[BUG] Default Journal Entry Folder not respected](https://github.com/p4535992/foundryvtt-pin-cushion/issues/19)
- Bug fix [[BUG] Hovering over map pins too quickly with too low a delay breaks the hover feature](https://github.com/p4535992/foundryvtt-pin-cushion/issues/18) the minimum delay is now 100ms on the module settings

### [1.7.2]

- Buf fix [Pin Cushion 1.7 broke "Do not show Journal Preview"](https://github.com/p4535992/foundryvtt-pin-cushion/issues/15)

### [1.7.1]

- Add again 'enableBackgroundlessPins' has module setitngs for anyone found useful.

### [1.7.0] [New Maintainer structure]

- New structure based on the best practices (everything go under a src folder)
