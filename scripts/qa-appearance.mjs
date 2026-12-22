import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compileTheme } from "./build.mjs";
import { checkReportedIssues } from "./qa-reported-issues.mjs";

// Optional browser QA against an actual Obsidian stylesheet. Supply an existing
// Playwright installation and browser to avoid changing the build dependencies.
const [appCssPath, playwrightPath, executablePath, screenshotDirectory, copilotCssPath, omnisearchCssPath, pluginsPath] = process.argv.slice(2);
if (!appCssPath) {
  throw new Error("Usage: node scripts/qa-appearance.mjs <app.css> [Playwright module] [Chromium executable] [screenshot directory] [Copilot styles.css] [Omnisearch styles.css] [plugins directory]");
}
const appCss = await readFile(resolve(appCssPath), "utf8");
const modes = ["theme-dark", "theme-dark red-graphite-dark-document", "theme-light"];
// Obsidian 1.14.5 constructs the ribbon with only mod-primary; older builds
// use only mod-left. Giving a fixture both classes hides incompatible selectors.
const ribbonSideClass = appCss.includes(".workspace-ribbon.mod-primary")
  ? "mod-primary"
  : "mod-left";
const { chromium } = await import(
  playwrightPath ? pathToFileURL(resolve(playwrightPath)).href : "playwright"
);
const browser = await chromium.launch({ headless: true, ...(executablePath && { executablePath }) });
const errors = [];
let scenarios = 0;
const check = (condition, message) => { if (!condition) errors.push(message); };
const channels = (color) => color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];
const luminance = (rgb) => rgb.map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (color, background, opacity = 1) => {
  const bg = channels(background);
  const fg = channels(color).map((v, i) => v * opacity + bg[i] * (1 - opacity));
  const a = luminance(fg), b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
const composite = (color, background, opacity) => `rgb(${channels(color).map(
  (value, index) => value * opacity + channels(background)[index] * (1 - opacity),
).join(", ")})`;

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  await page.setContent(`<body class="theme-dark mod-macos is-hidden-frameless is-focused">
    <div class="app-container"><div class="workspace">
      <div class="workspace-ribbon side-dock-ribbon ${ribbonSideClass}"></div>
      <div class="workspace-split mod-root"><div class="workspace-tabs mod-top mod-top-left-space mod-top-right-space">
        <div class="workspace-tab-header-container"><div class="workspace-tab-header-container-inner">
          <div class="workspace-tab-header is-active"><div class="workspace-tab-header-inner">Active note</div></div>
          <div class="workspace-tab-header" id="inactive"><div class="workspace-tab-header-inner">Other note</div></div>
        </div></div>
        <div class="workspace-leaf-content"><div class="markdown-rendered show-indentation-guide">
          <a class="internal-link is-unresolved">Unresolved note</a>
          <ul><li>Parent<ul id="reading-indent"><li>Child</li></ul></li></ul>
          <ul><li class="task-list-item" data-task="x">Completed task</li></ul>
          ${["note", "tip", "warning", "danger", "quote", "example", "abstract"].map((type) => `<div class="callout" data-callout="${type}"><div class="callout-title"><div class="callout-icon"><svg class="svg-icon"></svg></div><div class="callout-title-inner">${type}</div></div><div class="callout-content">Callout content</div></div>`).join("")}
          <h4>Heading four</h4><h5>Heading five</h5><h6>Heading six</h6>
          <h2 id="reading-h2">Reading heading</h2><ul><li>Reading content</li></ul>
          <div class="el-hr"><hr></div>
        </div><div class="markdown-source-view mod-cm6 cm-s-obsidian is-live-preview">
          <span class="is-unresolved">Editor unresolved note</span><div class="HyperMD-task-line" data-task="x">Editor completed task</div>
          <div class="cm-line HyperMD-header HyperMD-header-2">Meetings</div>
          <div class="cm-line HyperMD-list-line HyperMD-list-line-1" id="h2-list-content">Meeting details start immediately</div>
          <div class="cm-line HyperMD-header HyperMD-header-2">Notes</div>
          <div class="cm-line" id="h2-paragraph-content">Paragraph starts immediately</div>
          <div class="cm-line HyperMD-header HyperMD-header-2">Existing blank line</div>
          <div class="cm-line"><br></div>
          <div class="cm-line" id="h2-after-blank">Content after an existing blank line</div>
          <div class="cm-line HyperMD-header HyperMD-header-3">Other heading</div>
          <div class="cm-line" id="h3-content">Other heading spacing stays native</div>
          <div class="cm-line HyperMD-hr hmd-inactive-line"><div class="hr"><hr></div></div>
          <div class="cm-line HyperMD-list-line"><span class="cm-hmd-list-indent"><span class="cm-indent"></span><span class="cm-indent cm-active-indent"></span></span>Child</div>
        </div></div>
      </div></div>
      <div class="sidebar-toggle-button mod-right mod-secondary"><div class="clickable-icon">Toggle</div></div>
    </div></div></body>`);
  await page.addStyleTag({ content: appCss });
  const theme = await page.addStyleTag({ content: await compileTheme() });
  const style = (selector, pseudo = null) => page.locator(selector).first().evaluate((el, pseudo) => {
    const s = getComputedStyle(el, pseudo);
    // Resolve any supported CSS color syntax to sRGB for contrast checks.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.fillStyle = s.color;
    context.fillRect(0, 0, 1, 1);
    const rgb = context.getImageData(0, 0, 1, 1).data;
    return { color: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`, background: s.backgroundColor, opacity: Number(s.opacity), width: parseFloat(s.width), nativeRibbonWidth: parseFloat(s.getPropertyValue("--ribbon-width")), content: s.content, fontStyle: s.fontStyle };
  }, pseudo);
  const cornerPixels = async (ribbonWidth) => {
    const header = await page.locator(".workspace-tab-header-container").boundingBox();
    const height = Math.floor(header.height);
    // Sample actual painted pixels on either side of the ribbon/rail boundary,
    // within the reserved traffic-light area before the first tab starts.
    const screenshot = await page.screenshot({
      clip: { x: 0, y: Math.max(0, header.y), width: ribbonWidth + 16, height },
    });
    return page.evaluate(async ({ png, ribbonWidth, height }) => {
      const blob = await (await fetch(`data:image/png;base64,${png}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0);
      const sample = (x) => [...context.getImageData(x, Math.floor(height / 2), 1, 1).data];
      const pixels = [sample(Math.floor(ribbonWidth / 2)), sample(ribbonWidth + 8)];
      bitmap.close();
      return pixels;
    }, { png: screenshot.toString("base64"), ribbonWidth, height });
  };
  for (const mode of modes) {
    // Style Settings emits only saved overrides on body.css-settings-manager.
    // Reset must pick up the current accent, including changes made while overridden.
    await page.evaluate((mode) => {
      document.body.className = `${mode} css-settings-manager`;
    }, mode);
    // Composite the native translucent guide borders over the actual document.
    const guides = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const background = getComputedStyle(document.querySelector(".workspace-leaf-content")).backgroundColor;
      return ["#reading-indent", ".cm-indent", ".cm-active-indent"].map((selector) => {
        const border = getComputedStyle(document.querySelector(selector), "::before");
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, 1, 1);
        const base = ctx.getImageData(0, 0, 1, 1).data[0];
        ctx.fillStyle = border.borderInlineEndColor;
        ctx.fillRect(0, 0, 1, 1);
        const diff = ctx.getImageData(0, 0, 1, 1).data[0] - base;
        return parseFloat(border.borderInlineEndWidth) > 0 ? diff : 0;
      });
    });
    const [reading, editor, active] = guides.map((delta) => mode.includes("dark-document") ? delta : -delta);
    check(reading > 0 && editor > 0 && active > editor, `Indentation guide visibility; ${mode}; ${guides}`);
    const checkRules = async (expected, state) => {
      for (const selector of [".markdown-rendered hr", ".is-live-preview hr"]) {
        const border = await page.locator(selector).evaluate((el) => getComputedStyle(el).borderTop);
        check(border === `1px solid ${expected}`, `Horizontal rule ${state} in ${selector}; ${mode}; ${border}`);
      }
    };
    const setAccent = (hue) => page.evaluate((hue) => {
      document.body.style.setProperty("--accent-h", hue);
      document.body.style.setProperty("--accent-s", "100%");
      document.body.style.setProperty("--accent-l", "50%");
    }, hue);
    await checkRules("rgb(203, 76, 72)", "default");
    await setAccent(210);
    await checkRules("rgb(0, 128, 255)", "custom accent");
    const override = await page.addStyleTag({
      content: "body.css-settings-manager { --red-graphite-horizontal-rule-color: #f59e15; }",
    });
    await setAccent(270);
    await checkRules("rgb(245, 158, 21)", "override");
    await override.evaluate((el) => el.remove());
    await checkRules("rgb(128, 0, 255)", "reset");
    await page.evaluate(() => {
      for (const key of ["--accent-h", "--accent-s", "--accent-l"]) document.body.style.removeProperty(key);
    });
    for (const focused of [false, true]) {
      for (const left of [false, true]) {
        for (const right of [false, true]) {
          await page.evaluate(({ mode, focused, left, right }) => {
            document.body.className = `${mode} mod-macos show-ribbon is-hidden-frameless ${focused ? "is-focused" : ""}`;
            const workspace = document.querySelector(".workspace");
            workspace.classList.toggle("is-left-sidedock-open", left);
            workspace.classList.toggle("is-right-sidedock-open", right);
            document.querySelector(".workspace-ribbon").classList.toggle("is-collapsed", !left);
          }, { mode, focused, left, right });
          await page.mouse.move(1390, 990);
          await page.evaluate(() => {
            document.body.getBoundingClientRect();
            document.getAnimations().forEach((animation) => animation.finish());
          });
          const label = `${mode}; focused=${focused}, left=${left}, right=${right}`;
          const background = (await style(".workspace-leaf-content")).background;
          for (const selector of ["#h2-list-content", "#h2-paragraph-content"]) {
            const gap = await page.locator(selector).evaluate((el) => {
              const s = getComputedStyle(el);
              return { padding: parseFloat(s.paddingTop), lineHeight: parseFloat(s.lineHeight) };
            });
            check(gap.padding > 0 && gap.padding < gap.lineHeight / 2, `H2 needs a modest gap below its rule: ${selector}; ${label}`);
          }
          for (const selector of ["#h2-after-blank", "#h3-content"]) {
            const padding = await page.locator(selector).evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));
            check(padding === 0, `H2 spacing added an extra gap beyond its intended scope: ${selector}; ${label}`);
          }
          const readingGap = await page.locator("#reading-h2").evaluate((el) => parseFloat(getComputedStyle(el).marginBottom));
          check(readingGap > 0, `Reading H2 lost its native content spacing; ${label}`);
          for (const selector of [".markdown-rendered .is-unresolved", ".task-list-item", ".markdown-source-view .is-unresolved", ".HyperMD-task-line"]) {
            const s = await style(selector);
            check(contrast(s.color, background, s.opacity) >= 4.5, `Faint text: ${selector}; ${label}; ${s.color} on ${background}, opacity=${s.opacity}`);
          }
          for (const type of ["note", "tip", "warning", "danger", "quote", "example", "abstract"]) {
            const selector = `.callout[data-callout="${type}"]`;
            const title = await style(`${selector} .callout-title-inner`);
            const callout = await style(selector);
            const tint = await style(`${selector} .callout-title`, "::before");
            const paintedBackground = tint.content !== "none"
              ? composite(tint.background, background, tint.opacity)
              : background;
            check(contrast(title.color, paintedBackground) >= 4.5, `Callout title contrast: ${type}; ${label}`);
            if (type !== "quote") check(Math.max(...channels(title.color)) - Math.min(...channels(title.color)) > 5, `Missing callout title hue: ${type}; ${label}`);
            check(callout.background !== "rgba(0, 0, 0, 0)" || (tint.content !== "none" && tint.background !== "rgba(0, 0, 0, 0)" && tint.opacity > 0), `Missing callout tint: ${type}; ${label}`);
          }
          const ribbon = await style(".workspace-ribbon", "::before");
          check(ribbon.width === ribbon.nativeRibbonWidth, `Traffic-light backdrop protrudes beyond the ribbon; ${label}`);
          if (!left) {
            const rail = await style(".workspace-tab-header-container");
            check(ribbon.background === rail.background, `Traffic-light corner differs from the adjacent tab rail; ${label}`);
            const [cornerPixel, railPixel] = await cornerPixels(ribbon.nativeRibbonWidth);
            check(cornerPixel.every((value, index) => Math.abs(value - railPixel[index]) <= 1), `Painted traffic-light background is split at the ribbon boundary; ${label}`);
          }
          const ribbonBody = await style(".workspace-ribbon");
          const lightFrame = mode === "theme-light";
          check(channels(ribbonBody.background).every((v) => lightFrame ? v > 200 : v < 100), `Vertical ribbon lost its host palette; ${label}`);
          if (left) {
            check(channels(ribbon.background).every((v) => lightFrame ? v > 200 : v < 100), `Open-sidebar traffic-light corner lost its host palette; ${label}`);
          }
          check((await style("h5")).fontStyle !== (await style("h4")).fontStyle, `H4/H5 need distinct styles; ${label}`);
          await page.locator("#inactive").hover();
          const tab = await style("#inactive .workspace-tab-header-inner");
          const lightCenter = !mode.includes("red-graphite-dark-document");
          check(channels(tab.background).every((v) => lightCenter ? v > 200 : v < 100), `Tab hover palette; ${label}`);
          await page.locator(".sidebar-toggle-button .clickable-icon").hover();
          const corner = await style(".sidebar-toggle-button");
          const lightCorner = mode === "theme-light" || (mode === "theme-dark" && !right);
          check(channels(corner.background).every((v) => lightCorner ? v > 200 : v < 100), `Right corner palette; ${label}`);
          if (screenshotDirectory && focused && !left && !right) {
            await mkdir(resolve(screenshotDirectory), { recursive: true });
            await page.screenshot({ path: resolve(screenshotDirectory, `${mode.replaceAll(" ", "-")}.png`), fullPage: true });
          }
          scenarios++;
        }
      }
    }
  }
  for (const state of ["mod-windows", "mod-macos is-fullscreen", "mod-macos is-popout-window", "mod-macos is-mobile"]) {
    await page.evaluate((state) => {
      document.body.className = `theme-dark show-ribbon is-hidden-frameless ${state}`;
    }, state);
    const ribbon = await style(".workspace-ribbon", "::before");
    check(ribbon.width === ribbon.nativeRibbonWidth, `Traffic-light backdrop escaped its desktop macOS scope; ${state}`);
  }

  // Windows uses a plain SVG filled with currentColor, without .svg-icon.
  await page.setViewportSize({ width: 800, height: 420 });
  await page.evaluate(() => {
    document.body.innerHTML = `
      <div class="titlebar"><div class="titlebar-inner"><div class="titlebar-button-container mod-right">
        <div class="titlebar-button mod-minimize">−</div>
        <div class="titlebar-button mod-maximize">□</div>
        <div class="titlebar-button mod-close"><svg width="12" height="12"><path fill="currentColor" d="M1 2L2 1L6 5L10 1L11 2L7 6L11 10L10 11L6 7L2 11L1 10L5 6Z"/></svg></div>
      </div></div></div>
      <div class="app-container"><div class="horizontal-main-container"><div class="workspace"></div></div>
        <div class="status-bar"></div>
      </div>`;
  });
  const workspace = page.locator(".workspace");
  const preview = async (mode, state) => {
    if (screenshotDirectory) {
      await page.screenshot({ path: resolve(screenshotDirectory, `${mode.replaceAll(" ", "-")}-${state}.png`) });
    }
  };
  for (const mode of modes) {
    for (const focused of [false, true]) {
      const label = `Windows ${mode}; focused=${focused}`;
      await page.mouse.move(0, 200);
      await page.evaluate(({ mode, focused }) => {
        document.body.className = `${mode} mod-windows is-frameless is-hidden-frameless ${focused ? "is-focused" : ""}`;
        document.querySelector(".workspace").replaceChildren();
        document.querySelector(".status-bar").innerHTML = '<div class="status-bar-item mod-loading">Loading plugins…</div>';
      }, { mode, focused });
      const controls = ".titlebar-button-container.mod-right";
      const host = (await style("body")).background;
      const checkStartup = async () => {
        for (const selector of [controls, ".status-bar"]) {
          const item = await style(selector);
          // Conventional Light has a slightly tinted frame around the white workspace.
          const matchesFrame = mode === "theme-light" ? contrast(item.background, host) < 1.1 : item.background === host;
          check(matchesFrame, `Startup patch at ${selector}; ${label}; ${item.background} vs ${host}`);
          check(contrast(item.color, item.background) >= 4.5, `Startup contrast at ${selector}; ${label}`);
        }
      };
      await checkStartup();
      await page.evaluate(() => document.querySelector(".app-container").classList.add("mod-starting"));
      await checkStartup();
      if (focused) await preview(mode, "startup");
      await workspace.evaluate((el) => {
        el.innerHTML = `<div class="workspace-split mod-root"><div class="workspace-tabs mod-top mod-top-right-space mod-active" style="width:100%">
          <div class="workspace-tab-header-container"><div class="workspace-tab-header-container-inner">
            <div class="workspace-tab-header is-active"><div class="workspace-tab-header-inner"><div class="workspace-tab-header-inner-title">New tab</div></div></div>
            <div class="workspace-tab-header" id="other"><div class="workspace-tab-header-inner"><div class="workspace-tab-header-inner-title">Other note</div><div class="workspace-tab-header-inner-close-button">×</div></div></div>
          </div></div>
          <div class="workspace-leaf-content" data-type="empty"><div class="empty-state"><div class="empty-state-container"><div class="empty-state-action-list">
            <button class="text-icon-button mod-pill empty-state-action"><span class="text-button-label">New note</span><span class="empty-state-hotkey">Ctrl + N</span></button>
            <button class="text-icon-button mod-pill empty-state-action"><span class="text-button-label">Go to file</span><span class="empty-state-hotkey">Ctrl + O</span></button>
          </div></div></div></div>
        </div></div>`;
      });
      // The workspace can exist before plugin startup finishes.
      await checkStartup();
      await page.evaluate(() => {
        document.querySelector(".app-container").classList.remove("mod-starting");
        document.querySelector(".status-bar").textContent = "0 words";
      });
      const rail = (await style(".workspace-tab-header-container")).background;
      const documentBackground = (await style(".empty-state")).background;
      if (mode === "theme-dark") {
        check((await style(controls)).background === rail, `Loaded controls differ from rail; ${label}`);
        check((await style(".status-bar")).background === documentBackground, `Loaded status differs from document; ${label}`);
      }
      if (appCss.includes(".empty-state-hotkey")) {
        for (const hovered of [false, true]) {
          if (hovered) await page.locator(".empty-state-action").first().hover();
          const key = await style(".empty-state-hotkey");
          check(contrast(key.color, key.background) >= 4.5, `New tab shortcut contrast; ${label}; hovered=${hovered}`);
        }
      }
      await page.locator("#other").hover();
      const tab = await style("#other .workspace-tab-header-inner");
      check(tab.background !== rail && tab.background !== "rgba(0, 0, 0, 0)", `Invisible tab hover; ${label}`);
      const title = await style("#other .workspace-tab-header-inner-title");
      check(contrast(title.color, tab.background) >= 4.5, `Tab hover contrast; ${label}`);
      if (focused) await preview(mode, "tab");
      for (const right of [false, true]) {
        await workspace.evaluate((el, right) => el.classList.toggle("is-right-sidedock-open", right), right);
        if (right && mode === "theme-dark") {
          check((await style(controls)).background === host, `Open sidebar controls differ from frame; ${label}`);
          check((await style(".status-bar")).background === host, `Open sidebar status differs from frame; ${label}`);
        }
        await page.locator(".titlebar-button.mod-close").hover();
        const close = await style(".titlebar-button.mod-close");
        const fill = await page.locator(".mod-close path").evaluate((el) => getComputedStyle(el).fill);
        check(fill === "rgb(255, 255, 255)" && contrast(fill, close.background) >= 3, `Window close hover; ${label}; right=${right}`);
        if (focused && !right) await preview(mode, "close");
      }
      await workspace.evaluate((el) => el.classList.remove("is-right-sidedock-open"));
      scenarios++;
    }
  }
  scenarios += await checkReportedIssues({ page, theme, modes, style, contrast, channels, check, preview, pluginsPath });
  if (omnisearchCssPath) {
    const plugin = await page.addStyleTag({ content: await readFile(resolve(omnisearchCssPath), "utf8") });
    await page.setViewportSize({ width: 760, height: 360 });
    await page.evaluate(() => {
      const match = '<span class="suggestion-highlight omnisearch-highlight omnisearch-default-highlight">copperfinch</span>';
      const result = (title, excerpt) => `
        <div class="suggestion-item omnisearch-result"><div>
          <div class="omnisearch-result__title-container"><span class="omnisearch-result__title">
            <span>${title}</span><span class="omnisearch-result__extension">.md</span>
            <span class="omnisearch-result__counter">1 match</span></span></div>
          <div class="omnisearch-result__folder-path"><span>QA/Plugins/Harbor atlas</span></div>
          <div class="omnisearch-result__body">${excerpt}</div>
        </div></div>`;
      document.body.innerHTML = `
        <div class="modal-container"><div class="omnisearch-modal prompt">
          <div class="prompt-input-container"><input class="prompt-input" value="copperfinch"></div>
          <div class="prompt-results">
            ${result("North pier", `A ${match} perched on the last mooring post at sunrise.`)}
            ${result("West dunes", `A single ${match} feather on the boardwalk.`)}
          </div>
        </div></div>
        <div class="suggestion-item is-selected" id="plain-suggestion" hidden></div>`;
    });
    for (const pluginFirst of [false, true]) {
      if (pluginFirst) await theme.evaluate((el, plugin) => plugin.after(el), plugin);
      for (const mode of modes) {
        await page.evaluate((mode) => { document.body.className = mode; }, mode);
        for (const index of [0, 1]) {
          await page.locator(".omnisearch-result").evaluateAll((rows, index) => {
            rows.forEach((row, i) => row.classList.toggle("is-selected", i === index));
          }, index);
          const label = `${mode}, pluginFirst=${pluginFirst}, row=${index}`;
          const selected = ".omnisearch-result.is-selected";
          const bg = (await style(selected)).background;
          for (const part of ["title", "extension", "counter", "folder-path", "body", "body .suggestion-highlight"]) {
            const text = await style(`${selected} .omnisearch-result__${part}`);
            const ratio = contrast(text.color, bg, text.opacity);
            check(ratio >= 4.5, `Omnisearch ${part} contrast ${ratio.toFixed(2)}; ${label}`);
          }
          const other = await style(".omnisearch-result:not(.is-selected)");
          check(bg !== other.background && bg !== (await style("#plain-suggestion")).background, `Omnisearch selection fill; ${label}`);
          if (pluginFirst && index === 0) await preview(mode, "omnisearch");
          scenarios++;
        }
      }
    }
    await plugin.evaluate((el) => el.remove());
  }

  if (copilotCssPath) {
    // Copilot 4.2.0 uses aria-labelledby on the Lexical editor. Test both
    // stylesheet orders because the plugin can load before a theme refresh.
    const plugin = await page.addStyleTag({ content: await readFile(resolve(copilotCssPath), "utf8") });
    await page.setViewportSize({ width: 540, height: 136 });
    await page.evaluate(() => {
      document.body.innerHTML = `
        <div class="workspace-split"><div class="workspace-tabs" style="width:100%">
          <div class="workspace-leaf-content" tabindex="-1" style="padding:16px">
            <div class="tw-flex tw-w-full tw-flex-col tw-gap-0.5 tw-rounded-md tw-border tw-border-solid tw-border-border tw-px-1 tw-pb-1 tw-pt-2 tw-@container/chat-input">
              <div class="tw-relative">
                <span id="chat-label" class="tw-sr-only">Chat input</span>
                <div contenteditable="true" role="textbox" aria-labelledby="chat-label" data-lexical-editor="true"
                  class="tw-max-h-60 tw-min-h-[60px] tw-w-full tw-resize-none tw-overflow-y-auto tw-rounded-md tw-border-none tw-bg-transparent tw-px-2 tw-text-sm tw-text-normal tw-outline-none focus-visible:tw-ring-0">Ask anything</div>
              </div>
              <div class="tw-text-sm tw-text-muted tw-px-2">+　 Model</div>
            </div>
          </div>
        </div></div>`;
    });
    const editor = page.getByRole("textbox", { name: "Chat input" });
    for (const pluginFirst of [false, true]) {
      if (pluginFirst) await theme.evaluate((el, plugin) => plugin.after(el), plugin);
      for (const mode of modes) {
        for (const center of [false, true]) {
          for (const view of ["copilot-agent-chat-view", "copilot-chat-view"]) {
            await page.evaluate(({ mode, center, view }) => {
              document.body.className = mode;
              document.querySelector(".workspace-split").classList.toggle("mod-root", center);
              const leaf = document.querySelector(".workspace-leaf-content");
              leaf.dataset.type = view;
              leaf.focus();
            }, { mode, center, view });
            if (center) await page.keyboard.press("Tab");
            else await editor.click();
            const state = await editor.evaluate((el) => {
              const frame = el.closest('[class~="tw-@container/chat-input"]');
              const border = getComputedStyle(frame);
              const expected = document.createElement("span");
              expected.style.color = "var(--background-modifier-border-hover)";
              frame.append(expected);
              const match = border.borderTopColor === getComputedStyle(expected).color;
              expected.remove();
              return { match, focused: el.matches(":focus-visible"), outline: getComputedStyle(el).outlineColor };
            });
            const label = `${view}; ${mode}, center=${center}, pluginFirst=${pluginFirst}`;
            check(state.focused, `Copilot editor did not receive focus; ${label}`);
            check(state.outline === "rgba(0, 0, 0, 0)", `Copilot inner focus outline: ${state.outline}; ${label}`);
            check(state.match, `Copilot outer focus border; ${label}`);
            if (pluginFirst && view === "copilot-agent-chat-view") await preview(mode, center ? "chat-center" : "chat-sidebar");
            scenarios++;
          }
        }
      }
    }

    // Copilot measures a wrapper around each settings tab to decide which
    // ones to move to the overflow menu. Its divider follows the whole list.
    await page.setViewportSize({ width: 660, height: 124 });
    await page.evaluate(() => {
      const tabs = ["Basic", "BYOK", "Miyo", "Skills", "Connectors", "Commands", "Self-Host", "Advanced"];
      document.body.innerHTML = `
        <div class="tw-select-text" style="padding:24px 30px">
          <div class="tw-mb-4 tw-text-base tw-font-semibold">Copilot settings</div>
          <div class="tw-flex tw-flex-col">
            <div role="tablist" class="tw-relative tw-flex tw-min-w-0">
              ${tabs.map((label, i) => {
                const id = label.toLowerCase().replace("-", "").replace("commands", "command");
                return `<div class="tw-shrink-0"><div role="tab" id="tab-${id}" aria-controls="tabpanel-${id}" aria-selected="${i === 0}" tabindex="0"
                  class="tw-relative tw-flex tw-flex-row tw-items-center tw-h-8 tw-px-2 tw-py-1 tw-gap-1.5 tw-overflow-hidden tw-whitespace-nowrap tw-text-sm tw-border tw-border-solid tw-border-border tw-rounded-b-[2px] tw-rounded-t-sm tw-bg-primary hover:tw-border-interactive-accent focus-visible:tw-outline-none focus-visible:tw-ring-1 focus-visible:tw-ring-ring ${i === 0 ? "!tw-bg-interactive-accent tw-text-on-accent" : ""}">
                  <div class="tw-size-4 ${i === 0 ? "tw-max-w-[16px]" : "tw-max-w-0 tw-opacity-0"}">⚙</div><span class="tw-text-sm tw-font-medium">${label}</span>
                </div></div>`;
              }).join("")}
            </div>
            <div class="tw-w-full tw-border tw-border-solid"></div>
          </div>
        </div>
        <div role="tab" id="tab-other" aria-selected="false" hidden></div>`;
    });
    for (const pluginFirst of [true, false]) {
      if (!pluginFirst) await theme.evaluate((el, plugin) => el.after(plugin), plugin);
      for (const mode of modes) {
        await page.mouse.move(0, 0);
        await page.evaluate((mode) => {
          document.body.className = mode;
          document.activeElement.blur();
        }, mode);
        const label = `${mode}; pluginFirst=${pluginFirst}`;
        const background = (await style("body")).background;
        const selected = page.locator("#tab-basic");
        const divider = await page.locator('[role="tablist"] + div').evaluate((el) => getComputedStyle(el).borderTopColor);
        const active = await selected.evaluate((el) => getComputedStyle(el).borderBottom);
        check(active === "2px solid rgb(203, 76, 72)", `Copilot active tab indicator; ${label}`);
        check(divider === (mode === "theme-light" ? "rgb(235, 235, 235)" : "rgb(55, 59, 62)"), `Copilot settings divider; ${label}`);
        for (const selector of ["#tab-basic", "#tab-byok"]) {
          const tab = await style(selector);
          check(tab.background === "rgba(0, 0, 0, 0)" && contrast(tab.color, background) >= 4.5, `Copilot tab fill or contrast: ${selector}; ${label}`);
        }
        check((await style("#tab-other")).background === "rgba(0, 0, 0, 0)", `Copilot styles leaked to another tab; ${label}`);
        if (pluginFirst) await preview(mode, "copilot-settings");
        await page.locator("#tab-byok").hover();
        check((await style("#tab-byok")).color === (await style("#tab-basic")).color, `Copilot tab hover; ${label}`);
        await page.locator("#tab-byok").focus();
        await page.keyboard.press("Shift+Tab");
        check(await selected.evaluate((el) => el.matches(":focus-visible") && getComputedStyle(el).boxShadow.includes("rgb(203, 76, 72)")), `Copilot tab keyboard focus; ${label}`);
        scenarios++;
      }
    }
  }
} finally {
  await browser.close();
}
console.log(`${scenarios} appearance/sidebar/focus scenarios; ${errors.length} failures.`);
if (errors.length) console.log(errors.slice(0, 3).join("\n"));
assert.deepEqual([...new Set(errors.map((message) => message.split(";", 1)[0]))], [], "Appearance regressions (first occurrence of each failure)");
