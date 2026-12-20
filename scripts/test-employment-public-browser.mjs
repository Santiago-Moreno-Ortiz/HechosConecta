import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";

const { base, email, password, offerId } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-employment-public-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
const violations = [];
let outboundRequests = 0;
let outboundReferer = null;
try {
  const context = await browser.newContext();
  await context.route("https://jobs.example.test/**", async route => {
    outboundRequests++;
    outboundReferer = route.request().headers().referer ?? null;
    await route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Destino externo simulado</title><h1>Formulario externo de prueba</h1>" });
  });
  const page = await context.newPage();
  await page.goto(base + "/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(base + "/inicio");
  await page.getByRole("link", { name: "Empleo", exact: true }).click();
  await page.getByRole("heading", { name: "Empleo", exact: true }).waitFor();
  await page.getByRole("searchbox", { name: "Buscar ofertas" }).fill("Educadora visual Chrome");
  await page.getByLabel("Modalidad").selectOption("REMOTE");
  await page.getByLabel("Jornada").selectOption("PART_TIME");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await page.getByRole("link", { name: "Educadora visual Chrome" }).waitFor();
  await page.getByRole("link", { name: "Ver oferta" }).click();
  await page.waitForURL(`${base}/empleo/${offerId}`);
  await page.getByRole("heading", { name: "Educadora visual Chrome", exact: true }).waitFor();
  const apply = page.getByRole("link", { name: /Postularme/ });
  assert.equal(await apply.getAttribute("target"), "_blank");
  assert.equal(await apply.getAttribute("rel"), "noopener noreferrer");
  assert.equal(await apply.getAttribute("referrerpolicy"), "no-referrer");
  const popupPromise = page.waitForEvent("popup");
  await apply.click();
  const popup = await popupPromise;
  await popup.waitForLoadState();
  assert.equal(popup.url(), "https://jobs.example.test/apply");
  assert.equal(await popup.evaluate(() => window.opener === null), true);
  assert.equal(outboundRequests, 1);
  assert.equal(outboundReferer, null);
  await popup.close();

  for (const width of [375, 1440]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 900 });
    const trigger = page.getByRole("button", { name: /^Tema de la interfaz:/ });
    if (await page.locator("html").getAttribute("data-theme") !== theme) {
      await trigger.click();
      await page.getByRole("menuitemradio", { name: theme === "light" ? "Claro" : "Oscuro", exact: true }).click();
    }
    for (const path of ["/empleo?q=Educadora%20visual%20Chrome&modalidad=REMOTE&jornada=PART_TIME", `/empleo/${offerId}`]) {
      await page.goto(base + path);
      await page.getByRole("heading", { name: path.startsWith("/empleo/") ? "Educadora visual Chrome" : "Empleo", exact: true }).waitFor();
      await page.addScriptTag({ content: axe.source });
      const issues = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map(item => `${item.id}: ${item.nodes.map(node => node.target.join(" ")).join(", ")}`));
      violations.push(...issues.map(issue => `${path} ${width}px ${theme}: ${issue}`));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${path} overflow ${width}px ${theme}`);
      await page.screenshot({ path: `${output}/empleo-publico-${path.startsWith("/empleo/") ? "detalle" : "catalogo"}-${width}-${theme}.png`, fullPage: true });
    }
  }
  assert.deepEqual(violations, []);
  console.log("Chrome: sesión participante, navegación, búsqueda/filtros, detalle y enlace externo seguros; catálogo/detalle en 375/1440 px y claro/oscuro, 8 auditorías axe sin incidencias.");
  await context.close();
} finally { await browser.close(); }
