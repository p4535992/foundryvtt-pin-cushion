# Changelog

## [Unreleased]

- Scene defaults for journal previews, label outlines and label scaling can be overridden on individual notes. Combine label visibility controls into one menu and manage the drag lock independently of zoom.
- Set the starting icon and size for new pins per scene, and personalize preview delay and cursor anchoring per user. Foundry now manages the map-note display toggle at startup.

### Added

- Search the world journal folder tree from a note sheet, or drop a journal, page or heading onto an existing pin to change its link.

- Preview the section linked to a pin, choose a preview illustration from its journal page, and find a journal’s map pins across scenes from the GM’s context menu.

- Show journal thumbnails in compendiums by default, with a world setting to turn them off and shared left/right and GM/player preferences (#103).

- Search Foundry’s bundled Font Awesome icons in the note sheet, choose a glyph color and switch back to the note image.

- Text-only journal pins with clickable labels, quadratic Bézier curvature, adjustable span and rotation, native form previews, and text-shaped interaction areas (#25). Preserve native note elevation/sort priority, journal permissions and label styling without new dependencies.

- Internal scene navigation from journal pins, scene-journal creation and scene-to-pin drag and drop.
- Optional GM journal tools: preview heading splits into pages or journals, preserve sources by default, save a backup when trimming, and combine a folder while retaining page permissions.
- Independent rich text/image overlays, per-player pin display, distance limits and bounded label scaling with native v14 controls.

- Reproducible template-based tooling with a committed npm lockfile, build/package checks, isolated release preparation, manual stable/prerelease workflows, and upstream provenance.
- Local Foundry configuration, explicit linking/launch commands, and local migration notes.
- Native Foundry v14 query service, the template's positional compatibility wrapper, guarded module aliases and transport tests.
- Optional per-pin label stroke and shadow effects, implemented internally with More Pin Options credited for feature inspiration. Disabled by default and managed internally.

### Changed

- Add inline help throughout the note configuration.

> [!IMPORTANT]
>
> - **[Tagger](wiki/features/pin-categories.md) is optional.** When active, its tag editor appears in its own section of the Full note sheet.
> - **Conflicting modules.** Disable the modules listed in the [manifest conflicts](src/module.json), including their v14 versions. Pin Cushion implements their overlapping features internally.
> - **Migrating from socketlib.** Pin Cushion v14 uses native queries. The socketlib manifest dependency, ready hook and runtime checks have been removed. For positional calls, use [`api.socket.compat`](wiki/socket-api.md#positional-compatibility).

- Group the note sheet by visibility, icon, label, hover preview and scene navigation. Keep related player rules together and retain draft values when optional controls are hidden.

- Arrange label presets and adjustment arrows in two adjacent directional pads. Keep the starting position highlighted and show text shaping, label effect and overlay controls when their respective options are active.
- Remove bundled PowerTip JavaScript, styles and unused PIXI/DOM tooltip code. Native previews retain saved palettes, all twelve placements, smart placement and mouse positioning.
- Reimplement journal segmentation with a DOM walk, preserve stable link targets during creation, and insert pages using available sort gaps.
- Replace legacy note-form integration with native v14 controls and bind dragged headings to their returned preview document.
- Rework player defaults, label effects and permission-aware journal content selection within Pin Cushion; retain feature-inspiration credits in the README.

- Keep the incorporated Module Template notice in THIRD_PARTY_NOTICES.md, included and required in distribution packages. Remove historical adaptation notices for rewritten feature implementations; retain their README credits.

- Use ApplicationV2 preview rendering and reset dialogs, v14 note configuration methods and native canvas icons.
- Keep research, migration plans and verification notes in ignored `.local/notes/` instead of the published wiki.
- Rename the default repository branch from `master` to `main` and update project documentation and manifest links.

- `dev` now builds once; use `hot` for the development proxy and `watch` for continuous builds.
- Follow template source naming: `lang/`, `scripts/applications/`, lowercase hyphenated filenames, `logger.js`, `handlebars-helpers.js`, `.hbs` templates and `styles/module.scss`.
- Existing styles are bundled into `styles/module.css`; all six translations and saved module flags are preserved.
- Remote folder/reveal actions now require authenticated GMs and return JSON data. Folder creation uses the requesting GM's name and the v14 `JournalEntry` folder type. Reveal data respects an explicit `false` without writing scene documents.
- Replace the unused Svelte/React build stack and obsolete lint/release setup. Installation no longer installs Git hooks automatically.
- Development now requires Foundry v14; verified compatibility is unset until UI/canvas migration and live runtime checks are complete. Development metadata is aligned to 14.0.0; this does not publish or certify a release.

### Fixed

- Keep long interactive previews clear of their map pin so a double-click can open its journal.
- Give tokens priority under the pointer on the Token layer when they overlap a journal pin. The exposed part of a pin and pins on the Map Notes layer remain clickable (#122).

- Share the GM's preview text size and maximum width with all players. Scenes and individual pins can override either value (#118).
- Automatically align note labels to the stretched icon width (#99). Add position presets and four arrow controls with live preview, fine adjustment and reset; preserve legacy offsets without requiring space-count fields.
- Preserve readable enriched links in native previews (#94).
- Save note flags through form submission so canceling configuration does not persist edits.
- Filter journal previews by page permissions and remove unrevealed secret text for players.
- Restore journal page links, player defaults, label offsets and tint refresh callbacks on v14.

> [!IMPORTANT]
>
> - **[Pathfinder Kingmaker](wiki/features/pin-creation.md#regional-maps-with-hex-controls)** provides **Toggle Hex Controls** on its Stolen Lands regional map. Enable it in the token toolbar to edit an empty hex as GM.
> - **With [PF2e Dorako UI](wiki/features/preview-appearance.md) active**, Pin Cushion keeps the saved preview palette when you change themes (#94).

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
