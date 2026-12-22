import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export async function checkReportedIssues({ page, theme, modes, style, contrast, channels, check, preview, pluginsPath }) {
  let scenarios = 0;
  // Recreate the host surfaces separately from a light document on Dark.
  // Only load local plugin stylesheets. No vault data or plugin code is run.
  await page.setViewportSize({ width: 880, height: 520 });
  await page.evaluate(() => {
    document.body.innerHTML = `
      <div class="workspace-split mod-root" style="width:420px;height:100%">
        <div class="workspace-leaf-content" style="padding:20px;display:block">
          <div class="markdown-rendered">
            <h2>Harbor lights</h2><hr>
            <p>Field: <span class="dataview inline-field-key">status</span><span class="dataview inline-field-value">pending</span></p>
            <div class="mermaid"><svg width="300" height="50" viewBox="0 0 300 50" style="max-width:100%;height:auto">
              <text x="10" y="30" fill="var(--mermaid-text-color, currentColor)">Departure</text>
              <path d="M115 24H260" stroke="var(--mermaid-line-color, currentColor)" />
            </svg></div>
          </div>
        </div>
      </div>
      <div class="workspace-split mod-right-split" style="position:absolute;right:0;top:0;width:410px;height:90px">
        <div class="workspace-leaf-content" data-type="file-properties">
          <div class="metadata-container"><div class="metadata-property" data-property-key="aliases">
            <div class="metadata-property-key">Aliases</div>
            <div class="metadata-property-value" data-property-type="aliases"><div class="multi-select-container">
              <div class="multi-select-pill"><div class="multi-select-pill-content">Pier log</div></div>
            </div></div>
          </div></div>
        </div>
      </div>
      <div class="menu" style="top:320px;left:480px;width:300px"><div class="menu-scroll">
        <div class="menu-item"><div class="menu-item-title">Table view</div></div>
        <div class="menu-item selected"><div class="menu-item-title">Cards</div></div>
      </div></div>`;
  });
  for (const mode of modes) {
    await page.evaluate((mode) => { document.body.className = mode; }, mode);
    const menu = await style(".menu");
    const pill = await style(".multi-select-pill");
    const alias = await style(".multi-select-pill-content");
    check(contrast((await style(".menu-item-title")).color, menu.background) >= 4.5, `Bases menu; ${mode}`);
    check(contrast((await style(".selected .menu-item-title")).color, (await style(".menu-item.selected")).background) >= 4.5, `Bases selected view; ${mode}`);
    check(contrast(alias.color, pill.background) >= 4.5, `Sidebar alias; ${mode}`);
    const diagram = await page.evaluate(() => {
      const svg = document.querySelector(".mermaid svg");
      const h2 = document.querySelector("h2");
      const measure = () => [svg.getBoundingClientRect().width, getComputedStyle(h2).paddingBottom];
      const before = measure();
      const label = getComputedStyle(svg.querySelector("text")).fill;
      const line = getComputedStyle(svg.querySelector("path")).stroke;
      document.body.style.setProperty("--red-graphite-mermaid-scale", "1.5");
      const larger = measure();
      document.body.style.removeProperty("--red-graphite-mermaid-scale");
      document.body.style.setProperty("--red-graphite-h2-rule-gap", "0em");
      const reset = measure();
      document.body.style.removeProperty("--red-graphite-h2-rule-gap");
      return { before, larger, reset, label, line };
    });
    const bg = (await style(".mod-root .workspace-leaf-content")).background;
    check(contrast(diagram.label, bg) >= 4.5 && contrast(diagram.line, bg) >= 3, `Mermaid contrast; ${mode}`);
    check(diagram.larger[0] > diagram.before[0] && diagram.before[0] === diagram.reset[0], `Mermaid scale and reset; ${mode}`);
    check(diagram.before[1] === diagram.larger[1] && diagram.reset[1] === "0px", `Independent H2 gap; ${mode}`);
    scenarios++;
  }

  if (pluginsPath) {
    const plugins = [];
    for (const id of ["dataview", "various-complements"]) {
      plugins.push(await page.addStyleTag({ content: await readFile(resolve(pluginsPath, id, "styles.css"), "utf8") }));
    }
    await page.evaluate(() => {
      const cls = "various-complements__suggestion-item";
      document.body.insertAdjacentHTML("beforeend", `
        <div class="suggestion-container" style="position:absolute;left:480px;top:100px;width:315px"><div class="suggestion">
          ${["current-file", "internal-link"].map((source, i) => `
            <div class="suggestion-item ${cls} ${cls}__${source} ${i ? cls + "__phantom" : ""}">
              <div><div>Graphite ${i + 1}</div><div class="${cls}__description">QA/Plugins/Various Complements</div></div>
            </div>`).join("")}
        </div></div>`);
    });
    for (const pluginFirst of [false, true]) {
      if (pluginFirst) await theme.evaluate((el, plugin) => plugin.after(el), plugins.at(-1));
      for (const mode of modes) {
        await page.evaluate((mode) => { document.body.className = mode; }, mode);
        const label = `${mode}, pluginFirst=${pluginFirst}`;
        for (const part of ["key", "value"]) {
          const field = await style(`.dataview.inline-field-${part}`);
          check(contrast(field.color, field.background) >= 4.5, `Dataview ${part}; ${label}`);
        }
        for (const index of [0, 1]) {
          await page.locator(".suggestion-item").evaluateAll((rows, index) => {
            rows.forEach((el, i) => el.classList.toggle("is-selected", i === index));
          }, index);
          const row = await style(".suggestion-item.is-selected");
          const detail = await style(".is-selected .various-complements__suggestion-item__description");
          check(contrast(detail.color, row.background, row.opacity * detail.opacity) >= 4.5, `Various Complements subtitle; ${label}, row=${index}`);
          // The plugin supplies a black SVG and inverts its channels via ::before.
          const icon = await page.locator(".suggestion-item.is-selected").evaluate((el) => {
            const s = getComputedStyle(el, "::before");
            return { value: 255 * Number(s.filter.match(/invert\(([\d.]+)\)/)?.[1]), opacity: Number(s.opacity) };
          });
          const gray = Array(3).fill(icon.value).join(", ");
          check(contrast(`rgb(${gray})`, row.background, row.opacity * icon.opacity) >= 3, `Various Complements icon; ${label}, row=${index}`);
          if (pluginFirst && index === 0) await preview(mode, "suggestions");
          scenarios++;
        }
      }
    }
    for (const plugin of plugins) await plugin.evaluate((el) => el.remove());
  }

  for (const width of [390, 844]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 390 });
    for (const mode of modes) {
      await page.evaluate((mode) => {
        document.body.className = `${mode} is-mobile is-ios is-phone is-floating-nav`;
        document.body.innerHTML = `<div class="workspace-drawer mod-left"><div class="workspace-drawer-inner">
          <div class="workspace-drawer-active-tab-container"><div class="workspace-leaf-content">
            <div class="nav-buttons-container">Files</div>
          </div></div>
        </div></div>`;
      }, mode);
      const drawer = await style(".workspace-drawer");
      const inner = await style(".workspace-drawer-inner");
      const fade = await page.locator(".nav-buttons-container").evaluate((el) => getComputedStyle(el, "::after").backgroundImage);
      const dark = mode.includes("theme-dark");
      const label = `${mode}, width=${width}`;
      check(channels(drawer.background).every((c) => dark ? c < 100 : c > 200) && inner.background === drawer.background, `Mobile drawer palette; ${label}`);
      check(fade === "none" || fade.includes(drawer.background), `Mobile drawer fade; ${label}`);
      scenarios++;
    }
  }
  return scenarios;
}
