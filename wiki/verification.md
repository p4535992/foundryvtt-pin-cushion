# Template and native query integration verification

Recorded on 2026-12-11 for the working tree integrating tooling and native transport from template revision
`5cc1b0fc366ce60db8706c9202960a9e96a483f4`.

| Check                         | Result                                                                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Locked dependencies           | Installed with `npm ci --ignore-scripts`; no automatic Git hook setup                                                                     |
| Toolchain                     | Node.js 24.22.3 for validation                                                                                                            |
| `npm run check`               | Passed: source checks, formatting, tooling/native socket declarations, TypeDoc, 126 tests, production build and distribution verification |
| ESLint                        | Zero errors; 42 warnings in legacy runtime files, documented in the migration checklist                                                   |
| Production build              | 42 distribution files; renamed manifest assets present; all six language files and PowerTip byte-identical to source                      |
| `upstream:check -- --offline` | 47 reviewed source-file baselines validated without a remote comparison                                                                   |
| Metadata rename preview       | `--version 14.0.0-rc.1 --dry-run` identifies only the three identity files and generated lockfile metadata; no version change applied     |
| Socketlib removal             | No required/recommended dependency, global, ready hook or fallback; only the template's native compatibility adapter remains              |
| Foundry runtime               | Not executed; minimum/maximum 14, with verified compatibility unset                                                                       |

The imported tests cover build ownership, resource synchronization, linking refusal, compendium handling,
release archives, version selection, simulated publication failures, native query routing/authorization,
positional compatibility and module serialization. Pin Cushion action tests additionally cover canonical
GM identity, rejected player/spoofed requests, JSON folder results and explicit reveal `false` handling.
They do not execute Pin Cushion gameplay or a live GitHub release. Type checking covers tooling, identity
and native socket declarations; it does not certify legacy Foundry API usage. No release was published
and no live Foundry Data directory was linked.

Follow the [v14 runtime checklist](v14-migration.md) before declaring verified compatibility or publishing a v14 release.
