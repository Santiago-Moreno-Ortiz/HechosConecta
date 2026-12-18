import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";

const { base, cookie, video } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "docs/screenshots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
const faults = [];
let audits = 0;
let captures = 0;

try {
  const context = await browser.newContext();
  await context.addCookies(cookie.split("; ").map(part => {
    const split = part.indexOf("=");
    return { url: base.replace("http:", "https:") + "/", name: part.slice(0, split), value: part.slice(split + 1), secure: true, httpOnly: true };
  }));
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  page.on("pageerror", error => faults.push(error.name + " en " + new URL(page.url()).pathname));
  await page.addInitScript(() => {
    window.measuredUpload = 0;
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (body) {
      this.upload.addEventListener("progress", event => {
        if (event.lengthComputable) window.measuredUpload = Math.max(window.measuredUpload, event.loaded);
      });
      return send.call(this, body);
    };
  });

  async function audit(label) {
    await page.addScriptTag({ content: axe.source });
    const result = await page.evaluate(async () => {
      const report = await window.axe.run(document,
        { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
      return report.violations.flatMap(item => item.nodes.map(node => [item.id, node.target.join(" "), node.failureSummary].join(" ")));
    });
    faults.push(...result.map(fault => label + " " + fault));
    audits++;
  }

  async function capture(name) {
    await page.screenshot({ path: output + "/multimedia-" + name + ".png" });
    captures++;
  }

  async function theme(name, value) {
    const trigger = page.getByRole("button", { name: /^Tema de la interfaz:/ });
    if (await page.locator("html").getAttribute("data-theme") === value) return;
    await trigger.click();
    await page.getByRole("menuitemradio", { name, exact: true }).click();
    await page.waitForFunction(value => document.documentElement.dataset.theme === value, value);
  }

  async function filter(pattern) {
    await page.getByRole("searchbox", { name: "Buscar por título" }).fill(pattern);
    await page.getByRole("button", { name: "Aplicar filtros" }).click();
    await page.getByRole("list", { name: "Recursos multimedia" }).waitFor();
    return page.getByRole("listitem").filter({ hasText: pattern }).first();
  }

  await page.setViewportSize({ width: 1440, height: 920 });
  await page.goto(base + "/admin");
  await page.getByRole("link", { name: "Multimedia", exact: true }).click();
  await page.waitForURL("**/admin/multimedia");
  await page.getByRole("list", { name: "Recursos multimedia" }).waitFor();
  await theme("Claro", "light");
  await audit("biblioteca clara");
  await capture("biblioteca-claro-1440");

  const upload = page.getByRole("button", { name: "Subir archivo", exact: true });
  await upload.focus();
  await page.keyboard.press("Enter");
  const form = page.getByRole("dialog", { name: "Subir archivo" });
  await form.waitFor();
  assert.ok(await form.evaluate(dialog => dialog.contains(document.activeElement)));
  await form.getByLabel("Seleccionar archivo").setInputFiles({
    name: "Vídeo de navegador.mp4", mimeType: "video/mp4", buffer: Buffer.from(video, "base64"),
  });
  await audit("formulario de carga");
  await capture("carga");
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: 500_000,
  });
  await form.getByRole("button", { name: "Subir archivo", exact: true }).click();
  await form.getByRole("progressbar", { name: "Transferencia del archivo" }).waitFor();
  await page.waitForFunction(() => window.measuredUpload > 0);
  await capture("progreso");
  await form.waitFor({ state: "hidden" });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await page.getByText("Archivo incorporado a la biblioteca.").waitFor();

  await upload.click();
  await form.getByLabel("Seleccionar archivo").setInputFiles({
    name: "Archivo inválido.mp4", mimeType: "video/mp4", buffer: Buffer.from("#!/bin/sh"),
  });
  await form.getByRole("button", { name: "Subir archivo", exact: true }).click();
  await form.getByRole("alert").filter({ hasText: "Selecciona un MP4 completo" }).waitFor();
  await capture("error-carga");
  await page.keyboard.press("Escape");
  await form.waitFor({ state: "hidden" });
  assert.ok(await upload.evaluate(button => button === document.activeElement));

  const current = await filter("Vídeo local de prueba");
  await current.getByRole("button", { name: "Vista previa", exact: true }).click();
  const preview = page.getByRole("dialog", { name: "Vista previa" });
  const player = preview.locator("video");
  await player.waitFor();
  await player.evaluate(video => {
    if (video.readyState >= 1) return;
    return new Promise((resolve, reject) => {
      video.addEventListener("loadedmetadata", resolve, { once: true });
      video.addEventListener("error", () => reject(Error("Chrome no pudo decodificar el MP4.")), { once: true });
    });
  });
  assert.ok(await player.evaluate(element => element.duration >= 5 && element.videoWidth === 320 && !element.autoplay));
  await player.evaluate(async element => {
    element.volume = 0.2;
    element.muted = true;
    await element.play();
    element.pause();
    const seeked = new Promise(resolve => element.addEventListener("seeked", resolve, { once: true }));
    element.currentTime = 2;
    await seeked;
  });
  assert.ok(await player.evaluate(element => element.paused && Math.abs(element.currentTime - 2) < 0.3));
  await preview.getByLabel("Velocidad").selectOption("1.5");
  assert.equal(await player.evaluate(element => element.playbackRate), 1.5);
  await page.waitForFunction(() => document.querySelector("video").textTracks[0]?.activeCues?.length > 0);
  assert.equal(await player.evaluate(element => element.textTracks[0].activeCues[0].text), "Subtítulo sintético de prueba");
  await audit("reproductor local con subtítulos");
  await capture("reproductor-subtitulos");
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });

  await current.getByRole("button", { name: "Editar", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Editar recurso" });
  await editor.getByRole("textbox", { name: "Descripción", exact: true }).fill("Metadatos actualizados desde Chrome.");
  assert.equal(await editor.getByLabel("Etiqueta visible").inputValue(), "Español de prueba");
  await audit("editor de metadatos");
  await capture("edicion");
  await editor.getByRole("button", { name: "Guardar cambios" }).click();
  await page.getByText("Cambios guardados.").waitFor();

  await page.route("https://www.youtube-nocookie.com/**", route => route.fulfill({ contentType: "text/html", body: "<p>Proveedor simulado para la prueba</p>" }));
  const external = await filter("Demostración de YouTube");
  await external.getByRole("button", { name: "Vista previa", exact: true }).click();
  assert.equal(await preview.locator("iframe").count(), 0);
  await preview.getByRole("button", { name: "Cargar reproductor de YouTube" }).click();
  await preview.locator("iframe").waitFor();
  assert.ok((await preview.locator("iframe").getAttribute("src")).startsWith("https://www.youtube-nocookie.com/embed/"));
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });

  await page.getByRole("searchbox", { name: "Buscar por título" }).fill("");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await page.getByRole("listitem").filter({ hasText: "Vídeo de navegador" }).waitFor();
  await theme("Oscuro", "dark");
  for (const view of ["Lista", "Cuadrícula"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    for (const width of [320, 375, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Desbordamiento en ${view} a ${width} px`);
    }
  }
  await page.setViewportSize({ width: 375, height: 844 });
  await audit("biblioteca oscura móvil");
  await capture("biblioteca-oscuro-375");
  await theme("Sistema", "system");
  assert.deepEqual(faults, []);
  console.log(`Multimedia en Chrome: ${audits} auditorías axe y ${captures} capturas. Reproducción, búsqueda, progreso real y subtítulos probados.`);
} finally {
  await browser.close();
}
