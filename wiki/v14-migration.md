# Foundry VTT v14 preparation

This integration adopts the template's development and release infrastructure. It does not certify
Pin Cushion on Foundry v14. The source manifest retains minimum, verified and maximum version 13.
Change those fields only after migrating and testing the actual module in a licensed Foundry installation.

## Runtime work still required

| Area                   | Existing implementation                                                                      | Migration work                                                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Lifecycle and wrappers | `src/module.js`, global NotesLayer/NoteDocument/NoteConfig names and private method wrappers | Review v14 class namespaces, hook signatures and wrapper targets; preserve optional feature settings                            |
| Settings UI            | `ResetSettingsDialog extends FormApplication` in `settings.js`                               | Port the reset flow to ApplicationV2; preserve setting keys, scopes and confirmation                                            |
| Note/HUD UI            | `PinCushionHUD.js`, note config injection and jQuery templates                               | Verify ApplicationV2 rendering, HTMLElement handling, file picker and preview lifecycle                                         |
| Canvas                 | `BackgroundlessControlIcon extends ControlIcon`, `ElementWrapper extends PIXI.DisplayObject` | Audit v14 canvas/Pixi APIs, icon drawing, labels, fog and hit testing                                                           |
| Networking             | `socket.js`, `API.requestEventArr`, `API.setNoteRevealedArr`                                 | Evaluate the template's native queries/SocketlibProxy; define caller authorization and serializable payloads before replacement |
| Module metadata        | Socketlib instance assigned to `game.modules.get(id).socket`                                 | Verify serialization; consider the template's guarded alias and canonical `api.socket`                                          |
| Public API             | Existing default API object and global PinCushion                                            | Preserve consumers; add documented declarations and a strict consumer when migrating the API                                    |

The template's native query service is v14-specific. Its demo API/settings window and empty wrappers
are not replacements for Pin Cushion's features. Keep the required `socketlib` and `lib-wrapper`
relationships until their uses have actually been migrated and verified.

## Existing lint findings

The imported lint configuration reports 42 warnings in legacy runtime files. These include two tint-setting callbacks in `src/scripts/settings.js` calling an undefined `refresh()`, unused variables/imports, loose comparisons and unused assignments. Their scoped warning rules keep this debt visible while tooling remains strict. Resolve the callbacks together with the canvas update behavior before certifying v14.

## Runtime verification record

No Foundry runtime check was performed for this infrastructure integration. Template runtime results
do not establish compatibility of Pin Cushion. Before a v14 release, record the exact build, game system,
installed ZIP, client roles, and outcomes here:

- GM and player: initialization, localization in the six languages, settings persistence and reset.
- Double-click creation: journal/folder defaults, permissions and player-created pins.
- Preview/HUD: text and images, repeated open/close, hover delay, dismissal and console errors.
- Icons/labels: background, transparency, player-only icons, GM text, scaling, revealed state and fog.
- Journal directory: thumbnails, expandable pages, create/delete updates and journal opening.
- Two clients: authorized reveal updates, unauthorized requests, no active GM, disconnect and timeout.
- Installation/update: clean ZIP installation, existing v13 world data, flags/settings preservation,
  manifest serialization, CSS hot updates and JavaScript reloads.

After those checks, set truthful compatibility metadata and add a dated changelog entry for the exact
stable or prerelease version. Keep v14 changes under `Unreleased` until a release is selected.
