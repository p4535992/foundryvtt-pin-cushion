# Pin and journal integration research

Reviewed on 2026-12-11. Package compatibility below is declared by each maintainer, not a Pin Cushion
integration test. This change imports the module template's native query service; it does not copy code
or assets from the candidates below.

## Core first

Foundry v14 provides native [namespaced queries](https://foundryvtt.com/api/v14/variables/CONFIG.queries.html)
and [user query dispatch](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html).
These are now used through the template service and replace the socketlib dependency completely.

The [v14 release notes](https://foundryvtt.com/releases/14.359) also describe Scene Levels, pop-out
applications and the Placeables palette/sidebar. Check these core facilities before adding competing
pin navigation, bulk-edit or window behavior. The remaining Pin Cushion canvas and application migration
must be tested against them.

## Candidate comparison

| Priority      | Candidate and observed version                                                                                                                                                              | Useful addition or reference                                              | Existing overlap and integration boundary                                                                                                                                                                                                                             | License evidence                                                                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1             | [More Pin Options](https://foundryvtt.com/packages/more-pin-options), 13.1.0; minimum 13, verified 14 in its [manifest](https://github.com/neovatar/more-pin-options/blob/main/module.json) | Label stroke/shadow and v14 note appearance integration                   | Pin Cushion already has background controls and always-visible labels. Compare its v14 rendering approach while retaining current flags/settings; add only missing text effects behind a setting. Avoid applying both modules' appearance hooks to the same note.     | [MIT, neovatar](https://github.com/neovatar/more-pin-options/blob/main/LICENSE.md); compendium content is explicitly excluded from that license.                                                                                       |
| 2             | [Point of Interest Teleporter](https://foundryvtt.com/packages/poi-teleport), 14.4.0; listed for 13–14, verified 14                                                                         | Scene navigation from a linked journal pin and scene-note creation        | Pin Cushion already credits the original POI project and includes note/HUD scene behavior. Compare the maintained Beneos fork against those handlers before importing anything; preserve scene-view permissions and current feature toggles.                          | [MIT, Josh Olsen](https://github.com/BeneosBattlemaps/Beneos-Point-Of-Interest-Teleporter/blob/main/LICENSE). Preserve the fork's contributors and source revision when adapting code.                                                 |
| 3             | [Journal Splitter](https://foundryvtt.com/packages/journal-splitter), 0.1.0; listed for 14+, verified 14                                                                                    | Split a long journal by headings or combine a folder into a journal       | Potential journal-directory extension beyond current page expansion/anchors. Keep optional; preview target documents, preserve source pages by default, and verify link/ownership handling before exposing edits.                                                     | [MIT, Senyi Labs](https://github.com/senyilabs/foundry-journal-splitter/blob/main/LICENSE); sounds have separate CC0 attribution.                                                                                                      |
| Research only | [Advance Map Pin](https://foundryvtt.com/packages/advance-map-pin), 0.90 in the package listing; v14 target                                                                                 | Rich text/image overlays, per-player visibility and bounded label scaling | Its [README](https://github.com/bb46003/Advance-Map-Pin/blob/main/README.md) overlaps Pin Cushion previews, labels and reveal controls. An independently implemented overlay could eventually replace the PowerTip path after permissions and lifecycle are migrated. | No license was found in the repository root, README or [manifest](https://github.com/bb46003/Advance-Map-Pin/blob/main/module.json) inspected. Public source availability alone is not evidence of permission to incorporate its code. |

## Recommended implementation order

1. Finish ApplicationV2/canvas migration and verify the current note, preview and journal features on v14.
2. Compare More Pin Options' rendering code and the maintained POI fork against existing handlers. Record
   selected source files and exact revisions, keep required license notices, and avoid duplicate defaults.
3. Add label effects as a focused optional feature if the comparison confirms they are missing.
4. Consider Journal Splitter separately because it creates and can reorganize journal content.
5. Treat Advance Map Pin as a feature reference pending an explicit license or an independent implementation.

For any copied code, extend `THIRD_PARTY_NOTICES.md` and the existing README credits with author,
repository, file/revision and license. These findings do not establish that the candidates can run together
unchanged; verify coexistence with each feature enabled and disabled on GM and player clients.
