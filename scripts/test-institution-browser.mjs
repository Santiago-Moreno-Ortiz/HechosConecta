import assert from "node:assert/strict";
import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import axe from "axe-core";

const { base, adminCookie, memberCookie, sample } = JSON.parse(await new Response(process.stdin).text());
const image = Buffer.from(sample, "base64");
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? await mkdtemp(join(tmpdir(), "hechos-institution-shots-"));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
const failures = [];
let audits = 0;
let captures = 0;

async function pageFor(cookie = "") {
  const context = await browser.newContext();
  await context.addCookies(cookie.split("; ").filter(Boolean).map(part => {
    const split = part.indexOf("=");
    return { url: base.replace("http:", "https:") + "/", name: part.slice(0, split), value: part.slice(split + 1), httpOnly: true, secure: true };
  }));
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", problem => failures.push(problem.name + " en " + new URL(page.url()).pathname));
  return page;
}

async function audit(page, label) {
  await page.addScriptTag({ content: axe.source });
  const failuresForPage = await page.evaluate(async () => {
    const result = await window.axe.run(document,
      { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return result.violations.flatMap(issue => issue.nodes.map(node =>
      [issue.id, node.target.join(" "), node.failureSummary].join(" "),
    ));
  });
  failures.push(...failuresForPage.map(problem => label + " " + problem));
  audits++;
}

async function capture(page, label, fullPage = false) {
  await page.screenshot({ path: output + "/institucion-" + label + ".png", fullPage });
  captures++;
}

async function theme(page, value) {
  await page.getByRole("button", { name: /^Tema de la interfaz:/ }).click();
  await page.getByRole("menuitemradio", { name: value === "light" ? "Claro" : value === "dark" ? "Oscuro" : "Sistema" }).click();
  await page.waitForFunction(value => document.documentElement.dataset.theme === value, value);
}

async function activate(page, name) {
  await page.getByRole("button", { name, exact: true }).click();
  const modal = page.getByRole("alertdialog");
  await modal.waitFor();
  assert.ok(await modal.evaluate(element => element.contains(document.activeElement)));
  await modal.getByRole("button", { name: "Confirmar" }).click();
  await modal.waitFor({ state: "hidden" });
}

async function noOverflow(page, width) {
  await page.setViewportSize({ width, height: width < 768 ? 844 : 940 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Desbordamiento a " + width);
}

try {
  const admin = await pageFor(adminCookie);
  const guest = await pageFor();
  const member = await pageFor(memberCookie);
  await admin.setViewportSize({ width: 1440, height: 940 });
  await admin.goto(base + "/admin");
  await admin.getByRole("link", { name: "Personalización", exact: true }).click();
  await admin.waitForURL("**/admin/personalizacion");
  const title = admin.getByLabel("Nombre de la plataforma");
  await title.fill("Institución ficticia sin publicar");
  const preview = admin.getByRole("region", { name: "Vista previa" });
  await preview.getByText("Institución ficticia sin publicar").waitFor();
  await guest.goto(base + "/login");
  assert.equal(await guest.getByText("Institución ficticia sin publicar").count(), 0);

  const discard = admin.getByRole("button", { name: "Descartar cambios", exact: true });
  await discard.focus();
  await admin.keyboard.press("Enter");
  await admin.getByRole("alertdialog").waitFor();
  await admin.keyboard.press("Escape");
  assert.ok(await discard.evaluate(button => button === document.activeElement));
  await activate(admin, "Descartar cambios");
  assert.equal(await title.inputValue(), "Hechos Conecta");

  await title.fill("Asociación ficticia · Espacio de prueba");
  await admin.getByLabel("Eslogan", { exact: true }).fill("Identidad de demostración");
  await admin.getByLabel("Título de bienvenida", { exact: false }).fill("Bienvenida a la demostración");
  await admin.getByLabel("Texto de bienvenida", { exact: true }).fill("Información institucional ficticia.");
  await admin.getByRole("button", { name: "Aplicar paleta azul del isotipo", exact: true }).click();
  assert.equal(await admin.getByLabel("Color principal", { exact: true }).inputValue(), "#69b2e6");
  assert.equal(await admin.getByLabel("Color secundario", { exact: true }).inputValue(), "#17628f");
  assert.equal(await admin.getByLabel("Color de acento", { exact: true }).inputValue(), "#eaf5fc");
  await admin.getByLabel("Texto del pie de página", { exact: true }).fill("Contacto de prueba");
  for (const [label, imageName] of [
    [/^Logotipo/, "Logotipo seleccionado"], [/^Fondo del login/, "Fondo del login seleccionado"],
    [/^Imagen de bienvenida/, "Imagen de bienvenida seleccionado"],
  ]) {
    await admin.getByLabel(label).setInputFiles({ name: "muestra-ficticia.png", mimeType: "image/png", buffer: image });
    const thumb = admin.getByRole("img", { name: imageName });
    await thumb.scrollIntoViewIfNeeded();
    await thumb.evaluate(img => img.decode());
  }
  await preview.getByText("Bienvenida a la demostración").waitFor();

  for (const value of ["light", "dark"]) {
    await theme(admin, value);
    await preview.getByRole("button", { name: value === "light" ? "Claro" : "Oscuro", exact: true }).click();
    const previewColors = await preview.evaluate(element => {
      const style = getComputedStyle(element);
      return ["--brand-primary", "--brand-secondary", "--brand-accent"].map(name => style.getPropertyValue(name).trim());
    });
    assert.deepEqual(previewColors, ["#69b2e6", "#17628f", "#eaf5fc"]);
    await preview.getByRole("button", { name: "Escritorio", exact: true }).click();
    await noOverflow(admin, 1440);
    await audit(admin, "editor escritorio " + value);
    await admin.evaluate(() => window.scrollTo(0, 0));
    await capture(admin, value + "-1440");
    await preview.getByRole("button", { name: "Móvil", exact: true }).click();
    await admin.keyboard.press("Tab");
    assert.ok(await preview.getByRole("region", { name: "Muestra de la interfaz" })
      .evaluate(element => element === document.activeElement));
    for (const width of [320, 375, 768, 1024, 1920]) await noOverflow(admin, width);
    await noOverflow(admin, 375);
    await audit(admin, "editor móvil " + value);
    await admin.evaluate(() => window.scrollTo(0, 0));
    await capture(admin, value + "-375");
  }

  await admin.setViewportSize({ width: 1440, height: 940 });
  await activate(admin, "Publicar cambios");
  await admin.getByText("Configuración publicada.", { exact: true }).waitFor();
  await admin.reload();
  assert.equal(await admin.getByLabel("Color principal", { exact: true }).inputValue(), "#69b2e6");
  assert.equal(await admin.getByLabel("Color secundario", { exact: true }).inputValue(), "#17628f");
  assert.equal(await admin.getByLabel("Color de acento", { exact: true }).inputValue(), "#eaf5fc");
  for (const value of ["light", "dark"]) {
    await theme(admin, value);
    await preview.getByRole("button", { name: value === "light" ? "Claro" : "Oscuro", exact: true }).click();
    const colors = await admin.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const sample = getComputedStyle(document.querySelector(".institution-preview"));
      return ["--action", "--on-action", "--surface", "--text"].map(key => [root.getPropertyValue(key).trim(), sample.getPropertyValue(key).trim()]);
    });
    for (const [published, sample] of colors) assert.equal(sample, published, `Vista previa ${value}: ${JSON.stringify(colors)}`);
  }
  for (const [page, path, slug] of [[guest, "/login", "login"], [admin, "/admin", "administracion"], [member, "/inicio", "participante"]]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(base + path);
    assert.equal(new URL(page.url()).pathname, path);
    await page.getByText("Asociación ficticia · Espacio de prueba", { exact: true }).filter({ visible: true }).first().waitFor();
    await page.getByText("Contacto de prueba", { exact: true }).waitFor();
    await audit(page, "configuración publicada " + slug);
    await capture(page, "publicada-" + slug, true);
  }
  await theme(member, "system");
  for (const colorScheme of ["light", "dark"]) {
    await member.emulateMedia({ colorScheme });
    assert.equal(await member.locator("html").getAttribute("data-theme"), "system");
  }
  await theme(member, "dark");

  await admin.goto(base + "/admin/personalizacion");
  const row = admin.getByRole("listitem").filter({ hasText: "Restauración de valores predeterminados" }).first();
  await row.getByRole("button", { name: /Restaurar versión \d+/ }).click();
  await admin.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
  await admin.getByText("Configuración restaurada y publicada.", { exact: true }).waitFor();
  assert.equal(await title.inputValue(), "Hechos Conecta");
  await activate(admin, "Restaurar valores predeterminados");
  await admin.getByText("Configuración restaurada y publicada.", { exact: true }).waitFor();

  assert.deepEqual(failures, []);
  console.log(`Personalización en Chrome: ${audits} auditorías axe sin incidencias y ${captures} capturas en ${output}.`);
} finally {
  await browser.close();
}
