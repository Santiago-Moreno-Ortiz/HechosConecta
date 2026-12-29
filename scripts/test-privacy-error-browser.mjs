import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const { base, participant } = JSON.parse(await new Response(process.stdin).text());
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  const page = await browser.newPage();
  await page.goto(base + "/login");
  await page.getByLabel("Correo electrónico").fill(participant.email);
  await page.getByLabel("Contraseña", { exact: true }).fill(participant.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(base + "/inicio");
  await page.goto(base + "/cuenta/privacidad");
  await page.getByText("No se pudo cargar la información de privacidad. Vuelve a intentarlo.").waitFor();
  assert.equal(await page.getByRole("button", { name: "Reintentar" }).count(), 1);
  assert.equal((await page.locator("body").innerText()).includes("LegalWorkflowEvent"), false);
} finally { await browser.close(); }
