import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";

const { base, email, password, participantEmail, participantPassword } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-employment-shots";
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
  await page.goto(base + "/admin/empleo");
  await page.getByRole("heading", { name: "Empleo", exact: true }).waitFor();
  await page.getByRole("button", { name: "Crear oferta" }).click();
  const form = page.locator("form.employment-form");
  await form.getByLabel("Puesto").fill("Orientador Chrome de prueba");
  await form.getByLabel("Empresa u organización").fill("Asociación ficticia");
  await form.getByLabel("Ubicación").fill("Burgos");
  await form.getByLabel("Descripción").fill("Acompañamiento a participantes.");
  await form.getByLabel("Requisitos").fill("Experiencia de atención.");
  await form.getByLabel("Enlace HTTPS para postularse").fill("https://jobs.example.test/chrome");
  const createResponsePromise = page.waitForResponse(response => response.url().endsWith("/api/admin/empleo") && response.request().method() === "POST");
  await form.getByRole("button", { name: "Guardar borrador" }).click();
  const createdOffer = await (await createResponsePromise).json();
  await page.getByRole("status").filter({ hasText: "Borrador guardado" }).waitFor();
  await form.getByRole("button", { name: "Previsualizar" }).click();
  await page.getByRole("article", { name: "Vista previa de la oferta" }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Ver enlace externo" }).getAttribute("target"), "_blank");

  const card = page.locator(".employment-card").filter({ hasText: "Orientador Chrome de prueba" });
  let responsePromise = page.waitForResponse(response => response.url().endsWith("/publish") && response.request().method() === "POST");
  await card.getByRole("button", { name: "Publicar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirmar" }).click();
  assert.equal((await responsePromise).status(), 200);
  await page.getByRole("status").filter({ hasText: "Oferta publicada" }).waitFor();

  const participantContext = await browser.newContext();
  const participantPage = await participantContext.newPage();
  await participantPage.goto(base + "/login");
  await participantPage.getByLabel("Correo electrónico").fill(participantEmail);
  await participantPage.getByLabel("Contraseña", { exact: true }).fill(participantPassword);
  await participantPage.getByRole("button", { name: "Entrar" }).click();
  await participantPage.waitForURL(base + "/inicio");
  await participantPage.goto(base + "/empleo?q=Orientador%20Chrome%20de%20prueba");
  await participantPage.keyboard.press("Tab");
  assert.equal(await participantPage.evaluate(() => document.activeElement?.getAttribute("href")), "#contenido");
  const publicOffer = participantPage.getByRole("link", { name: "Orientador Chrome de prueba", exact: true }).first();
  await publicOffer.waitFor();
  await publicOffer.click();
  await participantPage.getByRole("heading", { name: "Orientador Chrome de prueba", exact: true }).waitFor();
  assert.equal(await participantPage.getByRole("link", { name: /Postularme/ }).getAttribute("href"), "https://jobs.example.test/chrome");

  await card.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Descripción").fill("Descripción actualizada durante la prueba.");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await page.getByRole("status").filter({ hasText: "Borrador guardado" }).waitFor();
  responsePromise = page.waitForResponse(response => response.url().endsWith("/withdraw") && response.request().method() === "POST");
  await card.getByRole("button", { name: "Retirar" }).click();
  const confirmDialog = page.getByRole("dialog");
  await confirmDialog.waitFor();
  await page.keyboard.press("Tab");
  const confirmButton = confirmDialog.getByRole("button", { name: "Confirmar" });
  assert.equal(await confirmButton.evaluate(element => document.activeElement === element), true);
  await page.keyboard.press("Enter");
  assert.equal((await responsePromise).status(), 200);
  await page.getByRole("status").filter({ hasText: "Oferta retirada" }).waitFor();
  await participantPage.goto(base + "/empleo?q=Orientador%20Chrome%20de%20prueba");
  assert.equal(await participantPage.getByRole("link", { name: "Orientador Chrome de prueba", exact: true }).count(), 0);
  responsePromise = page.waitForResponse(response => response.url().endsWith("/archive") && response.request().method() === "POST");
  await card.getByRole("button", { name: "Archivar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirmar" }).click();
  assert.equal((await responsePromise).status(), 200);
  await page.getByRole("status").filter({ hasText: "Oferta archivada" }).waitFor();
  await participantPage.goto(base + "/empleo?q=Orientador%20Chrome%20de%20prueba");
  assert.equal(await participantPage.getByRole("link", { name: "Orientador Chrome de prueba", exact: true }).count(), 0);
  await participantPage.goto(base + "/empleo/" + createdOffer.id);
  assert.equal(await participantPage.getByRole("link", { name: /Postularme/ }).count(), 0);
  assert.equal((await participantPage.locator("body").innerText()).includes("Asociación ficticia"), false);

  await page.addScriptTag({ content: axe.source });
  for (const width of [375, 1440]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 900 });
    const themeButton = page.getByRole("button", { name: /^Tema de la interfaz:/ });
    if (await page.locator("html").getAttribute("data-theme") !== theme) {
      await themeButton.click();
      await page.getByRole("menuitemradio", { name: theme === "light" ? "Claro" : "Oscuro", exact: true }).click();
    }
    const report = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map(item => `${item.id}: ${item.nodes.map(node => node.target.join(" ")).join(", ")}`));
    violations.push(...report.map(item => `${width}px ${theme}: ${item}`));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}px ${theme} overflow`);
    await page.screenshot({ path: `${output}/empleo-${width}-${theme}.png`, fullPage: true });
  }
  assert.deepEqual(violations, []);
  console.log("Chrome completó administración y recorrido del participante; la oferta publicada apareció y dejó de estar disponible tras retirar/archivar; primer foco por teclado correcto; 375/1440 px, claro/oscuro y 4 auditorías axe sin incidencias.");
  await participantContext.close();
  await context.close();
} finally { await browser.close(); }
