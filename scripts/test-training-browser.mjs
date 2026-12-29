import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";
const { base, admin, member, memberCredentials, progressUrl } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-training-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
const issues = [];
const network = [];
const observations = [];
const localResources = { media: 0, documents: 0 };
const provider = /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be|ytimg\.com|googlevideo\.com|vimeo\.com|vimeocdn\.com|doubleclick\.net|googlesyndication\.com|google-analytics\.com|googletagmanager\.com|googletagservices\.com)$/i;
let played = false;
let providerTested = false;
let editorTested = false;
let navigationTested = false;
try {
  // Contexto limpio: navegación real sin rutas simuladas ni cookies preexistentes.
  const clean = await browser.newContext();
  const visitor = await clean.newPage();
  visitor.on("request", request => { const url = new URL(request.url()); if (url.origin !== base) network.push({ stage: "visitor", host: url.hostname, type: request.resourceType() }); });
  await visitor.goto(base + "/formacion");
  assert.equal(new URL(visitor.url()).pathname, "/login");
  await visitor.goto(base + "/login");
  observations.push({ stage: "visitor-before", cookies: (await clean.cookies()).map(({ name, domain, expires, secure, httpOnly, sameSite }) => ({ name, domain, expires, secure, httpOnly, sameSite })), storage: await visitor.evaluate(async () => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage), indexedDB: (await indexedDB.databases()).map(db => db.name), hints: [...document.querySelectorAll('link[rel="preconnect"],link[rel="dns-prefetch"]')].map(link => link.getAttribute("href")) })) });
  await visitor.getByRole("button", { name: /^Tema de la interfaz:/ }).click();
  await visitor.getByRole("menuitemradio", { name: "Oscuro", exact: true }).click();
  observations.push({ stage: "visitor-theme", cookies: (await clean.cookies()).map(({ name, domain, expires, secure, httpOnly, sameSite }) => ({ name, domain, expires, secure, httpOnly, sameSite })) });
  await visitor.getByLabel("Correo electrónico").fill(memberCredentials.email);
  await visitor.getByLabel("Contraseña", { exact: true }).fill(memberCredentials.password);
  await visitor.getByRole("button", { name: "Entrar" }).click();
  await visitor.waitForURL(base + "/inicio");
  observations.push({ stage: "login-real", cookies: (await clean.cookies()).map(({ name, domain, expires, secure, httpOnly, sameSite }) => ({ name, domain, expires, secure, httpOnly, sameSite })), storage: await visitor.evaluate(async () => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage), indexedDB: (await indexedDB.databases()).map(db => db.name), hints: [...document.querySelectorAll('link[rel="preconnect"],link[rel="dns-prefetch"]')].map(link => link.getAttribute("href")) })) });
  await clean.close();
  for (const [role, cookie, paths] of [["admin", admin, ["/admin/formacion"]], ["participante", member, ["/inicio", "/formacion", "/formacion/curso-visual", "/historial"]]]) {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    await context.addCookies(cookie.split("; ").map(part => { const i = part.indexOf("="); return { url: base.replace("http:", "https:") + "/", name: part.slice(0, i), value: part.slice(i + 1), secure: true, httpOnly: true }; }));
    let questionnaireRequests = 0;
    await context.route("https://questionnaire.example.test/**", route => { questionnaireRequests++; return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Cuestionario de prueba</title><h1>Cuestionario externo simulado</h1>" }); });
    const page = await context.newPage();
    page.on("request", request => { const url = new URL(request.url()); if (url.origin !== base) network.push({ stage: role, host: url.hostname, type: request.resourceType() }); else if (url.pathname.startsWith("/api/media/")) localResources.media++; else if (request.resourceType() === "document") localResources.documents++; });
    page.on("pageerror", error => issues.push(error.stack ?? error.message));
    for (const width of [375, 1440]) for (const theme of ["light", "dark"]) for (const path of paths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base + path);
      await page.getByRole("heading", { level: 1 }).waitFor();
      if (role === "participante" && path === "/inicio" && !navigationTested) {
        await page.emulateMedia({ reducedMotion: "reduce" });
        for (const viewport of [360, 390, 768, 1024, 1440]) {
          await page.setViewportSize({ width: viewport, height: 900 });
          const mobile = viewport <= 900;
          if (mobile) await page.getByRole("button", { name: "Abrir navegación" }).click();
          const nav = mobile ? page.locator("dialog[open] nav") : page.locator(".participant-nav");
          for (const [label, href] of [["Inicio", "/inicio"], ["Formación", "/formacion"], ["Empleo", "/empleo"], ["Historial", "/historial"]]) {
            const link = nav.getByRole("link", { name: label });
            assert.equal(await link.getAttribute("href"), href);
            assert.equal(await link.evaluate(el => getComputedStyle(el).textDecorationLine), "none");
            await link.hover();
            assert.equal(await link.evaluate(el => getComputedStyle(el).textDecorationLine), "none");
          }
          assert.equal(await nav.getByRole("link", { name: "Inicio" }).getAttribute("aria-current"), "page");
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `overflow ${viewport}`);
          if (mobile) { await page.keyboard.press("Escape"); assert.equal(await page.locator("dialog[open]").count(), 0); }
        }
        await page.setViewportSize({ width, height: 900 });
        navigationTested = true;
      }
      if (path === "/admin/formacion") await page.getByRole("heading", { name: "Categorías" }).waitFor();
      if (path === "/admin/formacion" && !editorTested) {
        await page.getByRole("button", { name: "Curso visual ficticio", exact: true }).click();
        await page.getByRole("heading", { name: "Continuidad de lecciones con vídeo externo" }).waitFor();
        assert.ok(await page.getByText(/Curso visual ficticio · Segunda lección · Publicado/).count());
        const preview = await page.getByRole("listitem").filter({ has: page.getByRole("button", { name: "Curso visual ficticio", exact: true }) }).getByRole("link", { name: "Vista previa", exact: true }).getAttribute("href");
        await page.goto(base + preview);
        await page.getByRole("heading", { name: "Cuestionario final", exact: true }).waitFor();
        assert.equal(await page.getByRole("link", { name: "Responder cuestionario", exact: true }).getAttribute("href"), "https://questionnaire.example.test/final");
        await page.goto(base + path);
        await page.getByRole("heading", { name: "Categorías" }).waitFor();
        editorTested = true;
      }
      if (path === "/formacion/curso-visual") {
        if (!played) {
          assert.equal(questionnaireRequests, 0, "El enlace no se solicita automáticamente");
          const questionnaire = page.getByRole("link", { name: "Responder cuestionario", exact: true });
          assert.equal(await questionnaire.getAttribute("target"), "_blank");
          assert.equal(await questionnaire.getAttribute("rel"), "noopener noreferrer");
          const popupPromise = page.waitForEvent("popup");
          await questionnaire.click();
          const popup = await popupPromise;
          await popup.waitForLoadState();
          assert.equal(popup.url(), "https://questionnaire.example.test/final");
          assert.equal(await popup.evaluate(() => window.opener === null), true);
          await popup.close();
          const player = page.locator("video");
          await player.waitFor();
          await page.waitForFunction(() => (document.querySelector("video")?.readyState ?? 0) >= 1);
          await player.evaluate(video => { video.currentTime = Math.max(0, video.duration - 0.15); return video.play(); });
          await page.waitForFunction(() => document.querySelector("video")?.ended);
          await page.waitForTimeout(800);
          assert.equal((await page.evaluate(url => fetch(url).then(r => r.json()), progressUrl)).assessment, "LOCKED");
          await player.evaluate(video => { video.currentTime = 0; return video.play(); });
          await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) > 2);
          await player.evaluate(video => video.pause());
          const pausedAt = await player.evaluate(video => video.currentTime);
          await page.waitForFunction(async url => { const value = await (await fetch(url)).json(); return value.positionMs > 1000 && value.positionMs < 4000 && value.percent > 0; }, progressUrl, { timeout: 12000 });
          const before = await page.evaluate(url => fetch(url).then(r => r.json()), progressUrl);
          assert.ok(before.percent > 0 && before.percent < 95);
          await page.reload();
          await page.locator("video").waitFor();
          await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) > 1);
          const restored = await page.locator("video").evaluate(video => video.currentTime);
          assert.ok(Math.abs(restored - pausedAt) < 1, JSON.stringify({ restored, pausedAt, before }));
          await page.locator("video").evaluate(video => video.play());
          await page.waitForFunction(() => document.querySelector("video")?.ended, null, { timeout: 15000 });
          await page.waitForFunction(async url => (await (await fetch(url)).json()).assessment === "AVAILABLE", progressUrl, { timeout: 18000 });
          played = true;
        }
        await page.getByRole("link", { name: "Lección siguiente →" }).click();
        await page.getByRole("heading", { name: "Segunda lección" }).waitFor();
        if (!providerTested) {
          await page.getByText(/El vídeo de YouTube no está disponible/).waitFor();
          assert.equal(await page.getByLabel("Vídeo de YouTube no disponible").getAttribute("data-privacy-state"), "INFORMACION_PENDIENTE");
          assert.equal(await page.locator("iframe").count(), 0);
          assert.equal(await page.getByRole("button", { name: /Cargar reproductor/ }).count(), 0);
          await page.getByRole("link", { name: "Consultar privacidad y derechos" }).focus();
          assert.equal(await page.getByRole("link", { name: "Consultar privacidad y derechos" }).evaluate(node => node === document.activeElement), true);
          await page.addScriptTag({ content: axe.source });
          for (const viewportWidth of [375, 1440]) for (const appearance of ["Claro", "Oscuro"]) {
            await page.setViewportSize({ width: viewportWidth, height: 900 });
            const mode = appearance === "Claro" ? "light" : "dark";
            if (await page.locator("html").getAttribute("data-theme") !== mode) {
              await page.getByRole("button", { name: /^Tema de la interfaz:/ }).click();
              await page.getByRole("menuitemradio", { name: appearance, exact: true }).click();
              await page.waitForFunction(value => document.documentElement.dataset.theme === value, mode);
            }
            const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`));
            assert.deepEqual(violations, []);
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
          }
          await page.setViewportSize({ width, height: 900 });
          observations.push({ stage: "youtube-bloqueado", storage: await page.evaluate(async () => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage), indexedDB: (await indexedDB.databases()).map(db => db.name), iframes: document.querySelectorAll("iframe").length, scripts: [...document.querySelectorAll("script[src]")].map(node => new URL(node.src).hostname), images: [...document.querySelectorAll("img[src]")].map(node => new URL(node.src).hostname), hints: [...document.querySelectorAll('link[rel="preconnect"],link[rel="dns-prefetch"]')].map(node => node.getAttribute("href")) })) });
          await page.reload();
          await page.getByText(/El vídeo de YouTube no está disponible/).waitFor();
          const secondTab = await context.newPage();
          secondTab.on("request", request => { const url = new URL(request.url()); if (url.origin !== base) network.push({ stage: "segunda-pestana", host: url.hostname, type: request.resourceType() }); });
          await secondTab.goto(page.url());
          await secondTab.getByText(/El vídeo de YouTube no está disponible/).waitFor();
          assert.equal(await secondTab.locator("iframe").count(), 0);
          await secondTab.goto(base + "/formacion/curso-externo-anterior");
          await secondTab.getByText(/El vídeo de YouTube no está disponible/).waitFor();
          await secondTab.goBack();
          await secondTab.getByText(/El vídeo de YouTube no está disponible/).waitFor();
          await secondTab.close();
          await page.getByRole("link", { name: "Lección siguiente →" }).click();
          await page.getByRole("heading", { name: "Tercera lección" }).waitFor();
          await page.getByText(/El vídeo de Vimeo no está disponible/).waitFor();
          assert.equal(await page.getByLabel("Vídeo de Vimeo no disponible").getAttribute("data-privacy-state"), "INFORMACION_PENDIENTE");
          assert.equal(await page.locator("iframe").count(), 0);
          observations.push({ stage: "vimeo-bloqueado", storage: await page.evaluate(async () => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage), indexedDB: (await indexedDB.databases()).map(db => db.name), iframes: document.querySelectorAll("iframe").length, scripts: [...document.querySelectorAll("script[src]")].map(node => new URL(node.src).hostname), images: [...document.querySelectorAll("img[src]")].map(node => new URL(node.src).hostname), hints: [...document.querySelectorAll('link[rel="preconnect"],link[rel="dns-prefetch"]')].map(node => node.getAttribute("href")) })) });
          await page.getByRole("link", { name: "← Lección anterior" }).click();
          await page.getByRole("heading", { name: "Segunda lección" }).waitFor();
          providerTested = true;
        }
        await page.getByRole("link", { name: "← Lección anterior" }).click();
        await page.getByRole("heading", { name: "Primera lección" }).waitFor();
      }
      const trigger = page.getByRole("button", { name: /^Tema de la interfaz:/ });
      if (await page.locator("html").getAttribute("data-theme") !== theme) { await trigger.click(); await page.getByRole("menuitemradio", { name: theme === "light" ? "Claro" : "Oscuro", exact: true }).click(); }
      await page.addScriptTag({ content: axe.source });
      const report = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map(x => x.id + " " + x.nodes.map(n => n.target.join(" ")).join(", ")));
      issues.push(...report.map(issue => `${path} ${width} ${theme}: ${issue}`));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (overflow) issues.push(`${path} ${width} ${theme}: desbordamiento horizontal`);
      const routeSlug = path.replace(/^\/+|\/+$/g, "").replaceAll("/", "-") || "portada";
      await page.screenshot({ path: `${output}/formacion-${role}-${routeSlug}-${width}-${theme}.png`, fullPage: true });
    }
    observations.push({ stage: role, cookies: (await context.cookies()).map(({ name, domain, expires, secure, httpOnly, sameSite }) => ({ name, domain, expires, secure, httpOnly, sameSite })), storage: await page.evaluate(async () => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage), indexedDB: (await indexedDB.databases()).map(db => db.name), hints: [...document.querySelectorAll('link[rel="preconnect"],link[rel="dns-prefetch"]')].map(link => link.getAttribute("href")) })) });
    await context.close();
  }
  assert.deepEqual(issues, []);
  await writeFile(output + "/privacy-network-observation.json", JSON.stringify({ capturedAt: new Date().toISOString(), network, localResources, observations, note: "questionnaire.example.test es una ruta simulada; proveedores de vídeo no se simulan." }, null, 2));
  assert.deepEqual(network.filter(entry => provider.test(entry.host)), []);
  console.log("Formación y portal participante: comprobaciones visuales y axe en escritorio y móvil, claro y oscuro.");
} finally { await browser.close(); }
