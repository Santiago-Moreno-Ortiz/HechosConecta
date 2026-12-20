import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";

const { base, cookie, memberCookie, adminEmail, adminPassword } = JSON.parse(await new Response(process.stdin).text());
const browser = await chromium.launch({ channel: "chrome", headless: true, chromiumSandbox: true });
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "docs/screenshots";
const widths = [320, 375, 768, 1024, 1440, 1920];
const faults = [];
let audits = 0;
let captures = 0;

async function visit(session, options) {
  const context = await browser.newContext(options);
  if (session) {
    await context.addCookies(session.split("; ").map(part => {
      const split = part.indexOf("=");
      return {
        url: base.replace("http:", "https:") + "/",
        name: part.slice(0, split),
        value: part.slice(split + 1),
        httpOnly: true,
        secure: true,
      };
    }));
  }
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => faults.push("Error de página: " + error.name));
  page.on("console", message => {
    if (message.type() === "error" && /hydrat|react\.dev\/errors\/(418|423|425)/i.test(message.text())) {
      faults.push("Error de hidratación en " + new URL(page.url()).pathname);
    }
  });
  return page;
}

async function audit(page, label) {
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => {
    const report = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return report.violations.flatMap(({ id, nodes }) =>
      nodes.map(node => [id, node.target.join(" "), node.failureSummary].join(" ")),
    );
  });
  audits++;
  faults.push(...violations.map(violation => label + " " + violation));
}

const themeNames = { system: "Sistema", light: "Claro", dark: "Oscuro" };
const themeTrigger = page => page.getByRole("button", { name: /^Tema de la interfaz:/ });
const themeMenu = page => page.getByRole("menu", { name: "Tema de la interfaz" });
const themeOption = (page, theme) => themeMenu(page).getByRole("menuitemradio", { name: themeNames[theme] });

async function assertTheme(page, theme) {
  await page.getByRole("button", { name: "Tema de la interfaz: " + themeNames[theme], exact: true }).waitFor();
  await page.waitForFunction(value => document.documentElement.dataset.theme === value, theme);
}

async function setTheme(page, theme) {
  const trigger = themeTrigger(page);
  if (await trigger.getAttribute("aria-label") !== "Tema de la interfaz: " + themeNames[theme]) {
    await trigger.click();
    await themeOption(page, theme).click();
    await themeMenu(page).waitFor({ state: "hidden" });
  }
  await assertTheme(page, theme);
}

async function assertFocus(locator) {
  assert.ok(await locator.evaluate(element => document.activeElement === element));
}

async function checkThemeInteractions(page) {
  const trigger = themeTrigger(page);
  const menu = themeMenu(page);
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  await menu.waitFor({ state: "hidden" });
  await trigger.hover();
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");

  await trigger.click();
  await menu.waitFor();
  assert.equal(await trigger.getAttribute("aria-expanded"), "true");
  await page.getByRole("heading", { name: "Iniciar sesión" }).click();
  await menu.waitFor({ state: "hidden" });
  await trigger.click();
  await trigger.click();
  await menu.waitFor({ state: "hidden" });

  await trigger.press("Enter");
  await assertFocus(themeOption(page, "system"));
  await page.keyboard.press("ArrowUp");
  await assertFocus(themeOption(page, "dark"));
  await page.keyboard.press("Home");
  await assertFocus(themeOption(page, "system"));
  await page.keyboard.press("ArrowDown");
  await assertFocus(themeOption(page, "light"));
  await page.keyboard.press("End");
  await assertFocus(themeOption(page, "dark"));
  await page.keyboard.press("c");
  await assertFocus(themeOption(page, "light"));
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  await assertFocus(trigger);

  await trigger.press("ArrowUp");
  await assertFocus(themeOption(page, "dark"));
  await page.keyboard.press("Tab");
  await menu.waitFor({ state: "hidden" });
  await assertFocus(page.getByRole("textbox", { name: "Correo electrónico" }));
  await trigger.press("ArrowDown");
  await assertFocus(themeOption(page, "system"));
  await page.keyboard.press("Shift+Tab");
  await menu.waitFor({ state: "hidden" });
  await assertFocus(trigger);

  await trigger.press("Space");
  await assertFocus(themeOption(page, "system"));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await menu.waitFor({ state: "hidden" });
  await assertFocus(trigger);
  await assertTheme(page, "light");
}

async function checkOpenThemeMenu(page, theme, width, capture = true) {
  await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
  await setTheme(page, theme);
  const trigger = themeTrigger(page);
  if (width < 768) await trigger.tap();
  else await trigger.click();
  const menu = themeMenu(page);
  await menu.waitFor();

  const checked = menu.getByRole("menuitemradio", { checked: true });
  assert.equal(await checked.count(), 1);
  assert.equal(await checked.textContent(), themeNames[theme]);
  const options = await menu.getByRole("menuitemradio").evaluateAll(items => {
    function luminance(rgb) {
      const components = rgb.match(/[\d.]+/g);
      if (!components || components.length !== 3) {
        throw new Error("Se necesita una superficie opaca para medir el contraste.");
      }
      const channels = components.map(value => {
        const channel = Number(value) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    }

    return items.map(item => {
      const style = getComputedStyle(item);
      const lightness = [luminance(style.color), luminance(style.backgroundColor)].sort((a, b) => b - a);
      return { name: item.textContent, contrast: (lightness[0] + 0.05) / (lightness[1] + 0.05) };
    });
  });
  assert.deepEqual(options.map(({ name }) => name), Object.values(themeNames));
  for (const { name, contrast } of options) assert.ok(contrast >= 4.5, name + " solo tiene contraste " + contrast);
  assert.ok(await menu.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 && bounds.bottom <= innerHeight;
  }));
  if (capture) {
    await audit(page, `selector abierto ${width} ${theme}`);
    await page.screenshot({ path: `${output}/selector-tema-${theme}-${width}.png` });
    captures++;
  }
  await themeOption(page, theme === "dark" ? "light" : "dark").click();
  await menu.waitFor({ state: "hidden" });
  await assertTheme(page, theme === "dark" ? "light" : "dark");
}

async function testPage(page, path, slug, capture = false, waitForRows = false) {
  // Axe evalúa los colores finales sin capturar fotogramas intermedios del cambio de tema.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto(base + path);
  assert.equal(response?.status(), 200);
  assert.equal(new URL(page.url()).pathname, path);
  if (waitForRows) await page.locator("tbody tr").nth(19).waitFor();
  for (const theme of ["light", "dark"]) {
    await setTheme(page, theme);
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        slug + " desborda a " + width + " en " + theme);
      const identity = page.locator(".brand-name:visible").first();
      assert.equal(await identity.locator(".brand-title").textContent(), "Hechos Conecta");
      const rendered = await identity.evaluate(element => {
        const symbol = element.querySelector(".brand-symbol-default");
        const { width, height } = symbol.getBoundingClientRect();
        const light = symbol.querySelector(".brand-symbol-light");
        const dark = symbol.querySelector(".brand-symbol-dark");
        return { square: width === height && width > 0,
          lightVisible: getComputedStyle(light).display !== "none",
          darkVisible: getComputedStyle(dark).display !== "none",
          source: (getComputedStyle(dark).display !== "none" ? dark : light).getAttribute("src"),
          objectFit: getComputedStyle(getComputedStyle(dark).display !== "none" ? dark : light).objectFit };
      });
      const source = theme === "dark" ? "/identidad/isotipo-hechos-oscuro.png" : "/identidad/isotipo-hechos.png";
      assert.deepEqual(rendered, { square: true, lightVisible: theme === "light", darkVisible: theme === "dark",
        source, objectFit: "contain" }, `${slug} ${width} ${theme}`);
      if (width !== 375 && width !== 1440) continue;
      await audit(page, `${slug} ${width} ${theme}`);
      if (capture) {
        await page.screenshot({ path: `${output}/${slug}-${theme}-${width}.png`, fullPage: !waitForRows || width === 375 });
        captures++;
      }
    }
    const fresh = await page.reload();
    assert.ok((await fresh.text()).includes(`data-theme="${theme}"`));
    await assertTheme(page, theme);
    if (waitForRows) await page.locator("tbody tr").nth(19).waitFor();
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
}

async function checkFavicon(page, colorScheme) {
  const { paint, matchesAlpha } = await page.evaluate(async () => {
    const icon = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
    const original = document.querySelector('link[rel="icon"][type="image/png"]');
    async function pixels(source) {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 192;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, 192, 192).data;
    }
    const [monochrome, source] = await Promise.all([pixels(icon.href), pixels(original.href)]);
    const opaque = monochrome.findIndex((value, index) => index % 4 === 3 && value === 255);
    return {
      paint: [...monochrome.slice(opaque - 3, opaque)],
      matchesAlpha: monochrome.every((value, index) => index % 4 !== 3 || value === source[index]),
    };
  });
  assert.deepEqual(paint, colorScheme === "dark" ? [255, 255, 255] : [20, 32, 51]);
  assert.equal(matchesAlpha, true);
}

async function assertCopiedPassword(page, credentials) {
  const password = await credentials.locator("code").textContent();
  const status = credentials.getByRole("status");
  assert.ok(password && !/\s/.test(password), "La contraseña ficticia de la prueba debe ser una cadena sin espacios.");
  assert.equal((await status.textContent()).trim(), "");
  await credentials.getByRole("button", { name: "Copiar contraseña", exact: true }).click();
  await status.filter({ hasText: /^Contraseña copiada$/ }).waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(copied === password, "El portapapeles debe contener solo la contraseña exacta.");
  assert.ok(!copied.includes("navegador@example.test") && !/\r|\n/.test(copied));
  assert.ok(await page.evaluate(value =>
    [localStorage, sessionStorage].every(storage => Object.values(storage).every(item => !item.includes(value))),
  password), "La contraseña no debe estar en el almacenamiento del navegador.");
  // Borrar únicamente el valor ficticio escrito en el contexto de Chrome de la prueba.
  await page.evaluate(() => navigator.clipboard.writeText(""));
}

async function assertClipboardFailure(page, credentials) {
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: () => new Promise((_resolve, reject) => {
        window.rejectClipboard = () => reject(new DOMException("Permiso denegado", "NotAllowedError"));
      }),
    });
  });
  try {
    await credentials.getByRole("button", { name: "Copiar contraseña", exact: true }).click();
    await credentials.getByRole("button", { name: "Copiando…" }).waitFor();
    assert.equal((await credentials.getByRole("status").textContent()).trim(), "");
    await page.evaluate(() => window.rejectClipboard());
    await credentials.getByRole("alert").filter({ hasText: "No se pudo acceder al portapapeles" }).waitFor();
    assert.equal((await credentials.getByRole("status").textContent()).trim(), "");
  } finally {
    await page.evaluate(() => {
      delete navigator.clipboard.writeText;
      delete window.rejectClipboard;
    });
  }
}

async function closeCredentials(page, credentials) {
  await credentials.getByRole("button", { name: "Cerrar ventana" }).click();
  await credentials.waitFor({ state: "detached" });
  assert.equal(await page.locator("code.credential").count(), 0);
  assert.equal(await page.getByText("Contraseña copiada", { exact: true }).count(), 0);
}

async function focusInside(page, container) {
  assert.ok(await container.evaluate(element => element.contains(document.activeElement)));
  for (let press = 0; press < 8; press++) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => document.activeElement?.tagName);
    // Chrome puede dar foco temporal a su barra de navegación al envolver la secuencia.
    if (focus !== "BODY") assert.ok(await container.evaluate(element => element.contains(document.activeElement)));
  }
}

try {
  await mkdir(output, { recursive: true });
  const guest = await visit();
  await guest.goto(base.replace("://127.0.0.1:", "://localhost:") + "/login");
  assert.equal(guest.url(), base + "/login");
  await checkThemeInteractions(guest);
  const guestTouch = await visit(undefined, { hasTouch: true });
  await guestTouch.goto(base + "/login");
  for (const theme of ["light", "dark"]) {
    await checkOpenThemeMenu(guest, theme, 1440);
    await checkOpenThemeMenu(guestTouch, theme, 375);
    await checkOpenThemeMenu(guestTouch, theme, 320, false);
  }
  await testPage(guest, "/", "portada");
  await testPage(guest, "/recuperar-contrasena", "recuperar");
  await guest.getByLabel("Correo electrónico").fill("recuperacion-navegador@example.test");
  await guest.getByRole("button", { name: "Enviar instrucciones" }).click();
  await guest.getByText("Si la cuenta está activa", { exact: false }).waitFor();
  await testPage(guest, "/restablecer-contrasena", "restablecer");
  await guest.getByLabel("Contraseña nueva", { exact: true }).fill("Frase de navegador ficticia");
  await guest.getByLabel("Repite la contraseña nueva").fill("Confirmación distinta ficticia");
  await guest.getByRole("button", { name: "Guardar contraseña" }).click();
  await guest.getByText("Las contraseñas no coinciden.").waitFor();
  assert.equal(await guest.getByLabel("Repite la contraseña nueva").getAttribute("aria-invalid"), "true");
  assert.ok(await guest.getByLabel("Repite la contraseña nueva").evaluate(input => input === document.activeElement));
  await testPage(guest, "/login", "login", true);
  assert.equal(await guest.locator(".welcome .arches i").count(), 6);
  assert.equal(await guest.locator(".welcome .arches").isVisible(), true);
  await setTheme(guest, "system");
  for (const colorScheme of ["dark", "light"]) {
    await guest.emulateMedia({ colorScheme });
    const expected = colorScheme === "dark" ? "rgb(20, 43, 64)" : "rgb(247, 250, 252)";
    await guest.waitForFunction(color => getComputedStyle(document.body).backgroundColor === color, expected);
    await checkFavicon(guest, colorScheme);
  }
  await guest.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await guest.getByRole("button", { name: "Entrar" }).evaluate(el => getComputedStyle(el).transitionDuration), "0s");
  await guest.reload();
  await guest.keyboard.press("Tab");
  await guest.keyboard.press("Enter");
  assert.equal(new URL(guest.url()).hash, "#contenido");
  assert.ok(await guest.locator("main").evaluate(main => main === document.activeElement));
  await guest.getByLabel("Mostrar contraseña").check();
  assert.equal(await guest.locator('[name="password"]').getAttribute("type"), "text");
  await guest.getByLabel("Mostrar contraseña").uncheck();
  await guest.getByLabel("Correo electrónico").fill(adminEmail);
  await guest.getByLabel("Contraseña", { exact: true }).fill("Clave ficticia incorrecta");
  await guest.getByRole("button", { name: "Entrar" }).click();
  await guest.getByRole("alert").filter({ hasText: "Correo o contraseña incorrectos." }).waitFor();

  const admin = await visit(cookie, { hasTouch: true });
  await admin.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
  await testPage(admin, "/admin", "administracion", true);
  await admin.getByRole("button", { name: "Contraer navegación" }).click();
  assert.equal(await admin.getByRole("button", { name: "Expandir navegación" }).getAttribute("aria-expanded"), "false");
  await admin.getByRole("button", { name: "Expandir navegación" }).click();
  await admin.getByRole("link", { name: "Usuarios", exact: true }).click();
  await admin.waitForURL("**/admin/usuarios");
  await testPage(admin, "/admin/usuarios", "usuarios", true, true);
  assert.equal(await admin.getByRole("link", { name: "Usuarios", exact: true }).getAttribute("aria-current"), "page");

  await setTheme(guest, "light");
  await guest.getByLabel("Contraseña", { exact: true }).fill(adminPassword);
  await guest.getByRole("button", { name: "Entrar" }).click();
  await guest.waitForURL("**/inicio");
  await assertTheme(guest, "dark");
  await checkOpenThemeMenu(admin, "dark", 320, false);
  await setTheme(admin, "dark");

  await admin.setViewportSize({ width: 375, height: 844 });
  const menu = admin.getByRole("button", { name: "Abrir navegación" });
  await menu.tap();
  const drawer = admin.getByRole("dialog", { name: "Navegación administrativa" });
  await drawer.waitFor();
  await focusInside(admin, drawer);
  await admin.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  assert.ok(await menu.evaluate(button => button === document.activeElement));
  await menu.click();
  await drawer.getByRole("link", { name: "Resumen" }).click();
  await admin.waitForURL("**/admin");
  await menu.click();
  await drawer.getByRole("link", { name: "Usuarios" }).click();
  await admin.waitForURL("**/admin/usuarios");
  await admin.locator("tbody tr").nth(19).waitFor();
  const pageTwo = admin.getByRole("button", { name: "Siguiente" });
  await pageTwo.click();
  await admin.getByText("Página 2 de", { exact: false }).waitFor();
  await admin.getByRole("button", { name: "Anterior" }).click();
  await admin.getByText("Página 1 de", { exact: false }).waitFor();

  const create = admin.getByRole("button", { name: "Nuevo usuario" });
  await create.click();
  const form = admin.getByRole("dialog", { name: "Nuevo usuario" });
  await focusInside(admin, form);
  await audit(admin, "alta de usuario");
  await admin.keyboard.press("Escape");
  assert.ok(await create.evaluate(button => button === document.activeElement));

  await create.click();
  await form.getByLabel("Nombre (opcional)").fill("Participante de navegador");
  await form.getByLabel("Correo electrónico").fill("navegador@example.test");
  await form.getByRole("button", { name: "Confirmar" }).click();
  const credentials = admin.getByRole("dialog", { name: "Credenciales temporales" });
  await credentials.locator("code").waitFor();
  await audit(admin, "diálogo de credenciales");
  await assertClipboardFailure(admin, credentials);
  await assertCopiedPassword(admin, credentials);
  await closeCredentials(admin, credentials);
  const detail = admin.getByRole("button", { name: "Ver detalle de Participante de navegador" });
  await detail.click();
  const accountDetail = admin.getByRole("dialog", { name: "Detalle de cuenta" });
  await accountDetail.getByRole("button", { name: "Desactivar participante" }).click();
  const confirmation = admin.getByRole("alertdialog", { name: "Desactivar participante" });
  await confirmation.getByRole("button", { name: "Cancelar" }).click();
  await confirmation.waitFor({ state: "hidden" });
  assert.ok(await detail.evaluate(button => button === document.activeElement));

  async function issueCredentials(action, endpoint) {
    await detail.click();
    await accountDetail.getByRole("button", { name: action }).click();
    const operation = admin.getByRole("dialog", { name: action });
    await operation.getByLabel("Tu contraseña administrativa").fill(adminPassword);
    const received = admin.waitForResponse(response =>
      response.request().method() === "POST" && new URL(response.url()).pathname.endsWith("/" + endpoint),
    );
    await operation.getByRole("button", { name: "Confirmar" }).click();
    assert.equal((await received).status(), 200, action);
    await credentials.locator("code").waitFor();
    await assertCopiedPassword(admin, credentials);
    await closeCredentials(admin, credentials);
  }

  await issueCredentials("Renovar credenciales", "reset-temporary-password");
  await detail.click();
  await accountDetail.getByRole("button", { name: "Desactivar participante" }).click();
  await confirmation.getByRole("button", { name: "Desactivar cuenta" }).click();
  await confirmation.waitFor({ state: "hidden" });
  await issueCredentials("Reactivar participante", "reactivate");

  await admin.getByRole("button", { name: "Importar usuarios" }).click();
  const importDialog = admin.getByRole("dialog", { name: "Importar usuarios" });
  await importDialog.getByLabel("Archivo CSV").setInputFiles({
    name: "participantes.csv", mimeType: "text/csv",
    buffer: Buffer.from("nombre,email\nImportación navegador,importa-navegador@example.test\nInválido,sin-correo\n"),
  });
  await importDialog.getByRole("button", { name: "Validar archivo" }).click();
  await importDialog.getByRole("region", { name: "Vista previa del CSV" }).waitFor();
  assert.equal(await importDialog.locator("tbody tr").count(), 2);
  await audit(admin, "vista previa CSV");
  await importDialog.getByRole("button", { name: "Cerrar ventana" }).click();
  const downloaded = admin.waitForEvent("download");
  await admin.getByRole("button", { name: "Exportar usuarios" }).click();
  assert.equal((await downloaded).suggestedFilename(), "participantes.csv");

  const listRoute = "**/api/admin/users?*";
  let release;
  const delayed = new Promise(resolve => { release = resolve; });
  const block = async route => {
    await delayed;
    await route.fulfill({ status: 503, json: { error: "No se pudo cargar la lista de prueba." } });
  };
  await admin.route(listRoute, block, { times: 1 });
  await admin.getByRole("textbox", { name: "Buscar" }).fill("sin-coincidencias-navegador");
  await admin.getByRole("button", { name: "Aplicar" }).click();
  await admin.getByText("Cargando cuentas…").waitFor();
  release();
  await admin.getByRole("alert").filter({ hasText: "No se pudo cargar la lista de prueba." }).waitFor();
  assert.equal(await admin.getByText("No se encontraron cuentas").count(), 0);
  await admin.getByRole("button", { name: "Reintentar" }).click();
  await admin.getByText("No se encontraron cuentas").waitFor();

  const member = await visit(memberCookie, { hasTouch: true });
  await testPage(member, "/inicio", "participante", true);
  await checkOpenThemeMenu(member, "dark", 320, false);
  await testPage(member, "/cambiar-contrasena", "cambiar");
  await member.goto(base + "/admin");
  await member.waitForURL("**/inicio");
  await member.route("**/api/preferences/theme", route => route.fulfill({ status: 503 }), { times: 1 });
  await themeTrigger(member).click();
  await themeOption(member, "light").click();
  await member.getByRole("alert").filter({ hasText: "No se ha podido guardar el tema" }).waitFor();
  await assertTheme(member, "dark");
  assert.match(await member.getByRole("main").ariaSnapshot(), /heading "Mi perfil"/);
  const account = member.getByLabel("Menú de cuenta");
  await account.focus();
  await member.keyboard.press("Enter");
  await member.getByRole("link", { name: "Mi perfil", exact: true }).waitFor();
  await member.keyboard.press("Escape");
  assert.ok(await account.evaluate(summary => summary === document.activeElement && !summary.parentElement.open));
  await account.click();
  await member.getByRole("button", { name: "Cerrar sesión" }).click();
  await member.waitForURL("**/login");
  await member.goto(base + "/inicio");
  await member.waitForURL("**/login");

  assert.deepEqual(faults, []);
  console.log(`Playwright: 8 páginas × 6 anchuras × 2 temas, ${audits} auditorías axe sin incidencias y ${captures} capturas.`);
} finally {
  await browser.close();
}
