import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";
const { base, email, password } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-122-legal-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  const page = await browser.newPage();
  await page.goto(base + "/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(base + "/admin");
  await page.goto(base + "/admin/cumplimiento-legal");
  await page.getByRole("heading", { name: "Cumplimiento legal" }).waitFor();
  await page.getByLabel("Nuevo documento").selectOption("PRIVACY");
  await page.getByRole("button", { name: "Vista previa", exact: true }).click();
  await page.getByText("Vista previa interna · sin aprobar").waitFor();
  await page.getByLabel("Contenido").fill('<img src=x onerror="window.legalXss=1">');
  assert.equal(await page.evaluate(() => window.legalXss), undefined);
  assert.equal(await page.locator(".legal-preview img").count(), 0);
  await page.getByRole("button", { name: "Crear borrador", exact: true }).click();
  await page.getByRole("button", { name: "Solicitar revisión", exact: true }).click();
  await page.getByRole("button", { name: "Devolver a borrador", exact: true }).click();
  await page.getByRole("heading", { name: /Editar Política de privacidad · v2/ }).waitFor();
  await page.getByRole("heading", { name: "Actividad reciente" }).waitFor();
  await page.getByText(/Administración ficticia · Devuelto a borrador/).waitFor();
  await page.addScriptTag({ content: axe.source });
  for (const width of [375, 1440]) for (const theme of ["Claro", "Oscuro"]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("button", { name: /^Tema de la interfaz:/ }).click();
    await page.getByRole("menuitemradio", { name: theme, exact: true }).click();
    const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map(x => x.id + ": " + x.nodes.map(n => n.target.join(" ")).join(", ")));
    assert.deepEqual(violations, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: `${output}/legal-${width}-${theme}.png`, fullPage: true });
  }
  console.log("Centro legal: vista previa segura, móvil/escritorio, claro/oscuro y cuatro auditorías axe verificadas.");
} finally { await browser.close(); }
