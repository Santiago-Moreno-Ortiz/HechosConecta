import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";
const { base, participant, manager } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-authority-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  for (const [identity, path] of [[participant, "/cuenta/privacidad"], [manager, "/admin/cumplimiento-legal"]]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base + "/login");
    await page.getByLabel("Correo electrónico").fill(identity.email);
    await page.getByLabel("Contraseña", { exact: true }).fill(identity.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(base + (path.startsWith("/admin") ? "/admin" : "/inicio"));
    await page.goto(base + path);
    if (path.startsWith("/cuenta")) {
      await page.getByText("Propiedad intelectual · versión 1").click();
      await page.getByText(/CONTENIDO PUBLICADO/).waitFor();
      assert.equal(await page.evaluate(() => window.xss), undefined);
    } else {
      await page.getByRole("heading", { name: "Designaciones institucionales" }).waitFor();
      await page.getByRole("heading", { name: "Registrar designación verificada" }).waitFor();
    }
    await page.addScriptTag({ content: axe.source });
    for (const width of [375, 1440]) for (const theme of ["Claro", "Oscuro"]) {
      await page.setViewportSize({ width, height: 900 });
      await page.getByRole("button", { name: /^Tema de la interfaz:/ }).click();
      await page.getByRole("menuitemradio", { name: theme, exact: true }).click();
      const issues = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`));
      assert.deepEqual(issues, []);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.screenshot({ path: `${output}/authority-${path.startsWith("/cuenta") ? "participant" : "admin"}-${width}-${theme}.png`, fullPage: true });
    }
    await context.close();
  }
  console.log("Autoridad: participante y administración, dos anchuras y temas, ocho comprobaciones axe.");
} finally { await browser.close(); }
