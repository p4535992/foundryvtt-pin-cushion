# Pin Cushion

> [!NOTE]
> Please [report any issues or feature requests here](https://github.com/p4535992/foundryvtt-pin-cushion/issues)!

![GitHub issues](https://img.shields.io/github/issues-raw/p4535992/foundryvtt-pin-cushion?style=for-the-badge)

[![Latest Release Download Count](https://img.shields.io/github/downloads/p4535992/foundryvtt-pin-cushion/latest/module.zip?color=2b82fc&label=DOWNLOADS&style=for-the-badge)](https://github.com/p4535992/foundryvtt-pin-cushion/releases/latest)

[![Forge Installs](https://img.shields.io/badge/dynamic/json?label=Forge%20Installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Fpin-cushion&colorB=006400&style=for-the-badge)](https://forge-vtt.com/bazaar#package=pin-cushion)

[![Foundry Hub Endorsements](https://img.shields.io/endpoint?logoColor=white&url=https%3A%2F%2Fwww.foundryvtt-hub.com%2Fwp-json%2Fhubapi%2Fv1%2Fpackage%2Fpin-cushion%2Fshield%2Fendorsements&style=for-the-badge)](https://www.foundryvtt-hub.com/package/pin-cushion/)

![GitHub all releases](https://img.shields.io/github/downloads/p4535992/foundryvtt-pin-cushion/total?style=for-the-badge)

### If you want to buy me a coffee [![alt-text](https://img.shields.io/badge/-Patreon-%23ff424d?style=for-the-badge)](https://www.patreon.com/p4535992)

Pin Cushion links map pins to journal entries, pages and headings. Open a room description in a [reference card](wiki/features/reference-cards.md), compare two pages side by side or share a section with players who can read it.

GMs can [customize frames and backgrounds](wiki/features/pin-icon-visibility.md), set [scene defaults](wiki/features/scene-presets.md) and [apply a preset to several pins at once](wiki/features/pin-presets.md#style-several-notes-at-once). Export presets as JSON to reuse them in another world. Preset tools are on by default. Turning off **Enable scene and pin presets** preserves saved presets and applied styles.

The **Map Pin Presets** compendium includes 48 icons in four sizes. Copy a pin to your scene and drop a journal or page onto it to set its destination. Each pin keeps its appearance and category tag.

On the Map Notes layer, GMs and assistant GMs can use status borders to see where each pin links and who can see it. The interface is also available in Italian.

Macros and other modules can create and edit pins directly in JavaScript, including batches on a scene the GM is not viewing. See the [Pin Cushion API reference](wiki/api/api.md).

## Optional module integrations and compatibility

> [!IMPORTANT]
> **Optional modules.** Enable the modules you want to use in the world’s module settings. The numbered-icon modules and Pathfinder Kingmaker were tested with PF2e 8.7.2 using separate GM and player sessions.
>
> | Module                                                                                                                 | When active                                                                                                                                                                                                     | When inactive                                                                                                            |
> | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
> | [Tagger](https://github.com/fantasycalendar/FoundryVTT-Tagger) 1.6.0+                                                  | Tagger stores note tags. Pin Cushion adds personal category filters to the Map Notes legend.                                                                                                                    | Category filters are unavailable.                                                                                        |
> | [Beneos Point of Interest Teleporter](https://github.com/BeneosBattlemaps/Beneos-Point-Of-Interest-Teleporter) 14.4.0+ | Beneos handles scene links, drops and teleporter actions. Pin Cushion shows its own right-click control with scene management for GMs and assistants, or **Go to Scene** for players with access.               | The same controls use Pin Cushion’s built-in teleporter, enabled by default in module settings.                          |
> | [Simple Fog](https://github.com/mclemente/simplefog) 1.5.10+                                                           | Fog over a pin's centre hides it from players on the map and in the Map Notes legend. Erasing the fog restores pins the player is allowed to see.                                                               | Foundry and Pin Cushion apply their usual note visibility rules.                                                         |
> | [Journal Icon Numbers v1.10.2](https://github.com/tcflanag/journal_icon_numbers/releases/tag/v1.10.2)                  | With ColorSettings 3.0.4 enabled, GMs can edit numbered icons in all four note sheet profiles. GMs and players see the saved icon and can open Pin Cushion previews.                                            | The note keeps its generated SVG as its image while the file remains available.                                          |
> | [Note Licker 1.1.0](https://github.com/MrPrimate/NoteLicker/releases/tag/1.1.0)                                        | GMs and players see numbered pins and can open Pin Cushion previews. The per-pin checkbox to disable numbering is missing in 1.1.0, including on Foundry's native sheet.                                        | Foundry uses the saved note image. To keep a generated icon, save its SVG as the note image and keep the file available. |
> | [Pathfinder Kingmaker 2.4.0](https://foundryvtt.com/packages/pf2e-kingmaker)                                           | On the **Stolen Lands** map, GMs can enable **Toggle Hex Controls** in the token toolbar and double-click an empty hex to edit it. Turn it off to create a pin on **Map Notes**. Existing pins open their page. | Pin Cushion uses its usual map note controls.                                                                            |
> | [Monk’s Enhanced Journal](https://github.com/ironmonk108/monks-enhanced-journal)                                       | Pin previews respect page permissions. Reference cards can open the original page in the module’s tabs.                                                                                                         | Cards open the original page in Foundry’s journal viewer.                                                                |
> | [Simple Quest](https://wiki.theripper93.com/premium/simple-quest)                                                      | Reference cards can open quest pages in Simple Quest. Players view objectives and rewards there.                                                                                                                | Standard Foundry journal pages remain available.                                                                         |
> | [Baileywiki Mass Edit](https://foundryvtt.com/packages/multi-token-edit)                                               | Review the fields selected by a preset before applying a mass edit.                                                                                                                                             | Use the Note Palette to style selected pins.                                                                             |
> | [PF2e Dorako UI](https://github.com/Dorako/pf2e-dorako-ui)                                                             | The pin’s saved preview palette applies across Dorako UI themes.                                                                                                                                                | The pin uses its saved preview palette.                                                                                  |
>
> With Note Licker, turn off **Enable anchor links?** in its module settings to keep a single journal heading selector in Pin Cushion's Full profile. Numbered icons and previews still work.
>
> Use one automatic numbering module per world if you want the map to match the saved icon. With both enabled, a pin labelled `7A. Harbour` and assigned `42B` in Journal Icon Numbers displayed **7A** to both users. The note still had **42B** saved as its image.

## Installation

1. In Foundry Setup, open **Add-on Modules → Install Module**.
2. Search for **Pin Cushion**, or paste the [stable manifest URL](https://github.com/p4535992/foundryvtt-pin-cushion/releases/latest/download/module.json) into **Manifest URL**.
3. Click **Install** and accept the libWrapper dependency if prompted.
4. Open your world, select **Manage Modules**, enable **Pin Cushion** and **libWrapper**, and save.

### libWrapper

> [!IMPORTANT]
> **Required module.** Enable [libWrapper](https://github.com/ruipin/fvtt-lib-wrapper) to let Pin Cushion wrap Foundry’s note methods. Networking uses Foundry’s native queries and requires no socketlib installation.

## Known issue

- Journal sheets can take slightly longer to open with Pin Cushion enabled.

## Features

GMs and assistant GMs can use Pin Cushion’s GM controls. Actions that create or change Foundry documents, browse files or edit world settings follow the permissions assigned in the world.

- [Create map pins and linked journals with a double-click](wiki/features/pin-creation.md)
- [Relink an existing pin using journal search or drag and drop](wiki/features/relink-journal-pins.md)
- [Map Pin Presets compendium with 48 icons in four sizes (192 ready-to-link notes)](wiki/features/map-pin-presets.md)
- [Default journal permissions and folders](wiki/features/journal-creation-defaults.md)
- [Custom pin icons, journal images and scene defaults for new pins](wiki/features/custom-pin-icons.md)
- [Searchable Font Awesome pin icons and colors](wiki/features/font-awesome-icons.md)
- [Note sheet detail levels for the world and individual scenes](wiki/features/note-sheet-profiles.md)
- [Different pin icons for players](wiki/features/player-pin-icons.md)
- [Defaults for player-created pins](wiki/features/player-pin-defaults.md)
- [Backgroundless pins](wiki/features/backgroundless-pins.md)
- [Transparent pin icons](wiki/features/transparent-pins.md)
- [Adjustable pin icon proportions](wiki/features/pin-icon-proportions.md)
- [Per-scene pin scaling, zoom visibility and drag locking](wiki/features/pin-zoom.md)
- [World, scene and pin styles with reusable presets and JSON import/export](wiki/features/scene-presets.md)
- [Copy a pin style between notes, save presets and share them across worlds](wiki/features/pin-presets.md)
- [Transfer public pin content and check journal, page, heading and scene links](wiki/features/pin-presets.md#include-public-content-and-links)
- [Apply a preset or copied style to selected notes in the Note Palette](wiki/features/pin-presets.md#style-several-notes-at-once)
- [Customize pin frames and backgrounds by world, scene or pin](wiki/features/pin-icon-visibility.md)
- [Scene-wide label visibility and per-pin overrides](wiki/features/label-visibility.md)
- [Horizontal and vertical label offsets](wiki/features/label-offsets.md)
- [Automatic and bounded label scaling](wiki/features/label-scaling.md)
- [Scene and pin label outlines, with optional per-pin shadows](wiki/features/label-effects.md)
- [Different label text for GMs and players](wiki/features/gm-labels.md)
- [Text-only pins linked to journals](wiki/features/text-only-pins.md)
- [Pin categories and personal map filters with Tagger](wiki/features/pin-categories.md)
- [Curved, stretched and rotated text pins](wiki/features/curved-text-pins.md)
- [Priority for overlapping text pins and icons](wiki/features/pin-priority.md)
- [Native journal previews with interactive links and rolls](wiki/features/journal-previews.md)
- [Open, arrange and share journal reference cards](wiki/features/reference-cards.md)
- [Preview text snippets, custom descriptions and title controls](wiki/features/preview-content.md)
- [Preview a linked journal section](wiki/features/linked-section-previews.md)
- [Journal and custom image previews](wiki/features/image-previews.md)
- [Choose a preview illustration from a journal page](wiki/features/page-illustrations.md)
- [Preview placement, smart placement and mouse tracking](wiki/features/preview-positioning.md)
- [Preview color palettes, font size and width](wiki/features/preview-appearance.md)
- [World, scene and pin preview visibility, personal delay and dismissal controls](wiki/features/preview-timing.md)
- [Public overlays and GM-only journal overlays](wiki/features/rich-overlays.md)
- [Using map pins on the Token and Map Notes layers](wiki/features/token-layer-integration.md)
- [Keyboard shortcuts for map notes](wiki/features/note-shortcuts.md)
- [GM-only pin visibility](wiki/features/gm-only-pins.md)
- [Map Notes status borders and legend for GMs and assistants](wiki/features/pin-status-borders.md)
- [Hide player pins under Simple Fog](wiki/features/simple-fog.md)
- [Per-player pin visibility](wiki/features/player-visibility.md)
- [Distance-based pin visibility](wiki/features/distance-visibility.md)
- [Revealed and unrevealed notes](wiki/features/revealed-notes.md)
- [Pin tints for reveal state and journal access](wiki/features/pin-state-tints.md)
- [Journal thumbnails in the sidebar](wiki/features/journal-thumbnails.md)
- [Find a journal’s map pins across scenes](wiki/features/linked-map-pins.md)
- [Journal thumbnails in compendiums](wiki/features/compendium-journal-thumbnails.md)
- [Expandable journal pages in the directory](wiki/features/journal-directory-pages.md)
- [Links to journal page headings and heading drag-and-drop](wiki/features/journal-anchor-links.md)
- [Scene navigation from journal pins](wiki/features/scene-navigation.md)
- [Scene journal creation](wiki/features/scene-journals.md)
- [Create scene pins by drag-and-drop or context menu](wiki/features/scene-pins.md)
- [Split journals by headings into pages or journal entries](wiki/features/journal-splitting.md)
- [Combine a folder of journals into one journal](wiki/features/journal-combining.md)
- [Reset module settings](wiki/features/settings-reset.md)
- [Macro API and native Foundry communication](wiki/api/api.md)

## Issues

To report a bug or request a feature, visit the project’s [GitHub Issues page](https://github.com/p4535992/foundryvtt-pin-cushion/issues) and search for similar issues. If you don’t find a match, select **New issue**.

## License

Pin Cushion: [GPLv3](LICENSE). Third-party licenses and notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- [FVTT-Backgroundless-Pins](https://github.com/schultzcole/FVTT-Backgroundless-Pins) ([GPLv3 License](https://github.com/schultzcole/FVTT-Backgroundless-Pins/blob/master/LICENSE)) for feature inspiration
- [foundryvtt-journal-thumbnail](https://github.com/J-Guenther/foundryvtt-journal-thumbnail) ([MIT](https://github.com/J-Guenther/foundryvtt-journal-thumbnail/blob/main/LICENSE)) for feature inspiration
- [Point of Interest Teleporter](https://github.com/zeel01/poi-teleport) ([MIT](https://github.com/zeel01/poi-teleport/blob/master/LICENSE)) for feature inspiration
- [vtt-gmtext-in-notes](https://github.com/farling42/fvtt-gmtext-in-notes) ([MIT](https://github.com/farling42/fvtt-gmtext-in-notes/blob/master/LICENSE)) for feature inspiration
- [fvtt-revealed-notes-manager](https://github.com/farling42/fvtt-revealed-notes-manager) ([MIT](https://github.com/farling42/fvtt-revealed-notes-manager/blob/master/LICENSE)) for feature inspiration
- [journal-sidebar-images](https://github.com/jessev14/journal-sidebar-images) ([MIT](https://github.com/jessev14/journal-sidebar-images/blob/master/LICENSE)) for feature inspiration
- [jquery-powertip](https://github.com/stevenbenner/jquery-powertip) ([MIT](https://github.com/stevenbenner/jquery-powertip/blob/master/LICENSE.txt)) for feature inspiration
- [Pin Fixer](https://github.com/zeel01/pin-fixer) ([MIT](https://github.com/zeel01/pin-fixer/blob/master/LICENSE)) for feature inspiration
- [fvtt-one-click-note-creation](https://github.com/farling42/fvtt-one-click-note-creation) ([MIT](https://github.com/farling42/fvtt-one-click-note-creation/blob/master/LICENSE)) for feature inspiration
- [Journal Anchor Links](https://github.com/aMediocreDad/jal) ([Foundry module-development license](https://github.com/aMediocreDad/jal/blob/main/LICENSE)) for feature inspiration
- [Player Pin Defaults](https://github.com/ClipplerBlood/player-pin-defaults) ([MIT declared in its manifest](https://github.com/ClipplerBlood/player-pin-defaults/blob/master/src/module.json)) for feature inspiration
- [journal-directory-pages](https://github.com/xaukael/journal-directory-pages/) (no license declared in its README or manifest) for feature inspiration

This package is under an [GPLv3 License](LICENSE) and the [Foundry Virtual Tabletop Limited License Agreement for module development](https://foundryvtt.com/article/license/).

## Acknowledgements

Pin Cushion implements the features internally, with adaptations and independent implementations distinguished in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- Thank you to [schultzcole](https://github.com/schultzcole) for the module [FVTT-Backgroundless-Pins](https://github.com/schultzcole/FVTT-Backgroundless-Pins) for feature inspiration
- Thank you to [J-Guenther](https://github.com/J-Guenther) for the module [foundryvtt-journal-thumbnail](https://github.com/J-Guenther/foundryvtt-journal-thumbnail) for feature inspiration
- Thank you to [zeel](https://github.com/zeel01) for the module [Point of Interest Teleporter](https://github.com/zeel01/poi-teleport) for feature inspiration
- Thank you to [farling42](https://github.com/farling42) and the module [vtt-gmtext-in-notes](https://github.com/farling42/fvtt-gmtext-in-notes) for feature inspiration
- Thank you to [farling42](https://github.com/farling42) and the module [fvtt-revealed-notes-manager](https://github.com/farling42/fvtt-revealed-notes-manager) for feature inspiration
- Thank you to [jessev14](https://github.com/jessev14) and the module [journal-sidebar-images](https://github.com/jessev14/journal-sidebar-images) for feature inspiration
- Thank you to [stevenbenner](https://github.com/stevenbenner) and the javascript project [jquery-powertip](https://github.com/stevenbenner/jquery-powertip) for feature inspiration
- Thank you to [zeel](https://github.com/zeel01) for the module [Pin Fixer](https://github.com/zeel01/pin-fixer) for feature inspiration
- Thank you to [farling42](https://github.com/farling42) and the module [fvtt-one-click-note-creation](https://github.com/farling42/fvtt-one-click-note-creation) for feature inspiration
- Thank you to [Friendly Lambda](https://gitlab.com/friendlylambda/) and the module [map-note-hover-display](https://gitlab.com/friendlylambda/map-note-hover-display) for feature inspiration
- Thank you to [aMediocreDad](https://github.com/aMediocreDad) and the module [Journal Anchor Links](https://github.com/aMediocreDad/jal) for feature inspiration
- Thank you to [ClipplerBlood](https://github.com/ClipplerBlood) and the module [Player Pin Defaults](https://github.com/ClipplerBlood/player-pin-defaults) for feature inspiration
- Thank you to [xaukael](https://github.com/xaukael/) and the module [journal-directory-pages](https://github.com/xaukael/journal-directory-pages/) for feature inspiration
- [neovatar / More Pin Options](https://github.com/neovatar/more-pin-options) for feature inspiration
- [Josh Olsen and BeneosBattlemaps / POI Teleporter](https://github.com/BeneosBattlemaps/Beneos-Point-Of-Interest-Teleporter) for feature inspiration
- [Senyi Labs / Journal Splitter](https://github.com/senyilabs/foundry-journal-splitter) for feature inspiration
- [bb46003 / Advance Map Pin](https://github.com/bb46003/Advance-Map-Pin) for feature inspiration
