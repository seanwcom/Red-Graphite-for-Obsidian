# Plugin QA harness

Use the dedicated `red-graphite-test-vault` only. Community plugins execute third-party code, so keep a narrow pinned set and record the installed release. Keep that pinned set installed between theme changes so every visual pass uses the same plugin baseline; upgrade or remove a plugin only as an intentional QA-environment change.

## Install the pinned QA set

The [catalog](../qa/community-plugins.json) pins the plugin IDs, repositories and release tags for the [installed matrix](./QA.md#plugin-matrix). When a release uses a different manifest version, the catalog records it separately. The installer checks the manifest ID and version, file sizes and any SHA-256 digests provided by GitHub. It requires `main.js` and `manifest.json` and includes `styles.css` when available. Calendar 1.5.10 ships without a separate stylesheet.

Close the test vault before installing. Use the preservation flag when adding plugins to an existing baseline.

```powershell
npm run qa:plugins -- 'C:\Users\seanwcom\dev\obsidian-notebooks\red-graphite-test-vault' --preserve-existing
```

The installer checks that the resolved vault directory is named `red-graphite-test-vault`. With `--preserve-existing`, it stops if an existing build differs. Omit the flag only for an intentional replacement. On success it enables the catalog IDs and writes hashes of the installed files to `.obsidian/qa-plugin-lock.json`. When reopening the test vault, check that Restricted Mode is off and the plugins appear under Community plugins.

## Test vault content

Open `QA/Plugin Test Index.md` for the 19 active test pages. The notes, sample repository and plugin settings live in the test vault. Reinstalling the plugins alone will not recreate these fixtures.

- TaskNotes uses four task notes and `QA/Plugins/TaskNotes samples.base`. Open December 2026 in Schedule.
- Git uses only `QA/Plugins/Git sample`, with no remote. Leave the modified and untracked files in place for the next pass.
- QuickAdd has two capture choices that append to `QA/Plugins/Capture samples/QA inbox.md`.
- Iconize and Omnisearch share the `Harbor atlas` folder. Search for `copperfinch` and move the selection between results. Check the accent stripe, match underline, excerpt and folder path.
- Advanced Tables and Editing Toolbar have editable content on their own test pages. Undo edits after checking the controls.

Use only the local interface for Copilot and Claudian. Keep accounts, provider credentials and model-backed actions out of the test vault.

## Manual visual pass

For each fixture under `QA/Plugins/`, open the plugin's documented view or run the listed command. Test it in conventional Light, flagship Dark with a light document, and full-dark document mode. Test a central view and, where the plugin allows it, a left and right sidebar placement.

Record the Obsidian version, plugin version from `.obsidian/qa-plugin-lock.json`, pass/fail result, screenshot path, and failure mechanism in [`QA.md`](./QA.md). Do not add compatibility CSS for a cosmetic difference; prefer Obsidian semantic variables, and isolate any necessary exception in `src/scss/plugins/`.
