# Contributing to Red Graphite

## Requirements

- Node.js 24.10 or newer (`.node-version` records Node 24)
- npm 11 or newer
- Obsidian 1.12.7 or newer for visual testing

Install the locked dependencies:

```powershell
npm ci
```

## Repository layout

| Path | Purpose |
| --- | --- |
| `src/scss/theme/` | Theme tokens, palettes, modes, components, and mobile rules |
| `src/scss/plugins/` | One narrowly scoped file per supported plugin exception |
| `src/css/style-settings.css` | Style Settings schema appended to the Sass build |
| `scripts/` | Build, validation, deployment, and version helpers |
| `tests/` | Build, safety, metadata, release, and contrast tests |
| `theme.css` | Generated, tracked distribution artifact |
| `manifest.json` | Obsidian theme metadata |

Read [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) before changing palette scope or workspace selectors. Do not edit `theme.css` by hand.

## Live development

During the 2.0 redesign, `codex/red-graphite-2` is the shared integration branch and the source for Mac testing. Commit and push validated fixes there so they can be pulled onto the Mac. Separate branches may be used for experiments; bring accepted changes back to this branch for testing.

Copy the local environment template:

```powershell
Copy-Item .env.example .env
```

Set `OBSIDIAN_PATH` to a folder ending in `.obsidian/themes/Red Graphite`. Relative paths resolve from the repository root. The current development default is:

```dotenv
OBSIDIAN_PATH='../obsidian-notebooks/red-graphite-test-vault/.obsidian/themes/Red Graphite'
```

Then run:

```powershell
npm run dev
```

The watcher builds immediately, deploys `theme.css` and `manifest.json`, and watches `src` and `manifest.json`. The deployer refuses any destination whose last three path segments are not `.obsidian/themes/Red Graphite`.

Select Red Graphite in Obsidian before evaluating changes. CSS usually reloads live; manifest changes may require switching themes, refreshing Obsidian, or restarting it.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run build` | Compile deterministic expanded CSS into `theme.css` |
| `npm run dev` | Build, deploy to the configured vault, and watch |
| `npm run check` | Validate metadata, static policy, and the tracked CSS |
| `npm test` | Run the Node test suite |
| `npm run version -- 2.0.1` | Synchronize package, lock, manifest, and versions metadata |

`npm run build`, `npm run check`, tests, and CI do not require `.env` and do not write to an Obsidian vault.

## Change policy

1. Prefer Obsidian semantic variables over internal selectors.
2. Keep the flagship Dark-mode frame, locally light central workspace, full-dark option, and conventional Light fallback working together.
3. Add a plugin stylesheet only when the remaining problem is unreadable or unusable. Include the plugin name, tested version, and relevant issue in a source comment.
4. Add new Style Settings controls to the appropriate group and preserve the current value as the default.
5. Add new Markdown treatments to [`docs/STYLE-SPECIMEN.md`](./docs/STYLE-SPECIMEN.md).
6. Do not alter an existing vault's plugin data or settings during QA.

## Before submitting a change

```powershell
npm run build
npm run check
npm test
npm audit --audit-level=high
```

For visual changes, test all three appearance states and record the relevant manual results in [`docs/QA.md`](./docs/QA.md). The source build, tracked `theme.css`, and deployed vault copy must match at acceptance.

The optional browser regression check uses an actual Obsidian `app.css` reference plus an existing Playwright installation. It tests palette inheritance, callouts, contrast, tab hover, the macOS traffic-light backdrop, Windows startup and window controls, and New tab shortcuts across appearance, focus, and sidebar states.

```powershell
npm run qa:appearance -- "path/to/app.css" "path/to/playwright/index.mjs" "path/to/chrome.exe"
```

Add a fourth argument for a directory of screenshots. The browser renders an isolated fixture with simulated platform classes; it does not replace live Obsidian or native macOS/iOS acceptance. Run against both current and older stylesheet references when changing compatibility behavior. The ordinary build and Node tests do not require Playwright.

For the Copilot 4.2.0 chat focus and settings tab checks, pass its installed `styles.css` as the fifth argument. The fixture exercises both stylesheet load orders without starting a chat or loading plugin code.

The sixth argument accepts Omnisearch’s stylesheet. The seventh points to the test vault’s plugin directory for Dataview and Various Complements. These checks use CSS only. The core checks cover the Properties sidebar, Bases menu, H2 spacing, Mermaid scale and phone drawer colors even when you omit the plugin paths.

```powershell
$plugins = '../obsidian-notebooks/red-graphite-test-vault/.obsidian/plugins'
npm run qa:appearance -- "path/to/app.css" "path/to/playwright/index.mjs" "path/to/chrome.exe" "path/to/screenshots" "$plugins/copilot/styles.css" "$plugins/omnisearch/styles.css" "$plugins"
```

Do not tag or publish a release, or modify public issues, as part of an ordinary contribution. Follow [`docs/RELEASING.md`](./docs/RELEASING.md) only after explicit approval.
