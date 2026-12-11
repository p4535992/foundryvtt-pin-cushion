# Template integration verification

Recorded on 2026-12-11 for the working tree integrating template revision
`5cc1b0fc366ce60db8706c9202960a9e96a483f4`.

| Check                         | Result                                                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Locked dependencies           | Installed with `npm ci --ignore-scripts`; no automatic Git hook setup                                                                 |
| Toolchain                     | Node.js 24.22.3 for validation                                                                                                        |
| `npm run check`               | Passed: source checks, formatting, tooling declarations, TypeDoc, 75 tests, production build and distribution verification            |
| ESLint                        | Zero errors; 42 warnings in legacy runtime files, documented in the migration checklist                                               |
| Development build             | All manifest assets present; all six language files and PowerTip byte-identical to source                                             |
| `upstream:check -- --offline` | Forty reviewed source-file baselines validated without a remote comparison                                                            |
| Metadata rename preview       | `--version 14.0.0-rc.1 --dry-run` identifies only the three identity files and generated lockfile metadata; no version change applied |
| Foundry runtime               | Not executed; compatibility remains v13                                                                                               |

The imported tests cover build ownership, resource synchronization, linking refusal, compendium handling,
release archives, version selection and simulated publication failures. They do not execute Pin Cushion's
gameplay or a live GitHub release. Type checking covers tooling and identity declarations; it does not
certify the legacy Foundry API usage. No release was published and no live Foundry Data directory was linked.

Follow the [v14 runtime checklist](v14-migration.md) before changing compatibility or publishing a v14 release.
