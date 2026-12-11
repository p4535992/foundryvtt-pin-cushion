# Foundry VTT v14 preparation

The development branch requires Foundry v14 because networking now uses its native query APIs.
The manifest has minimum/maximum 14 and no verified version. This is not a certification of the
remaining Pin Cushion UI/canvas runtime. Source version `13.0.2` is unchanged until a new release is selected;
do not republish the existing version. Published v13 releases are separate from this development branch.

## Completed preparation

- Template development/build/release infrastructure and tracked source provenance.
- Template source layout: lowercase hyphenated filenames, `lang/`, `scripts/applications/`,
  `logger.js`, `handlebars-helpers.js`, `.hbs` templates and `styles/module.scss`.
- Native query service, positional compatibility adapter and guarded module socket alias.
- Complete removal of the socketlib dependency, ready hook and runtime checks. No optional fallback.
- Authenticated GM-only folder/reveal actions, serializable results and explicit reveal `false` support.
- Transport, compatibility, manifest serialization and Pin Cushion action tests using simulated clients.

See the [socket API](socket-api.md) for action contracts and macro migration.
`lib-wrapper` remains required for existing note method overrides; it is unrelated to the native socket adapter.

## Runtime work still required

| Area                   | Existing implementation                                                                      | Migration work                                                                                             |
| ---------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Lifecycle and wrappers | `src/module.js`, global NotesLayer/NoteDocument/NoteConfig names and private method wrappers | Review v14 class namespaces, hook signatures and wrapper targets; preserve optional feature settings       |
| Settings UI            | `ResetSettingsDialog extends FormApplication` in `settings.js`                               | Port the reset flow to ApplicationV2; preserve setting keys, scopes and confirmation                       |
| Note/HUD UI            | `pin-cushion-hud.js`, note config injection and jQuery templates                             | Verify ApplicationV2 rendering, HTMLElement handling, file picker and preview lifecycle                    |
| Canvas                 | `BackgroundlessControlIcon extends ControlIcon`, `ElementWrapper extends PIXI.DisplayObject` | Audit v14 canvas/Pixi APIs, icon drawing, labels, fog, Scene Levels and hit testing                        |
| Networking             | Native service and GM-only action handlers                                                   | Verify real two-client dispatch, permissions, timeout/disconnect behavior and any external macro migration |
| Module metadata        | Canonical `api.socket` and guarded native `.socket` alias                                    | Confirm live module serialization retains its boolean manifest flag; test safe alias refusal               |
| Public API             | Existing default API object and global PinCushion                                            | Preserve consumers; complete declarations for the legacy UI API and add a consumer check when migrating it |

## Existing lint findings

Legacy lint warnings include two tint-setting callbacks in `src/scripts/settings.js` calling an undefined
`refresh()`, unused variables/imports, loose comparisons and unused assignments. Their scoped warning rules
keep this debt visible while tooling and native transport remain strict. Resolve the callbacks together
with canvas update behavior before certifying v14. See the [verification record](verification.md) for the latest count.

## Runtime verification record

No live Foundry runtime check was performed for these changes. Template runtime results do not establish
compatibility of Pin Cushion. Before a v14 release, record the exact build, game system, installed ZIP,
client roles and outcomes here:

- GM and player: initialization with socketlib absent, localization in the six languages, settings persistence and reset.
- Double-click creation: journal/folder defaults, permissions and player-created pins.
- Preview/HUD: text and images, repeated open/close, hover delay, dismissal and console errors.
- Icons/labels: background, transparency, player-only icons, GM text, scaling, revealed state, fog and Scene Levels.
- Journal directory: thumbnails, expandable pages, create/delete updates and journal opening.
- Two clients: canonical sender authorization, rejected player/spoofed requests, no active GM,
  native and compatibility calls, disconnect and timeout. Reveal returns data; persistence is a separate document operation.
- Installation/update: clean ZIP installation, existing v13 world data, flags/settings preservation,
  manifest serialization, CSS hot updates and JavaScript reloads.

After those checks, set truthful verified compatibility and add a dated changelog entry for the selected
stable or prerelease version. Keep v14 changes under `Unreleased` until a release is selected.
