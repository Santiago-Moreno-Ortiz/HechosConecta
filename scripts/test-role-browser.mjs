import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import axe from "axe-core";

const { base, admin, member, courseId } = JSON.parse(await new Response(process.stdin).text());
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
const errors = [], violations = [];
try {
  for (const [role, account, landing] of [["admin", admin, "/admin"], ["user", member, "/inicio"]]) {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(`${role}: ${error.message}`));
    page.on("console", message => { if (message.type() === "error") errors.push(`${role}: ${message.text()}`); });
    await page.goto(base + "/login");
    await page.getByLabel("Correo electrónico").fill(account.email);
    await page.getByLabel("Contraseña", { exact: true }).fill(account.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(base + landing);
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("href")), "#contenido");
    for (const width of [375, 1440]) for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 900 });
      if (await page.locator("html").getAttribute("data-theme") !== theme) {
        await page.getByRole("button", { name: /^Tema de la interfaz:/ }).click();
        await page.getByRole("menuitemradio", { name: theme === "light" ? "Claro" : "Oscuro", exact: true }).click();
      }
      const mobile = width === 375;
      if (mobile) await page.getByRole("button", { name: "Abrir navegación" }).click();
      const nav = mobile ? page.locator("dialog[open] nav") : page.locator(role === "admin" ? ".rail nav" : ".participant-nav");
      const expected = role === "admin" ? [["Resumen", "/admin"], ["Usuarios", "/admin/usuarios"], ["Formación", "/admin/formacion"], ["Empleo", "/admin/empleo"]] : [["Inicio", "/inicio"], ["Formación", "/formacion"], ["Empleo", "/empleo"], ["Historial", "/historial"]];
      for (const [label, href] of expected) assert.equal(await nav.getByRole("link", { name: label, exact: true }).getAttribute("href"), href);
      for (const href of role === "admin" ? ["/inicio", "/formacion", "/empleo", "/historial"] : ["/admin", "/admin/usuarios"]) assert.equal(await nav.locator(`a[href="${href}"]`).count(), 0);
      if (mobile) { await page.keyboard.press("Escape"); assert.equal(await page.locator("dialog[open]").count(), 0); }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.addScriptTag({ content: axe.source });
      const report = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`));
      violations.push(...report.map(v => `${role} ${width} ${theme}: ${v}`));
    }
    await page.goto(base + "/cuenta/privacidad");
    await page.getByRole("heading", { name: "Privacidad y derechos", exact: true }).waitFor();
    if (role === "admin") {
      for (const path of ["/inicio", "/formacion", "/empleo", "/historial"]) { await page.goto(base + path); assert.equal(new URL(page.url()).pathname, "/admin"); }
      await page.goto(base + "/admin/formacion");
      await page.getByRole("heading", { name: "Categorías" }).waitFor();
      await page.goto(base + `/admin/formacion/${courseId}`);
      await page.getByText("Vista previa administrativa", { exact: false }).waitFor();
      assert.equal(await page.getByText("Curso ficticio de roles", { exact: true }).count() > 0, true);
      await page.goto(base + "/admin/empleo");
      await page.getByRole("button", { name: "Crear oferta" }).click();
      await page.getByRole("button", { name: "Previsualizar" }).click();
      await page.getByRole("article", { name: "Vista previa de la oferta" }).waitFor();
    } else {
      await page.goto(base + "/admin");
      assert.equal(new URL(page.url()).pathname, "/inicio");
    }
    await context.close();
  }
  assert.deepEqual(violations, []);
  assert.deepEqual(errors, []);
  console.log("Roles: login real, redirecciones, vistas previas, teclado y 8 auditorías axe aprobados en 375/1440 y claro/oscuro.");
} finally { await browser.close(); }
