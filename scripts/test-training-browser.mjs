import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import axe from "axe-core";
const { base, admin, member, progressUrl, externalProgressUrl, vimeoProgressUrl } = JSON.parse(await new Response(process.stdin).text());
const output = process.env.HECHOS_SCREENSHOTS_DIR ?? "/tmp/hechos-training-shots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
const issues = [];
let played = false;
let providerTested = false;
let editorTested = false;
let navigationTested = false;
try {
  for (const [role, cookie, paths] of [["admin", admin, ["/admin/formacion"]], ["participante", member, ["/inicio", "/formacion", "/formacion/curso-visual", "/historial"]]]) {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    await context.addCookies(cookie.split("; ").map(part => { const i = part.indexOf("="); return { url: base.replace("http:", "https:") + "/", name: part.slice(0, i), value: part.slice(i + 1), secure: true, httpOnly: true }; }));
    let questionnaireRequests = 0;
    await context.route("https://questionnaire.example.test/**", route => { questionnaireRequests++; return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Cuestionario de prueba</title><h1>Cuestionario externo simulado</h1>" }); });
    const page = await context.newPage();
    await page.route("https://www.youtube.com/iframe_api", route => route.fulfill({ contentType: "application/javascript", body: `window.YT={Player:class { constructor(el,opts){this.pos=0;this.opts=opts;window.__emitHechosYoutube=(state,pos)=>{this.pos=pos;opts.events.onStateChange({data:state,target:this})};queueMicrotask(()=>opts.events.onReady({target:this}))}getCurrentTime(){return this.pos}getDuration(){return 6}seekTo(pos){this.pos=pos}destroy(){} }};window.onYouTubeIframeAPIReady();` }));
    await page.route("https://www.youtube-nocookie.com/embed/**", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Proveedor simulado</title>" }));
    await page.route("https://player.vimeo.com/video/**", route => route.fulfill({ contentType: "text/html", body: `<!doctype html><title>Vimeo simulado</title><script>window.addEventListener('message',e=>{const m=typeof e.data==='string'?JSON.parse(e.data):e.data;if(m.method==='ping')parent.postMessage({method:'ping',value:true},'*');if(m.method==='getPlayed')parent.postMessage({method:'getPlayed',value:[{start:0,end:1}]},'*');if(m.method==='getDuration')parent.postMessage({method:'getDuration',value:6},'*');if(m.method==='setCurrentTime')parent.postMessage({method:'setCurrentTime',value:m.value},'*')});parent.postMessage({event:'ready'},'*');</script>` }));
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
        await Promise.all([page.waitForResponse(r => r.url().endsWith("/draft") && r.request().method() === "POST"), page.getByRole("button", { name: "Volver a borrador", exact: true }).click()]);
        await page.getByRole("button", { name: "Publicar", exact: true }).waitFor();
        await page.getByRole("listitem").filter({ hasText: "Primera lección" }).getByRole("button", { name: "Editar", exact: true }).click();
        await page.getByLabel("Enlace al cuestionario", { exact: true }).fill("https://questionnaire.example.test/final");
        await page.getByLabel("Nombre del botón (opcional)", { exact: true }).fill("Responder cuestionario");
        const saved = page.waitForResponse(r => r.url().includes("/lecciones/") && r.request().method() === "POST");
        await page.getByRole("button", { name: "Guardar lección", exact: true }).click();
        assert.equal((await saved).status(), 200);
        await page.getByRole("listitem").filter({ hasText: "Primera lección" }).getByRole("button", { name: "Editar", exact: true }).click();
        assert.equal(await page.getByLabel("Enlace al cuestionario", { exact: true }).inputValue(), "https://questionnaire.example.test/final");
        await Promise.all([page.waitForResponse(r => r.url().endsWith("/publish") && r.request().method() === "POST"), page.getByRole("button", { name: "Publicar", exact: true }).click()]);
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
          await page.getByRole("button", { name: "Cargar reproductor de YouTube" }).click();
          await page.waitForFunction(() => typeof window.__emitHechosYoutube === "function");
          await page.evaluate(() => window.__emitHechosYoutube(1, 0));
          await page.waitForFunction(async url => (await (await fetch(url)).json()).durationMs === 6000, externalProgressUrl);
          await page.evaluate(() => window.__emitHechosYoutube(2, 5));
          await page.waitForFunction(async url => (await (await fetch(url)).json()).positionMs === 5000, externalProgressUrl, { timeout: 12000 });
          const external = await page.evaluate(url => fetch(url).then(r => r.json()), externalProgressUrl);
          assert.equal(external.completed, false);
          assert.equal(external.percent, 0);
          await page.getByRole("link", { name: "Lección siguiente →" }).click();
          await page.getByRole("heading", { name: "Tercera lección" }).waitFor();
          await page.getByRole("button", { name: "Cargar reproductor de Vimeo" }).click();
          await page.waitForFunction(() => [...document.querySelectorAll("iframe")].some(frame => frame.src.includes("player.vimeo.com")));
          const frame = await (await page.locator('iframe[src*="player.vimeo.com"]').elementHandle()).contentFrame();
          assert.ok(frame);
          await frame.waitForURL("**/video/**");
          await frame.waitForLoadState();
          await page.waitForTimeout(500);
          await frame.evaluate(() => window.parent.postMessage({ event: "play", data: { seconds: 0, duration: 6, percent: 0 } }, "*"));
          await page.waitForFunction(async url => (await (await fetch(url)).json()).durationMs === 6000, vimeoProgressUrl, { timeout: 12000 });
          await frame.evaluate(() => window.parent.postMessage({ event: "pause", data: { seconds: 1, duration: 6, percent: 1 / 6 } }, "*"));
          await page.waitForFunction(async url => (await (await fetch(url)).json()).percent > 0, vimeoProgressUrl, { timeout: 15000 });
          assert.equal((await page.evaluate(url => fetch(url).then(r => r.json()), vimeoProgressUrl)).completed, false);
          await frame.evaluate(() => window.parent.postMessage({ event: "error", data: { method: "getPlayed", name: "Error", message: "Fallo simulado" } }, "*"));
          await page.getByRole("alert").filter({ hasText: "eventos del proveedor" }).waitFor();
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
    await context.close();
  }
  assert.deepEqual(issues, []);
  console.log("Formación y portal participante: comprobaciones visuales y axe en escritorio y móvil, claro y oscuro.");
} finally { await browser.close(); }
