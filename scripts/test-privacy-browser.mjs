import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";
const { base, email, password } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-privacy-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  const page = await browser.newPage();
  await page.goto(base + "/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(base + "/inicio");
  await page.getByLabel("Menú de cuenta").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Privacidad y derechos", exact: true }).click();
  await page.waitForURL(base + "/cuenta/privacidad");
  await page.getByRole("heading", { name: "Privacidad y derechos", exact: true }).waitFor();
  assert.equal(await page.locator("main").count(), 1);
  assert.equal(await page.getByRole("button", { name: /^Tema de la interfaz:/ }).count(), 1);
  assert.ok(await page.getByRole("contentinfo").count() <= 1);
  await page.addScriptTag({ content: axe.source });
  for (const width of [375, 1440]) for (const theme of ["Claro", "Oscuro"]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("button", { name: /^Tema de la interfaz:/ }).click();
    await page.getByRole("menuitemradio", { name: theme, exact: true }).click();
    const issues = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`));
    assert.deepEqual(issues, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    const overlap = await page.evaluate(() => {
      const title = document.querySelector(".participant-brand .brand-title")?.getBoundingClientRect();
      const switcher = document.querySelector(".toolbar .switcher")?.getBoundingClientRect();
      return { title: title?.toJSON(), switcher: switcher?.toJSON(), overlaps: Boolean(title && switcher && title.right > switcher.left + 1 && title.left < switcher.right - 1 && title.bottom > switcher.top + 1 && title.top < switcher.bottom - 1) };
    });
    assert.equal(overlap.overlaps, false, `La marca se solapa: ${JSON.stringify(overlap)}`);
    await page.screenshot({ path: `${output}/privacidad-${width}-${theme}.png`, fullPage: true });
  }
  console.log("Privacidad: cuenta por teclado, 375/1440 px, claro/oscuro y cuatro auditorías axe verificadas.");
} finally { await browser.close(); }
