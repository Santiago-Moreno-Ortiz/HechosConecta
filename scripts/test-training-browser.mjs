import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";
const { base, admin, member } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-training-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
const issues = [];
let played = false;
try {
  for (const [role, cookie, paths] of [["admin", admin, ["/admin/formacion"]], ["participante", member, ["/formacion", "/formacion/curso-visual"]]]) {
    const context = await browser.newContext();
    await context.addCookies(cookie.split("; ").map(part => { const i = part.indexOf("="); return { url: base.replace("http:", "https:") + "/", name: part.slice(0, i), value: part.slice(i + 1), secure: true, httpOnly: true }; }));
    const page = await context.newPage();
    page.on("pageerror", error => issues.push(error.message));
    for (const width of [375, 1440]) for (const theme of ["light", "dark"]) for (const path of paths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base + path);
      await page.getByRole("heading", { level: 1 }).waitFor();
      if (path === "/admin/formacion") await page.getByRole("heading", { name: "Categorías" }).waitFor();
      if (path === "/formacion/curso-visual") {
        if (!played) {
          const player = page.locator("video");
          await player.evaluate(video => video.play());
          await page.waitForFunction(() => document.querySelector("video")?.currentTime > 0);
          await player.evaluate(video => video.pause());
          played = true;
        }
        await page.getByRole("link", { name: "Lección siguiente →" }).click();
        await page.getByRole("heading", { name: "Segunda lección" }).waitFor();
        await page.getByRole("link", { name: "← Lección anterior" }).click();
        await page.getByRole("heading", { name: "Primera lección" }).waitFor();
      }
      const trigger = page.getByRole("button", { name: /^Tema de la interfaz:/ });
      if (await page.locator("html").getAttribute("data-theme") !== theme) { await trigger.click(); await page.getByRole("menuitemradio", { name: theme === "light" ? "Claro" : "Oscuro", exact: true }).click(); }
      await page.addScriptTag({ content: axe.source });
      const report = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map(x => x.id + " " + x.nodes.map(n => n.target.join(" ")).join(", ")));
      issues.push(...report.map(issue => `${path} ${width} ${theme}: ${issue}`));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (overflow) issues.push(`${path} ${width} ${theme}: desbordamiento horizontal`);
      await page.screenshot({ path: `${output}/formacion-${role}-${path.split("/").length}-${width}-${theme}.png`, fullPage: true });
    }
    await context.close();
  }
  assert.deepEqual(issues, []);
  console.log("Formación: 12 comprobaciones visuales y axe en escritorio y móvil, claro y oscuro.");
} finally { await browser.close(); }
