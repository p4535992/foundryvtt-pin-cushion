# Developing Pin Cushion

The build and release tools are adapted from the JavaScript module template at revision
`5cc1b0fc366ce60db8706c9202960a9e96a483f4`. See [upstream tracking](upstream.md).
Networking uses the template's native v14 queries; the UI and note wrappers target v14 APIs.
The module manifest targets Foundry v14. The local laboratory uses build 14.371.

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
translations, templates and manifest changes reload the page to avoid duplicate hook registration.
`build:watch`, `build:db`, `build:json`, and `prettier-format` remain aliases for watch, pack, unpack, and format.

## Identity and resources

Keep `src/module.json`, `package.json`, and the literal `MODULE_ID`, `MODULE_TITLE`, `MODULE_VERSION`
exports in `src/scripts/constants.js` synchronized.
The existing default `CONSTANTS` export and saved flag names remain available to runtime consumers.

All six existing translations now live in `src/lang/`, with their `pin-cushion` translation root and text intact.
The Brazilian Portuguese filename is `pt-br.json`; its manifest locale remains `pt-BR`.
The build also supports legacy `languages/` resources and the template's `__MODULE_ID__` root.
Source filenames use lowercase words separated by hyphens; application classes live in `scripts/applications/`.
`logger.js` and `handlebars-helpers.js` are in `scripts/`, templates use `.hbs`, and the main stylesheet is `styles/module.scss`.
The original styles are imported in manifest order and bundled as `styles/module.css`.
Journal previews use Foundry's native ApplicationV2 renderer.
Backups (`*.bak` and `wiki/backup/`) are excluded from the installed distribution.

`rename-module -- --dry-run` previews metadata changes. It is not a complete rebrand of legacy Pin Cushion:
runtime translation strings, CSS selectors, flags and templates still contain established names.
Changing the id requires migrating those references and saved world data separately.

## Checks and boundaries

The imported build and release tests use isolated fixtures and simulated publication responses;
they do not publish or validate Pin Cushion gameplay. Run `npm run docs` to build the
JavaScript reference from JSDoc. Open `.generated/reference/index.html` to browse the API,
runtime methods and build tools. Document each parameter with its type, meaning and units
where applicable. Put optional parameter names in brackets, as in `@param {boolean} [snap] - Snap the position to the scene grid.`
TypeDoc reads `jsconfig.typedoc.json`. The separate declaration check uses `jsconfig.json`.
Legacy runtime files are excluded from bulk formatting. Archived sources are excluded from linting.
Consult the ESLint configuration for explicit legacy diagnostic exceptions until migration is complete.

For JavaScript examples, note fields, native queries and macro compatibility, see the [Pin Cushion API reference](api/api.md).
Research, implementation plans and verification notes belong in ignored `.local/notes/`. Do not add them to the published wiki unless explicitly requested.

`dist/<id>` is owned by a marker beside the output directory. Tools refuse unowned nonempty output
and preserve `packs/` during normal rebuilds. Release staging is independent of development packs.
No packs are currently declared. Future packs use `packs-src/<name>` and `npm run pack` / `unpack`;
close the world and preserve live edits before using the explicit `--force` overwrite option.

## Release packaging

The manual **Create Release** workflow validates an exact version against a dated changelog entry and prepares `module.json` and `module.zip` in isolated staging. The ZIP contains the `pin-cushion/` directory. Stable releases follow the latest stable manifest. Prereleases remain pinned to their own version. Local `release:prepare` only prepares files. See the [release guide](releasing.md) for publication steps.

## Documenting module compatibility

In the README and feature guides, put the module name, activation conditions and all module-specific steps inside one `[!IMPORTANT]` Markdown alert. Describe what Pin Cushion does on its own outside the alert. Use `[!WARNING]` for modules that must be disabled. See the [Kingmaker example](features/pin-creation.md#regional-maps-with-hex-controls).

## README guidelines

Write the [README](../README.md) for GMs and players. Keep installation, configuration, examples, compatibility, support and credits there. When updating the project or importing template changes, keep the source layout, internal implementation, build commands, checks and release instructions in this guide. Record release history in [CHANGELOG.md](../CHANGELOG.md).
