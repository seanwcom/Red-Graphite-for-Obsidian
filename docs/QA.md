# Red Graphite 2 QA

This is the living release-acceptance record, not a substitute for the stable design contract in [`ARCHITECTURE.md`](./ARCHITECTURE.md). Update versions and results as testing occurs; do not mark a manual result complete from compiled CSS inspection alone.

Do not create the `2.0.0` tag until every required row is complete and the final desktop and iOS appearance has been approved.

## Development branch checkpoint — 2026-10-26

This branch is a development snapshot for manual use in another vault. It is not release acceptance. Previously checked manual results below are historical; no new Obsidian visual pass was performed for this checkpoint.

- Current local validation: `npm ci`, `npm run build`, `npm run check`, all 11 tests, and `npm audit --audit-level=high` pass after updating `source-map-js` to 1.2.2.
- The tracked `theme.css` matches the existing deployed copy in the dedicated test vault by SHA-256. This checkpoint did not write to a vault.
- The first branch CI run exposed a Windows-only absolute-path test fixture. The fixture now uses the host temporary directory and covers both absolute and relative deployment paths; remote CI validation must be checked on the updated commit.
- The plugin QA installer and catalog are included for reproducibility; the installer was not run during this checkpoint and plugin behavior remains pending.
- Review the Calendar and Copilot exceptions against the unreadable-or-unusable policy before release: their current source comments describe visual refinements, and Copilot's settings selectors need scope verification.
- Desktop appearance, plugin placement in all three states, the release screenshot, and physical iOS approval remain open. No tag or release is authorized by this checkpoint.
- Use the README's development-branch installation steps to copy only `theme.css` and `manifest.json` into another vault.

## Mac tab and corner regression — 2026-10-26

- User report: macOS Obsidian 1.14.5, development branch, no CSS snippets. Inactive-tab hover becomes dark with dark text; the right-sidebar toggle leaves a dark corner beside the light tab rail.
- Reproduced both symptoms in an isolated Chromium fixture using the actual `app.css` extracted read-only from the locally installed Obsidian 1.14.5 application bundle. The repository's older ignored `app.css` reference reproduced the corner only, so it is insufficient for current tab-hover acceptance.
- Cause: the newer `--tab-inner-background-hover` alias resolved at the dark body and was inherited by the light center. The fixed macOS sidebar toggle also inherited the dark host palette and its own tab-container token. Both now resolve against the appropriate local palette.
- Isolated browser checks pass in 24 combinations: all three appearance states, macOS and Windows body classes, focused and unfocused windows, and right sidebar open and closed. Assertions cover inactive-tab hover, macOS corner background, and toggle-icon hover. This fixture simulates platform classes; it is not native macOS or live Obsidian acceptance.
- The existing Node tests cannot render Obsidian hover states; the browser reproduction provides the regression check for this change. Native Mac confirmation remains pending.
- Validation: build, tracked-artifact check, all 11 Node tests, high-level npm audit (0 vulnerabilities), and `git diff --check` pass. Deployed only `theme.css` and `manifest.json` through the guarded deployer to the configured local test vault; both deployed files match their repository copies by SHA-256.
- Repeat on the Mac: open two notes, hover an inactive tab and the right corner control, then open and close the right sidebar. Check both focused and unfocused windows in each appearance state. The flagship light rail must have light hover surfaces and readable dark text; an open graphite sidebar must keep its graphite toggle.

## Markdown specimen and traffic-light regressions — 2026-10-26

- User screenshots from macOS Obsidian 1.14.5 show the previous right-corner fix at rest. They also expose missing callout tints/hues, faint unresolved links and completed tasks, weak small-heading distinction, flattened specimen nesting, and an unrendered table inside a list. A further screenshot with the left sidebar closed shows native traffic lights straddling the graphite ribbon and light tab rail.
- The optional `npm run qa:appearance` browser check reproduced the color, contrast, and backdrop failures before the fixes. It now passes 24 combinations of all three appearances, focused/unfocused windows, and both sidebars open/closed against each of two real stylesheet references: the installed Obsidian 1.14.5 CSS and the older saved reference with RGB-channel callout tokens (48 cases total). Preview images for all three appearances were visually inspected. These are isolated Chromium fixtures with macOS classes, not native Mac acceptance.
- Callout titles, icons, and configurable tints use the native computed title color, so both older RGB-channel and newer complete-color token formats work. The default title-color strength is now 35% to keep all tested default callout titles readable. Completed-task text and unresolved links resolve locally; unresolved links use a dashed underline at full opacity.
- The traffic-light area now has a continuous native-width backdrop. H5 is italic by default with a Style Settings override. The specimen uses four-space nesting, a longer wrapping task, and a standalone verification table. Replace the Mac test note's specimen content to pick up the list/table corrections; theme CSS cannot correct indentation in an existing note.
- Native Mac confirmation remains pending for the traffic-light area, callouts (including nested/folded cases), list nesting/numbering, and the standalone verification table in Live Preview and Reading view. The browser check validates CSS against representative DOM, not Obsidian's Markdown parser.
- Validation: build, tracked-artifact check, all 12 Node tests, high-level npm audit (0 vulnerabilities), and `git diff --check` pass. The browser check also confirms the backdrop rule leaves Windows, fullscreen, popout, and mobile ribbon widths at their native values. Deployed only `theme.css` and `manifest.json` through the guarded deployer to the configured local test vault; deployed bytes match both repository artifacts.

## Collapsed Mac sidebar corner revision — 2026-10-26

- The next native Mac screenshot showed that extending the graphite backdrop removed the split behind the buttons but created an awkward cap protruding into the light rail. That treatment is superseded: in flagship mode, closing the left sidebar now makes the ribbon's top corner match the adjacent light tab rail. The ribbon below stays graphite, and opening the sidebar restores its graphite corner. The native corner width is preserved.
- Updated the browser regression check to reject a protruding corner, assert the adjacent background match when collapsed, and verify the ribbon and open-sidebar corner keep their host palette. The fixture now toggles the ribbon's actual `is-collapsed` class as well as the workspace dock classes. These checks failed against the prior treatment before the source fix.
- Native macOS confirmation remains pending. The isolated fixture tests CSS paint and state inheritance; it does not render Apple's native traffic-light controls.
- Validation: 24 browser scenarios pass against each of the older and 1.14.5 stylesheet references (48 total), including both window-focus states and both sidebar states. The build, tracked-artifact check, all 12 Node tests, high-level npm audit (0 vulnerabilities), and `git diff --check` pass. Deployed only `theme.css` and `manifest.json` to the configured local test vault through the guarded deployer; deployed bytes match the repository artifacts.

## Modern ribbon selector correction — 2026-10-26

- The next native Mac screenshot still showed the split traffic-light background. Read-only inspection of the installed Obsidian 1.14.5 `app.js` ribbon constructor confirmed that the ribbon receives only `mod-primary`; unlike sidebar toggles, it does not also receive `mod-left`. The previous selector therefore never matched that ribbon. The earlier fixture incorrectly supplied both classes and hid the defect.
- The fixture now selects only the class used by its stylesheet version: current `mod-primary` or legacy `mod-left`. With the correct modern class, the previous source failed in all four collapsed flagship focus/right-sidebar combinations. A new screenshot-pixel assertion also failed across the actual ribbon/rail paint boundary in those four cases.
- The corner selector now matches either class independently. Both computed background checks and rendered-pixel checks pass across the 24 appearance/sidebar/focus scenarios for each reference stylesheet (48 cases). This corrects the selector and fixture; native Mac confirmation is still pending, and the fixture does not render Apple's native buttons.
- Validation: build, tracked-artifact check, all 12 Node tests, high-level npm audit (0 vulnerabilities), and `git diff --check` pass. Guarded deployment copied only `theme.css` and `manifest.json` into the configured local test vault; deployed bytes match both repository artifacts.

## H2 rule-to-content spacing — 2026-10-26

- User screenshot: content immediately below the “Meetings” H2 underline is cramped; the next heading with an extra blank line is too spacious to use as the default.
- Added `H2 rule-to-content spacing` under heading accents in Style Settings. The default is 0.45em (7.2px at a 16px editor font), applied through Obsidian's native first-line padding variable only in Live Preview. Existing blank lines, other heading levels, reading-view paragraph spacing, and source mode keep their previous treatment.
- The browser check reproduced zero clearance before the change. It now verifies a positive gap smaller than half a body line for immediate list and paragraph content, no extra padding after an existing blank line or H3, and retained reading-view H2 spacing. All 24 appearance/sidebar/focus combinations pass against each of the current and older stylesheet references (48 cases). A focused visual fixture confirmed the immediate-content gap is smaller than an existing blank line.
- Native Mac confirmation of the new H2 spacing remains pending. The refreshed specimen includes immediate list, immediate paragraph, and existing-blank-line fixtures.
- Validation: build, tracked-artifact check, all 12 Node tests, high-level npm audit (0 vulnerabilities), and `git diff --check` pass. Guarded deployment copied only `theme.css` and `manifest.json` to the configured local test vault; deployed bytes match the repository artifacts.

## Windows startup, New tab and hover states — 2026-12-21

- Chromium with the installed Obsidian 1.15.1 stylesheet reproduced the light window controls and status bar during Dark startup, dark shortcut badges on the light New tab page, and a gray window close X over red. The fixture checks the actual SVG fill, including when the window is unfocused.
- The older development build at `fd61a9f` reproduced the dark inactive tab hover. The previous branch tip used the same shade for hover and rail. In the focused flagship fixture the deployed build now shows `#404040` text on `#ebebeb` against a `#f5f5f5` rail.
- Passed 30 browser scenarios per stylesheet against 1.15.1 and the older saved reference. Each run covers 24 macOS combinations and six Windows appearance/focus combinations, including startup, workspace restoration and both right sidebar states. Only the newer stylesheet renders shortcut badges. Inspected Windows previews in all three modes.
- Build, artifact check, all 12 Node tests and npm audit passed. The guarded deployer updated only the configured test vault. Both theme files match the repository by SHA-256. Native Obsidian startup and desktop appearance still need confirmation.

## Markdown horizontal rules — 2026-12-21

- Reproduced the [forum report](https://forum.obsidian.md/t/red-graphite-theme/46578/7) with the 1.0.5 dark palette. Before this change, the development build used faint neutral borders in both views. All 24 new color assertions failed against that build.
- The current build passes the default, custom accent, override and reset checks in Reading view and Live Preview for all three appearances against both stylesheet references. The default rule has 3.12:1 contrast on the graphite document and 4.50:1 on white. Custom colors affect contrast.
- An isolated Chromium fixture loaded the deployed CSS, Obsidian 1.15.1 styles and Style Settings 1.0.9’s schema parser and settings manager with in-memory storage. Both views retained the orange override after changing the native accent to blue and returned to blue on reset. H2 and interface dividers remained independent. Native Obsidian confirmation is pending.
- All 60 browser scenarios, build, artifact check, 12 Node tests and npm audit passed. The test vault’s two deployed files match the repository by SHA-256.

## Copilot chat focus — 2026-12-21

- The test vault contains Copilot 4.2.0 and Claudian 2.3.62. Their installed versions differ from the previous QA record. This pass left plugin files, settings and the pinned catalog unchanged.
- Copilot’s Lexical editor now uses `aria-labelledby`, so the old `aria-label` selector missed it. Loading the theme after Copilot recolored a transparent two-pixel outline via `:focus-visible`. Reproduced the reported inner accent frame in Chromium. Chat and Quick Chat now use the same neutral outer border token as Claudian. The legacy rule is scoped to Copilot views.
- Using the installed Copilot stylesheet, 24 focus scenarios passed per Obsidian stylesheet reference across the two chat views, three appearances, sidebar click and central keyboard focus, and both stylesheet orders. Inspected the focused input in all three appearances. Native plugin confirmation is pending.

## Copilot settings tabs — 2026-12-21

- Copilot 4.2.0 wraps each settings tab to measure overflow, so the 3.3.3 direct-child selector missed the divider. It inherited the bright foreground color. The old body-wide rule also changed unrelated tabs when the Basic tab was present. Both failures reproduced in Chromium.
- Scoped the existing compatibility rules to the row containing Basic next to the settings divider. The active tab uses the workspace indicator settings and retains a separate keyboard focus ring. The plugin still measures the wrappers and controls its overflow menu.
- The browser fixture checks selection, hover, focus, divider color, text contrast and unrelated tabs in all three appearances and both stylesheet orders. Native keyboard navigation and the overflow menu still need a manual pass.

## Omnisearch results — 2026-12-21

- Omnisearch 1.32.0 uses muted text for excerpts, paths, extensions and match counts. On the theme's solid accent selection these measured 2.13:1 in Dark and 1.38:1 in Light. The selected row now uses the prompt's neutral palette, normal excerpt text and an inset accent stripe. Other prompts keep their existing selection treatment.
- Chromium with Obsidian 1.15.1 and the installed Omnisearch stylesheet passed all 12 selection cases across three appearances, two stylesheet orders and two selected rows. All tested text met 4.5:1. The updated theme files match the test vault by SHA-256. Live confirmation of the changed row is pending.

## Native indentation guides — 2026-12-21

- Outliner 4.16.6 checks for the default theme before drawing its own clickable guides. Obsidian 1.15.1's native guides inherited translucent white from the dark frame. On the white document, both guide levels disappeared.
- The browser fixture reproduced white on white in Reading view and Live Preview. It now checks visible guides and a stronger active editor guide in all three appearances. All 72 browser scenarios passed. Desktop review confirmed that guides are visible in the test vault’s Outliner checklist.

## Test environment record

| Item | Version or result |
| --- | --- |
| Windows Obsidian | 1.15.1 for Batch 1 setup, 1.12.7 for the original desktop pass |
| Node / npm | 24.13.1 / 11.8.0 |
| Red Graphite | 2.0.0 development build |
| Automated build and contrast tests | Passing |
| High or critical npm audit findings | 0 |
| Live watcher | Initial deploy and source-change redeploy verified |
| Physical iOS device | Pending |

Record the Obsidian installer/API version, operating-system version, and each plugin version when completing a manual pass.

## Desktop appearance

Test each row in conventional Light, flagship Dark, and Dark with **Use a dark central workspace** enabled.

- [ ] Reading view
- [x] Live Preview/editor basic rendering
- [ ] Source mode
- [ ] Properties, including aliases and multi-select pills
- [ ] Bases table, cards, property menu, and filters
- [ ] Canvas
- [ ] PDF
- [ ] Local and global graph
- [ ] Search and backlinks
- [x] Settings and modal surfaces
- [ ] Command palette, suggestions, context menus, and popovers
- [ ] Split panes and stacked tabs
- [ ] Windows startup with plugins loading, New tab shortcuts, inactive tab hover and window close hover, including right sidebar and window focus changes
- [ ] Horizontal rules in Reading view and Live Preview with a custom accent, Rule color override and reset after changing the accent
- [ ] macOS inactive-tab hover and right-sidebar corner at rest and on hover, with the right sidebar open/closed and window focused/unfocused (Obsidian 1.14.5)
- [ ] macOS traffic-light backdrop with the left sidebar open/closed, including fullscreen, popout, and hidden-ribbon checks
- [ ] Callout hues/tints, unresolved-link and completed-task contrast, H4–H6 distinction, and refreshed specimen list/table rendering (Obsidian 1.14.5)
- [x] Flagship center is light while frame, tabs, ribbon, and sidebar are dark
- [ ] Full-dark toggle changes only the central workspace
- [x] Conventional Light produces an all-light application

For a view that can be opened in more than one location, move the same view between the center and a sidebar. The center must use the local document palette and the sidebar must use the host palette.

## Plugin matrix

The dedicated test vault has 26 installed and enabled plugins. Their manifest versions match the [catalog](../qa/community-plugins.json), the vault lockfile and `QA/Plugin Test Index.md`.

**Batch 1 passed the desktop review on 2026-12-21.** The first seven rows are the retained plugins. Notebook Navigator was removed by preference after testing. The Omnisearch contrast fix followed the review. Center and sidebar columns track separate placement checks across all three appearances.

**Batch 2 passed the desktop review on 2026-12-21.** The seven plugins from Outliner through Metadata Menu passed after the native indentation guide fix. To repeat the checks, start at `QA/Plugin Test Index.md` and follow the [fixture guide](./PLUGIN-QA.md#batch-2).

Only add compatibility CSS when a failure prevents reading or operating the plugin and cannot be solved through Obsidian semantic variables.

| Plugin | Version | Center | Sidebar | Notes |
| --- | --- | --- | --- | --- |
| TaskNotes | 5.2.0 | Pending | Pending | Compare four tasks in table, list, board and calendar views. |
| Git | 2.45.0 | Pending | Pending | Inspect local history, a diff and an untracked file in the isolated sample. |
| Advanced Tables | 0.23.2 | Pending | Pending | Edit, align and sort the sample tables. |
| QuickAdd | 2.36.0 | Pending | N/A | Choose a capture and check the local inbox. |
| Iconize | 2.14.7 | Pending | Pending | Compare folder and note icons with a plain row in Files. |
| Editing Toolbar | 4.1.16 | Pending | N/A | Format scratch text and check active buttons and menus. |
| Omnisearch | 1.32.0 | Pending | Pending | Search for `copperfinch` and check keyboard selection and highlighted snippets. |
| Outliner | 4.16.6 | Pending | Pending | Fold and move the crossing checklist. Check native guide alignment, wrapped text and drop targets. Outliner’s clickable guides require the default theme. |
| Advanced Canvas | 7.1.4 | Pending | Pending | Inspect the ferry board's dashed edges, labels, selection handles and file cards. |
| Admonition | 12.0.11 | Pending | Pending | Compare two fenced blocks with a native callout, open and collapsed. |
| PDF++ | 0.40.31 | Pending | Pending | Inspect two embedded highlights, text selection, menus, page links and search matches. |
| Commander | 0.7.3 | Pending | N/A | Check the desktop ribbon, note header and status bar controls and tooltips. |
| Hover Editor | 0.11.31 | Pending | Pending | Pin the pier preview, follow the dune link and move the floating editor over a sidebar. |
| Metadata Menu | 0.8.12 | Pending | Pending | Check four field types in the modal and at the cursor. Verify changes in the Dataview table. |
| Style Settings | 1.0.9 | N/A | N/A | Control schema, group hierarchy, and section-reset palette previews verified |
| Dataview | 0.5.68 | Pending | Pending | Release tag 0.5.70. Inline field contrast passed in Chromium. Confirm the generated fields in Obsidian. |
| Calendar | 1.5.10 | Pending | Pending | Check the month grid and day markers. The older Sources checks applied to calendar-beta. |
| Kanban | 2.0.51 | Pending | Pending | Check boards, cards, menus and drag targets. |
| Templater | 2.27.0 | Pending | N/A | QA template fixture and command-picker pass pending. |
| Tasks | 8.7.0 | Pending | N/A | QA query, task-state, and error pass pending. |
| Checklist | 3.1.0 | Pending | Pending | Issue #15 historical sidebar task view. |
| Various Complements | 12.0.0 | Pending | N/A | Confirm descriptions and icons while moving the selection between suggestions, including unresolved links. |
| Daily Stats | 1.0.4 | Pending | Pending | Issue #35 historical status-bar and right-sidebar view. |
| Copilot | 4.2.0 | Pending | Pending | Issue #33 historical UI-only test. Chat focus and settings tabs passed in isolated fixtures. Never add provider credentials. |
| Claudian | 2.3.62 | Pending | Pending | Input focus CSS inspected for comparison. Light-center logo exception originally tested with 2.0.24. |
| Excalidraw | 2.30.1 | Pending | Pending | Compare the drawing tools and the embedded drawing. |

Keep the pinned QA plugins installed in the dedicated test vault between theme changes. Do not update, add, disable, or remove a plugin during an ordinary theme pass; make any plugin-baseline change deliberately, record it here, and rerun the relevant fixture set. Do not alter plugin data or settings outside this vault.

Start at `QA/Plugin Test Index.md` in the test vault. [`PLUGIN-QA.md`](./PLUGIN-QA.md) explains which files the installer manages and how to run the manual checks.

## Reported regressions

The 2026-12-21 review covers the seven open reports. Chromium passed 93 scenarios against each of the installed 1.15.1 and older reference stylesheets. These are isolated browser checks. The plugin matrix and physical device checklist track native acceptance separately.

- [x] #30 — H2 text-to-rule spacing can reach zero. For standalone rules, adjust **Horizontal rules → Vertical margin** in Reading view. The new **Mermaid diagrams → Diagram scale** setting enlarges labels with their nodes. An isolated test with Pele 1.13.0 and Style Settings 1.0.9 verified 1×, 1.5× and reset in both views and all three appearances. The flagship light page also needed local diagram colors for the connectors.
- [ ] #32 — The simulated left drawer and its bottom fade stayed graphite at 390 and 844 pixels in both Dark appearances. Conventional Light intentionally has a light drawer. Verify the bottom third of the drawer on a physical iPhone with the flagship Dark setting.
- [x] #38 — Various Complements 12.0.0 used muted descriptions and gray SVG icons on a red selection. Before the fix, description contrast was 2.13:1 in Dark and 1.38:1 in Light. Check the new selection and unresolved suggestions with both stylesheet orders. The fixture requires at least 4.5:1 for subtitles and 3:1 for icons.
- [x] #39 — Dataview inline field keys and values passed contrast checks in all appearances with both stylesheet orders.
- [x] #40 — Markdown rules follow the current accent. Reading view and Live Preview passed the accent, override and reset checks.
- [x] #41 — The Bases view menu fixture passed contrast checks for ordinary and selected entries, including conventional Light.
- [x] #42 — The Properties sidebar alias pill passed text contrast checks in all three appearances.

Do not close or comment on public issues as part of QA without separate authorization.

## Contrast gates

- Normal text and muted text: at least 4.5:1 against their backgrounds.
- Large text and essential UI/selection states: at least 3:1.
- Check default colors plus any gallery screenshots used for the release.
- Automated tests cover the default primary, muted, faint, and accent tokens; manually verify composed and plugin-owned surfaces.

## Physical iOS pass

1. Create a throwaway local vault on the iOS device.
2. Copy `theme.css` and `manifest.json` into `.obsidian/themes/Red Graphite` using Files.
3. Select Red Graphite and test all three appearance states.
4. Check editor, reading view, both drawers, tab switcher, settings, Properties/Bases, the software keyboard, portrait/landscape orientation, and safe areas.
5. Test mobile-compatible matrix plugins where practical.
6. Record the Obsidian, installer/API, and iOS versions here.
7. Confirm #32 no longer produces a white or light sidebar.

## Release evidence

- [x] Source build, tracked `theme.css`, and deployed vault copy are identical.
- [x] `npm ci`, `npm run check`, `npm test`, and high-level audit pass.
- [x] No temporary test plugins were installed; existing vault plugins and data were left intact.
- [ ] The single updated 512×288 flagship screenshot contains no personal vault content and is saved as `thumbnail.png`.
- [ ] README, changelog, and draft release notes put the Dark-mode migration instruction first.
- [ ] Desktop appearance approved.
- [ ] Physical iOS appearance approved.
- [ ] Working tree clean and CI green.

Follow [`RELEASING.md`](./RELEASING.md) after every acceptance item is complete.
