import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const { base, admin, user, customId } = JSON.parse(await new Response(process.stdin).text());
const expected = new Map([
  ["/identidad/favicon-hechos-32.png", await readFile("public/identidad/favicon-hechos-32.png")],
  ["/identidad/isotipo-hechos.png", await readFile("public/identidad/isotipo-hechos.png")],
  ["/identidad/apple-touch-icon-hechos-180.png", await readFile("public/identidad/apple-touch-icon-hechos-180.png")],
]);
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const iconResponses = [];
  const tabRequests = [];
  const cachePolicies = new Map();
  page.on("response", response => { if (expected.has(new URL(response.url()).pathname)) iconResponses.push(response.url()); });
  async function verify(path, theme) {
    await page.emulateMedia({ colorScheme: theme });
    const before = iconResponses.length;
    await page.goto(base + path, { waitUntil: "networkidle" });
    tabRequests.push(...iconResponses.slice(before));
    const icons = await page.locator('link[rel="icon"],link[rel="apple-touch-icon"]').evaluateAll(links => links.map(link => ({ rel: link.rel, href: new URL(link.href).pathname, sizes: link.getAttribute("sizes"), type: link.type })));
    assert.deepEqual(icons, [
      { rel: "icon", href: "/identidad/favicon-hechos-32.png", sizes: "32x32", type: "image/png" },
      { rel: "icon", href: "/identidad/isotipo-hechos.png", sizes: "192x192", type: "image/png" },
      { rel: "apple-touch-icon", href: "/identidad/apple-touch-icon-hechos-180.png", sizes: "180x180", type: "image/png" },
    ]);
    assert.ok(!JSON.stringify(icons).includes(customId));
    const pixels = await page.evaluate(async () => {
      const icon = document.querySelector('link[rel="icon"][sizes="32x32"]');
      const image = new Image(); image.src = icon.href; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 32;
      const ctx = canvas.getContext("2d"); ctx.drawImage(image, 0, 0);
      return { width: image.naturalWidth, height: image.naturalHeight, alpha: ctx.getImageData(0, 0, 1, 1).data[3] };
    });
    assert.deepEqual(pixels, { width: 32, height: 32, alpha: 0 });
    for (const [url, bytes] of expected) {
      const response = await page.request.get(base + url);
      assert.equal(response.status(), 200);
      assert.match(response.headers()["content-type"], /^image\/png/);
      assert.deepEqual(await response.body(), bytes);
      cachePolicies.set(url, response.headers()["cache-control"]);
      assert.ok(response.headers().etag, `Falta ETag en ${url}`);
      {
        const cached = await page.request.get(base + url, { headers: { "if-none-match": response.headers().etag } });
        assert.equal(cached.status(), 304);
      }
    }
  }
  for (const theme of ["light", "dark"]) await verify("/login", theme);
  for (const [identity, landing] of [[admin, "/admin"], [user, "/inicio"]]) {
    await page.goto(base + "/login");
    await page.getByLabel("Correo electrónico").fill(identity.email);
    await page.getByLabel("Contraseña", { exact: true }).fill(identity.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(base + landing);
    for (const theme of ["light", "dark"]) await verify(landing, theme);
    await context.clearCookies();
  }
  assert.ok(tabRequests.some(url => new URL(url).pathname === "/identidad/favicon-hechos-32.png"), "Chrome debe solicitar un icono de pestaña al navegar");
  console.log(`Chrome: seis vistas/temas, tres archivos PNG idénticos, caché condicional y favicon personalizado ignorado. Iconos solicitados al navegar: ${[...new Set(tabRequests.map(url => new URL(url).pathname))].join(", ")}.`);
  console.log("Caché:", JSON.stringify(Object.fromEntries(cachePolicies)));
  await context.close();
} finally { await browser.close(); }
