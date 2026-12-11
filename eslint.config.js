/**
 * Configure JavaScript linting for Foundry, Node and development scripts.
 * @module
 */

import js from "@eslint/js";
import globals from "globals";

const foundryGlobals = Object.fromEntries(
  [
    "Hooks",
    "game",
    "ui",
    "foundry",
    "CONFIG",
    "CONST",
    "canvas",
    "Handlebars",
    "BUILD_MODE",
    "$",
    "jQuery",
    "Color",
    "ControlIcon",
    "Dialog",
    "Folder",
    "FormApplication",
    "JournalEntry",
    "PIXI",
    "TextEditor",
    "TokenLayer",
    "fromUuidSync",
    "getProperty",
    "loadTexture",
    "randomID",
    "renderTemplate",
    "setProperty",
    "libWrapper",
    "NoteConfig",
    "NoteDocument",
    "NotesLayer",
    "Note",
    "FilePicker",
    "JournalSheet",
    "JournalEntryPage",
  ].map((name) => [name, "readonly"]),
);

export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      ".generated/**",
      "artifacts/**",
      ".release-stage/**",
      ".vite-cache/**",
      "coverage/**",
      ".test-tmp/**",
      "src/scripts/lib/libwrapper-shim.js",
      "src/scripts/libs/**",
      "wiki/backup/**",
      ".npm/**",
      ".local/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    rules: {
      "array-callback-return": "error",
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-console": "off",
      "no-duplicate-imports": ["error", { includeExports: true }],
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-new-wrappers": "error",
      "no-throw-literal": "error",
      "no-var": "error",
      "no-void": ["error", { allowAsStatement: true }],
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/**/*.{js,mjs}"],
    languageOptions: { globals: { ...globals.browser, ...foundryGlobals } },
  },
  {
    files: ["build/**/*.{js,mjs,cjs}", "tests/**/*.{js,mjs,cjs}", "*.config.{js,mjs,cjs}"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.cjs"],
    languageOptions: { sourceType: "commonjs" },
  },
  {
    // Existing v13 debt remains visible during the staged runtime migration.
    files: ["src/module.js", "src/scripts/applications/*.js", "src/scripts/pixi/*.js", "src/scripts/settings.js"],
    rules: {
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      eqeqeq: ["warn", "always", { null: "ignore" }],
      "no-useless-assignment": "warn",
      "no-void": ["warn", { allowAsStatement: true }],
    },
  },
  {
    // The existing tint callbacks refer to an unresolved refresh(); review with v14 canvas migration.
    files: ["src/scripts/settings.js"],
    rules: { "no-undef": "warn" },
  },
];
