# Pin Cushion (note on canvas and journal directory enchantment)

![GitHub issues](https://img.shields.io/github/issues-raw/p4535992/foundryvtt-pin-cushion?style=for-the-badge)

![Latest Release Download Count](https://img.shields.io/github/downloads/p4535992/foundryvtt-pin-cushion/latest/module.zip?color=2b82fc&label=DOWNLOADS&style=for-the-badge)

[![Forge Installs](https://img.shields.io/badge/dynamic/json?label=Forge%20Installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Fpin-cushion&colorB=006400&style=for-the-badge)](https://forge-vtt.com/bazaar#package=pin-cushion)

![Foundry Development Target](https://img.shields.io/badge/Foundry-development%20target%2014-orange?style=for-the-badge)

![Latest Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fp4535992%2Ffoundryvtt-pin-cushion%2Fmain%2Fsrc%2Fmodule.json&label=Latest%20Release&prefix=v&query=$.version&colorB=red&style=for-the-badge)

[![Foundry Hub Endorsements](https://img.shields.io/endpoint?logoColor=white&url=https%3A%2F%2Fwww.foundryvtt-hub.com%2Fwp-json%2Fhubapi%2Fv1%2Fpackage%2Fpin-cushion%2Fshield%2Fendorsements&style=for-the-badge)](https://www.foundryvtt-hub.com/package/pin-cushion/)

![GitHub all releases](https://img.shields.io/github/downloads/p4535992/foundryvtt-pin-cushion/total?style=for-the-badge)

[![Translation status](https://weblate.foundryvtt-hub.com/widgets/pin-cushion/-/287x66-black.png)](https://weblate.foundryvtt-hub.com/engage/pin-cushion/)

### If you want to buy me a coffee [![alt-text](https://img.shields.io/badge/-Patreon-%23ff424d?style=for-the-badge)](https://www.patreon.com/p4535992)

# Maintenance status

The `main` branch targets Foundry v14 and is under development. Networking now uses the template's native Foundry queries, with a positional compatibility wrapper; socketlib is neither required nor optional. `lib-wrapper` remains required for note overrides. The UI uses ApplicationV2 and v14 canvas APIs. Broader world-upgrade and module compatibility checks remain before a release, so the development manifest does not declare a verified Foundry version. Use published releases for existing worlds. Contributions are welcome.

See the [native socket API](wiki/socket-api.md) and [development guide](wiki/development.md).

Adds additional functionality around Map Pins

![img](./wiki/img/example_1.gif)

### NOTE

Other open-source projects inspired several Pin Cushion features, now implemented within Pin Cushion. Feature-inspiration credits are listed in [Acknowledgements](#acknowledgements). The adapted Module Template infrastructure retains its license in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). **Please support the original developers.**

Pin Cushion manages these features internally. Overlapping feature modules are listed in `relationships.conflicts`, including their v14 versions; disable them before enabling Pin Cushion. Optional feature settings control the built-in implementations.

## Installation

It's always easiest to install modules from the in game add-on browser.

To install this module manually:

1.  Inside the Foundry "Configuration and Setup" screen, click "Add-on Modules"
2.  Click "Install Module"
3.  In the "Manifest URL" field, paste the following url:
    `https://github.com/p4535992/foundryvtt-pin-cushion/releases/latest/download/module.json`
4.  Click 'Install' and wait for installation to complete
5.  Don't forget to enable the module in game using the "Manage Module" button

## Known issue

- This module slows down opening journals a bit (the rendering to understand each other), I guess for all the controls, filters and overrides i do, any help is solved this issue is welcome

### libWrapper

This module uses the [libWrapper](https://github.com/ruipin/fvtt-lib-wrapper) library for wrapping core methods. It is a hard dependency and it is recommended for the best experience and compatibility with other modules.

## Settings

- **Force to show notes**: Automatically flag journal notes to show on the map without having to have your players turn it on themselves.

- **Preview Maximum Length**: **TEXT PREVIEW ONLY** How many characters should the text preview show?

- **Preview Delay**: How long before preview appears (in milliseconds)

- **Default Journal Entry Permission**: The default permission journal entries will be created with

- **Default Journal Entry Folder**: The default folder journal entries will be created in when creating Map Pins with a double-click

- **Show by default the icon image of the journal on the map note**: If a image is set on the journal by default is the first image set from Pin Cushion

- **Enable Player-Only Icons by default**: Newly created notes will have player-only icons enabled automatically.

- **Default Note Icon for Players**: The default icon used for player-only icons

- **GM Label**: Add the ability for Note tooltips to be configured so that GMs see different text to Players. So secret information can be displayed to GMs whilst players see the 'public' information about the Note.

- **Enable revealed state on scene Notes**: When enabled, then the 'revealed' state will be used to determine if the Note is visible to players. (The default Foundry VTT behavior is for Notes to be visible to players only if the linked document is accessible by the player.)

- **[Only if setting 'Enable revealed state on scene Notes.' is enabled] Set the tint color of the Note revealed state on scene Notes**: Is an option to set the tint color of the Note icon to indicate if the linked document is reachable or not (if the Note has no linked document, then it will always be displayed in the 'unreachable' tint).

- **[Only if setting 'Enable revealed state on scene Notes.' is enabled] Note Tint Color when linked**: For PLAYERs, the RGB value to be used to tint scene Notes if they have a reachable link (if left blank then the tint, if any, will remain unchanged). For GMs, this is the initial Icon Tint set during import.

- **[Only if setting 'Enable revealed state on scene Notes.' is enabled] Note Tint Color when not linked**: For PLAYERs, the RGB value to be used to tint scene Notes if they do not have a reachable link (if left blank then the tint, if any, will remain unchanged). For GMs, this is the initial Icon Tint set during import.

- **Select Specific Folder**: Make sense only with the module setting 'Default Journal Entry Folder' set with value 'Specific folder'

- **Enable feature Backgroundless Pins**: If enabled this setting will let you with a additional checkbox 'Has Backgorund ?' on the note configuration panel remove or not the background box from map notes. WARNING: If you disable this module setting you simply have all your notes with background (the standard way), but the flags on the notes are not delete, so you can re-enable this when you want. YOU NEED TO REFRESH THE PAGE FOR APPLY THE SETTING.

- **Enable Sidebar Journal Images for GM Users**:

- **Enable Sidebar Journal Images for Player Users**:

- **[Only if setting 'Enable Sidebar Journal Images for GM Users' or 'Enable Sidebar Journal Images for Player Users' is enabled] Thumbnail Position**: Whether the thumbnail is left of the journal entry title or right.

- **Use mouse position for show the tooltip**: When you hover a note on the canvas the tooltip is build based on the current mouse position instead the journal icon position. This solution seem to be more dynamic.

## Features

### Text-only and curved map pins (v14)

Turn on **Enable text-only map pins** in module settings, then edit a note and enable **Display the label instead of an icon**. The note's label becomes the visible, clickable map annotation, including notes linked to a journal or page. Double-click the text to open its journal using normal Foundry permissions.

Set **Text span** to stretch the label across a distance in scene pixels; `0` keeps its natural width. **Curve depth** bends the text along a quadratic Bézier curve (`0` is straight, positive bends down, negative bends up). **Text rotation** rotates the result around the note position. Font, color, label stroke/shadow, offsets and bounded zoom scaling still apply. The label remains visible in this mode, regardless of label-anchor and hide-label options. Changes preview on the canvas; cancel discards them.

Use Foundry's **Sort Order** in the note's Position section to resolve overlaps: at the same elevation, the higher value draws above other notes and receives clicks first where they overlap. This works between text pins and ordinary icons. Only the text strip is clickable; the empty area inside a curve does not block underlying notes. Disabling text-only mode restores the saved icon.

This module add many new settings for many use case on the Note config dialog, here some of the most interesting, but there is more:

- **Create Pin on canvas with double click**

![create-pin](./wiki/img/create_pin.png)

- **Customized note configuration**

![note-config](./wiki/img/note-config.png)

- **Journal preview on the sidebar**

![journal-preview](./wiki/img/journal-preview.png)

- **Changes the dropdown of map pin icons into a filepicker so users can select any icons they like**
- **Adds the ability to double-click the canvas while on the Notes Layer and create a map pin (and corresponding Journal Entry)**
- **Adds a native ApplicationV2 preview of the associated Journal Entry when you hover over a map pin**. Existing placement choices (including corner alternatives), color palettes, font size and width remain available without PowerTip. Smart placement keeps previews within the viewport when enabled.
- **Removes the background box from map notes**

![img](./wiki/img/backgroundless-pins-preview.gif)

- **Add the possibility to add a thumbnail preview of the journal**

![img](./wiki/img/journal-thumbnail.png)

- **[Only with setting 'Enable revealed state on scene Notes' enabled] Add an option to have a 'revealed' state on scene Notes:** When enabled, then the 'revealed' state will be used to determine if the Note is visible to players.
  (The default Foundry VTT behaviour is for Notes to be visible to players only if the linked document is accessible by the player.)

- **[Only with setting 'Enable revealed state on scene Notes' enabled] Add an option to set the tint colour of the Note:** Icon to indicate if the linked document is reachable or not (if the Note has no linked document, then it will always be displayed in the "unreachable" tint).

- **[Only with setting 'Enable revealed state on scene Notes' enabled] Provide tint colours to allow GMs to see if notes have been revealed to players. Setting the tint to a blank string will remove this tinting.**

- **Add an option to hide the label text:** It will hide the label text when you hover on the note, it useful for avoid the "double" test given from the 'label' and 'title' attributes.

- **Add an option to always show the label text:** The label of the note is always visible without the need to go to _hover_ the note useful for note on a map or any use case.

- **Add an option to do not show Journal Preview:** Do not show the journal preview to the player can be useful in some case.

- **Add an option for setup the tooltip placement** (default: 'e') Placement location of the tooltip relative to the element it is open for. Values can be n, e, s, w, nw, ne, sw, se, nw-alt, ne-alt, sw-alt, or se-alt (as in north, east, south, and west). This only matters if followMouse is set to false.

- **Add an option for setup the tooltip stylish color**

- **Add an option for setup the tooltip smartplacement behaviour**: (default: false) When enabled the plugin will try to keep tips inside the browser viewport. If a tooltip would extend outside of the viewport then its placement will be changed to an orientation that would be entirely within the current viewport.

![img](./wiki/img/example_1.gif)

- **Add an option for setup the _pin is transparent ?_ behaviour**: Now with a simple checkbox on the note configuration it is possible to make the icon transparent without wasting time looking for the transparent image file. Very useful for people who use maps with icons printed on the map and just want to show the tooltip when the cursor is over that image and it saves me a lot of time. NOTE: This configuration is applied only to the icon image of the note , not the image tooltip.

- **Add an option for setup the _Show only to GM ?_ behaviour**: Quite simply regardless of the associated permissions it shows the note only to the gm, it is very useful when used with this other module [Automatic Journal Icon Numbers](https://foundryvtt.com/packages/journal-icon-numbers) to prepare notes for the GM or random encounter with the Ironmonk modules, personally it saves me a lot of time in not continuously setting the permissions on the associated journal.

- **Enable drag note on token layer if GM**: Enable drag note on token layer if GM

- **Enable autoscale for nameplates of the note on the canvas**: Enable autoscale for nameplates of the note on the canvas",

- **Default image icon for on creation of a note** Set the path to a image to use as default icon during the creation of the note on the canvas.

- **Shows Pages in the journal directory**: Adds expandable elements to the journals in their directory to show the journal's pages

- **Player Pin Defaults**: This mod improves the defaults of player-made pins in Foundry, making it easier for players to document maps such as dungeons.

### Optional label effects

Enable **Enable label effects** in the module settings, then enable **Customize this label** in a pin's
configuration to set its stroke and shadow. Both options start disabled. Pin Cushion implements the renderer internally, with
[neovatar / More Pin Options](https://github.com/neovatar/more-pin-options) credited for feature inspiration.

### Built-in scene navigation

Enable **Enable scene navigation from pins**. As GM, drag a world scene onto the current map,
or use **Pin Cushion: Add pin to current scene** in the scene context menu. Pin Cushion creates
and links a scene journal when necessary. In pin configuration, choose a destination scene or
use the scene associated with the linked journal. Right-click the pin to view the destination;
GMs can also activate it or toggle its navigation visibility. Players need Observer permission
on the destination scene. These actions do not move tokens between scenes.

### Built-in journal tools

Enable **Enable journal splitting and joining**. GM context actions on a journal or text page
open a preview of heading-based splits into pages or journals in a new folder. The source remains
intact by default. Optional trimming saves a full backup page first and redirects world journal
UUID heading links; secret headings do not become public page titles. Source changes detected
after preview require a fresh preview. Compendium editing is not supported.

The journal-folder context menu can combine its direct journal entries into a new journal.
Original entries remain untouched, and copied pages retain their effective permissions and
source-relative links. Subfolders are not included.

### Built-in advanced pin controls

Enable **Enable advanced pin controls**, then configure individual pins as GM. Add rich text with
the native editor and an image, choose placement/background and the dismissal delay, and set a
world-wide maximum overlay width. The overlay stays open while the pointer is over it.
Custom overlay content is intended for viewers of the pin; linked journal previews continue to
respect journal permissions, and unrevealed secret sections are filtered for players.

Per-player display can include or exclude selected users, even for an unlinked pin. GM-only,
reveal-state and vision filters still apply. An optional distance limit measures from an owned
token in scene units on gridded maps. These controls affect display, not document access.
Labels can have minimum/maximum screen sizes and disappear on hover. Borders and player icons
can be hidden independently; hidden player icons appear faded to GMs.

# Development and v14 preparation

The project uses the JavaScript module template's build/release tools and native query service.
Development requires Foundry v14. The development branch is not a certified release.
See the [development guide](wiki/development.md),
[release guide](wiki/releasing.md), and [upstream maintenance guide](wiki/upstream.md).

Use Node.js 24 and the committed lockfile:

```sh
npm ci
npm run dev
npm run check
```

`dev` creates one development build. Use `watch` for rebuilds or `hot` for the Vite development proxy.
Configure local Foundry paths in ignored `foundryconfig.json` using the example, then run `npm run link`
explicitly. `npm run build` produces `dist/pin-cushion/` without linking or launching Foundry.

The manual **Create Release** workflow validates an exact version from a dated changelog entry and prepares
`module.json` and `module.zip` in isolated staging. The ZIP contains the `pin-cushion/` directory.
Stable releases follow the latest stable manifest; prereleases remain pinned to their own version.
Local `release:prepare` does not publish. See the release guide before selecting a version.

## [Changelog](./CHANGELOG.md)

## Issues

Any issues, bugs, or feature requests are always welcome to be reported directly to the [Issue Tracker](https://github.com/p4535992/foundryvtt-pin-cushion/issues), or using the [Bug Reporter Module](https://foundryvtt.com/packages/bug-reporter/).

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
