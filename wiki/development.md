# Developing Pin Cushion

The build and release tools are adapted from the JavaScript module template at revision
`5cc1b0fc366ce60db8706c9202960a9e96a483f4`. See [upstream tracking](upstream.md).
The runtime remains the existing v13 implementation while the [v14 migration](v14-migration.md) is prepared.

## Setup

Use Node.js 24 (24.14.1 or later) and the committed npm lockfile. The template recommends
24.22.3 or later for launching Foundry 14.371. Run `npm ci` to install the pinned development tools.
Installation does not configure Git hooks. Formatting can be run with `npm run format` or `npm run format:staged`.

Create an ignored `foundryconfig.json` using `foundryconfig.example.json` as a reference.
Set `dataPath` to the absolute **Data** directory containing `modules`, `systems`, and `worlds`.
Configure the entry or executable of each separately licensed Foundry installation in `versions`.
Use a disposable world for migration work.

| Command                               | Result                                                                            |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| `npm run dev`                         | One development build with source maps                                            |
| `npm run watch`                       | Rebuild code and synchronize resources; reload Foundry                            |
| `npm run hot`                         | Vite proxy at port 30001 to Foundry at port 30000                                 |
| `npm run build`                       | Production output in `dist/pin-cushion/`                                          |
| `npm run stage`                       | Staging build                                                                     |
| `npm run clean`                       | Clean owned generated output, preserving compendiums                              |
| `npm run link`                        | Explicitly link the built module into configured Foundry Data                     |
| `npm run foundry -- --version 14`     | Launch a configured installation                                                  |
| `npm run check`                       | Lint, format, tooling declarations/docs, imported tests, build and package checks |
| `npm run verify:package`              | Verify an existing production build                                               |
| `npm run upstream:check -- --offline` | Validate the recorded upstream baseline locally                                   |

`dev` now builds once; the former development server command is `hot`. Build never links or starts Foundry.
Run `dev` and `link` before `hot`, then open the Vite URL. CSS updates in place; JavaScript (including `.mjs`),
translations, templates, manifest and PowerTip changes reload the page to avoid duplicate hook registration.
`build:watch`, `build:db`, `build:json`, and `prettier-format` remain aliases for watch, pack, unpack, and format.

## Identity and resources

Keep `src/module.json`, `package.json`, and the literal `MODULE_ID`, `MODULE_TITLE`, `MODULE_VERSION`
exports in `src/scripts/constants.js` synchronized. Version remains `13.0.2` during preparation.
The existing default `CONSTANTS` export and saved flag names remain available to runtime consumers.

All six existing `languages/*.json` files retain their `pin-cushion` translation root and text.
The build also supports the template's `lang/` directory and `__MODULE_ID__` root for future resources.
The original styles are imported in manifest order and bundled as `styles/module.css`.
The classic PowerTip script stays at `scripts/libs/jquery.powertip.min.js` and remains in `scripts`.
Backups (`*.bak` and `wiki/backup/`) are excluded from the installed distribution.

`rename-module -- --dry-run` previews metadata changes. It is not a complete rebrand of legacy Pin Cushion:
runtime translation strings, CSS selectors, flags and templates still contain established names.
Changing the id requires migrating those references and saved world data separately.

## Checks and boundaries

The imported build and release tests use isolated fixtures and simulated publication responses;
they do not publish or validate Pin Cushion gameplay. The strict declaration and TypeDoc scope is
the tooling and identity constants. Runtime declarations and a public API consumer remain migration work.
Legacy runtime files are excluded from bulk formatting to keep this integration reviewable;
vendored PowerTip and archived sources are excluded from linting as well.
Consult the ESLint configuration for explicit legacy diagnostic exceptions until migration is complete.

`dist/<id>` is owned by a marker beside the output directory. Tools refuse unowned nonempty output
and preserve `packs/` during normal rebuilds. Release staging is independent of development packs.
No packs are currently declared. Future packs use `packs-src/<name>` and `npm run pack` / `unpack`;
close the world and preserve live edits before using the explicit `--force` overwrite option.

See [releasing](releasing.md) for manually requested stable/prerelease publication and exact-version changelog requirements.
