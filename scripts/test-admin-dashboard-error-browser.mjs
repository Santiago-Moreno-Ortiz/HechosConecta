import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright-core";

const { base, email, password } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-admin-error-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base + "/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(base + "/inicio");
  await page.goto(base + "/admin");
  const message = "No se pudieron consultar los indicadores. Vuelve a intentarlo.";
  await page.getByRole("alert").getByText(message).waitFor();
  assert.ok(await page.getByRole("button", { name: "Reintentar" }).count());
  const body = await page.locator("body").innerText();
  for (const secret of ["P1001", "Course_phase10_error_test", "postgresql://", "relation \"Course\""]) assert.equal(body.includes(secret), false, `la interfaz reveló detalles internos: ${secret}`);
  await page.screenshot({ path: join(output, "admin-error-controlado.png"), fullPage: true });
  await writeFile(process.env.HECHOS_ERROR_READY, "visible");

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try { await readFile(process.env.HECHOS_ERROR_RESTORED); break; }
    catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  await page.getByRole("button", { name: "Reintentar" }).click();
  await page.reload();
  await page.getByRole("heading", { name: "Administración", exact: true }).waitFor();
  assert.ok(await page.getByText(/Datos consultados desde PostgreSQL/).count(), "el panel recuperado debe mostrar el origen real de los indicadores");
  assert.equal(await page.getByRole("alert").getByText(message).count(), 0, "el error temporal debe desaparecer al recuperarse el panel");
  console.log("Error temporal mostrado sin detalles internos; tras restablecer PostgreSQL aislado, la recarga recuperó el panel.");
  await context.close();
} finally {
  await browser.close();
}
