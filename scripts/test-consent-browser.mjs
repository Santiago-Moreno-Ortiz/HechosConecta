import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";
const { base, account } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-consent-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  const page = await browser.newPage();
  await page.goto(base + "/login");
  await page.getByLabel("Correo electrónico").fill(account.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(base + "/inicio");
  await page.goto(base + "/cuenta/privacidad");
  await page.getByRole("heading", { name: "Mis preferencias y consentimientos" }).waitFor();
  await page.getByRole("radio", { name: "Oscuro", exact: true }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  await page.reload();
  await page.getByRole("radio", { name: "Oscuro", exact: true }).waitFor();
  assert.equal(await page.getByRole("radio", { name: "Oscuro", exact: true }).isChecked(), true);
  await page.getByRole("button", { name: "Retirar consentimiento para Finalidad ficticia de integración" }).click();
  await page.getByText("Has retirado tu consentimiento.").waitFor();
  await page.getByRole("button", { name: "Otorgar consentimiento para Finalidad ficticia de integración" }).click();
  await page.getByText("Tu elección se ha guardado.").waitFor();
  assert.equal(await page.evaluate(() => window.consentXss), undefined);
  await page.addScriptTag({ content: axe.source });
  for (const width of [375, 1440]) for (const theme of ["Claro", "Oscuro"]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("radio", { name: theme, exact: true }).click();
    await page.waitForFunction(value => document.documentElement.dataset.theme === value, theme === "Claro" ? "light" : "dark");
    const issues = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`));
    assert.deepEqual(issues, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: `${output}/consent-${width}-${theme}.png`, fullPage: true });
  }
  await page.route("**/api/cuenta/consentimientos", route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "fallo ficticio" }) }));
  await page.reload();
  await page.getByText("No se pudieron cargar tus consentimientos.").waitFor();
  assert.equal((await page.locator("body").innerText()).includes("fallo ficticio"), false);
  await page.unroute("**/api/cuenta/consentimientos");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await page.getByRole("button", { name: "Retirar consentimiento para Finalidad ficticia de integración" }).waitFor();
  console.log("Preferencias y finalidad ficticia: otorgamiento, retirada, persistencia del tema y cuatro auditorías axe.");
} finally { await browser.close(); }
