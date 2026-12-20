import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright-core";
import axe from "axe-core";

const { base, email, password, name } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-admin-reports-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  await page.goto(base + "/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(base + "/inicio");
  await page.goto(base + "/admin/informes?type=users");
  await page.getByRole("heading", { name: "Informes", exact: true }).waitFor();
  for (const title of ["Usuarios", "Formación", "Multimedia", "Empleo"]) assert.ok(await page.getByRole("link", { name: new RegExp(title) }).count() > 0, `falta ${title}`);

  const search = page.getByRole("textbox", { name: "Buscar" });
  await search.fill(name);
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await page.waitForURL(/q=Administrador/);
  assert.ok((await page.locator("tbody").innerText()).includes(name));

  const axeViolations = [];
  await page.addScriptTag({ content: axe.source });
  for (const width of [375, 1440]) for (const theme of ["light", "dark"]) {
    await page.setViewportSize({ width, height: 900 });
    const trigger = page.getByRole("button", { name: /^Tema de la interfaz:/ });
    if (await page.locator("html").getAttribute("data-theme") !== theme) {
      await trigger.click();
      await page.getByRole("menuitemradio", { name: theme === "light" ? "Claro" : "Oscuro", exact: true }).click();
    }
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--brand-primary").trim()), "#69b2e6");
    const overflow = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, elements: [...document.querySelectorAll("body *")].filter(element => element.getBoundingClientRect().right > innerWidth + 1).slice(0, 8).map(element => ({ tag: element.tagName, className: typeof element.className === "string" ? element.className : "", right: Math.round(element.getBoundingClientRect().right), text: element.textContent?.trim().slice(0, 50) })) }));
    assert.equal(overflow.scroll > overflow.width, false, `${width}px ${theme}: desbordamiento ${JSON.stringify(overflow)}`);
    const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map(item => `${item.id}: ${item.nodes.map(node => node.target.join(" ")).join(", ")}`));
    axeViolations.push(...violations.map(value => `${width}px ${theme}: ${value}`));
    await page.screenshot({ path: join(output, `informe-usuarios-${width}-${theme}.png`), fullPage: true });
  }
  assert.deepEqual(axeViolations, []);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Descargar CSV" }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), "informe-usuarios.csv");
  const path = join(output, download.suggestedFilename());
  await download.saveAs(path);
  const contents = await readFile(path);
  assert.equal(contents.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])), true, "CSV UTF-8 con BOM para Excel");
  assert.ok(contents.toString("utf8").includes(name));
  assert.ok(contents.toString("utf8").includes(";"));

  for (const [type, title] of [["training", "Formación"], ["media", "Multimedia"], ["employment", "Empleo"]]) {
    await page.goto(`${base}/admin/informes?type=${type}`);
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
  }
  console.log("Chrome: cuatro informes, filtro de usuarios desde el servidor, descarga CSV real con BOM/Excel, dos temas, 375/1440 px y cuatro auditorías axe sin incidencias.");
  await context.close();
} finally {
  await browser.close();
}
