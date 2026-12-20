import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";

const { base, email, password, expected } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-admin-dashboard-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
const violations = [];
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base + "/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(base + "/inicio");
  await page.goto(base + "/admin");
  await page.getByRole("heading", { name: "Administración", exact: true }).waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("href")), "#contenido");
  for (const label of ["Usuarios", "Formación", "Multimedia", "Empleo", "Accesos rápidos", "Almacenamiento local", "Plazo vencido"]) {
    assert.equal(await page.getByText(label, { exact: true }).count() > 0, true, `falta indicador ${label}`);
  }
  async function metric(label) {
    return (await page.getByText(label, { exact: true }).locator("..").locator("dd").innerText()).split("\n", 1)[0];
  }
  assert.equal(await metric("Usuarios registrados"), String(expected.users.total));
  assert.equal(await metric("Cursos totales"), String(expected.training.total));
  assert.equal(await metric("Recursos totales"), String(expected.multimedia.total));
  assert.equal(await metric("Ofertas totales"), String(expected.employment.total));
  assert.ok(Number.parseFloat(await page.locator("dd small").first().evaluate(element => getComputedStyle(element).fontSize)) <= 14, "las definiciones de métricas deben conservar tamaño de texto de cuerpo");
  assert.equal((await page.locator("body").innerText()).includes(email), false);

  await page.addScriptTag({ content: axe.source });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [375, 1440]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 900 });
    const trigger = page.getByRole("button", { name: /^Tema de la interfaz:/ });
    if (await page.locator("html").getAttribute("data-theme") !== theme) {
      await trigger.click();
      await page.getByRole("menuitemradio", { name: theme === "light" ? "Claro" : "Oscuro", exact: true }).click();
    }
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--brand-primary").trim()), "#69b2e6");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}px ${theme}: overflow`);
    const shortcut = page.locator("a.feature-link").first();
    await shortcut.hover();
    assert.equal(await shortcut.evaluate(element => getComputedStyle(element).textDecorationLine), "none", `hover de acceso ${width}px ${theme}`);
    await shortcut.focus();
    assert.equal(await shortcut.evaluate(element => getComputedStyle(element).textDecorationLine), "none", `foco de acceso ${width}px ${theme}`);
    if (width === 1440) {
      const navigation = page.locator(".rail nav a").first();
      await navigation.hover();
      assert.equal(await navigation.evaluate(element => getComputedStyle(element).textDecorationLine), "none", `hover de navegación ${theme}`);
    }
    const report = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map(item => `${item.id}: ${item.nodes.map(node => node.target.join(" ")).join(", ")}`));
    violations.push(...report.map(item => `${width}px ${theme}: ${item}`));
    await page.screenshot({ path: `${output}/panel-admin-${width}-${theme}.png`, fullPage: true });
  }
  assert.deepEqual(violations, []);
  console.log("Chrome panel administrativo: métricas coinciden con PostgreSQL, sin datos privados; claro/oscuro, 375/1440 px, foco de teclado y cuatro auditorías axe sin incidencias.");
  await context.close();
} finally {
  await browser.close();
}
