import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
const { base, cookie } = JSON.parse(await new Response(process.stdin).text());
const profile = await mkdtemp("/tmp/hechos-chrome-");
const browser = spawn(
  "google-chrome",
  [
    "--headless",
    "--disable-background-networking",
    "--disable-sync",
    "--disable-gpu",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profile,
    "about:blank",
  ],
  { stdio: "ignore" },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    port = (
      await readFile(profile + "/DevToolsActivePort", "utf8").catch(() => "")
    ).split("\n")[0];
  }
  const [tab] = await (
    await fetch("http://127.0.0.1:" + port + "/json/list")
  ).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const pending = new Map();
  let seq = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    pending.get(m.id)?.(m);
    pending.delete(m.id);
  };
  const call = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, (m) =>
        m.error ? reject(Error(method)) : resolve(m.result),
      );
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) =>
    (await call("Runtime.evaluate", { expression, returnByValue: true })).result
      .value;
  for (const part of cookie.split("; ")) {
    const i = part.indexOf("=");
    await call("Network.setCookie", {
      url: base,
      name: part.slice(0, i),
      value: part.slice(i + 1),
      secure: true,
      httpOnly: true,
    });
  }
  for (const width of [1280, 390]) {
    await call("Emulation.setDeviceMetricsOverride", {
      width,
      height: 850,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await call("Page.navigate", { url: base + "/admin/usuarios" });
    let ready = false;
    for (let i = 0; i < 80 && !ready; i++) {
      await sleep(100);
      ready = await evaluate(
        "document.querySelectorAll('tbody tr').length===20",
      );
    }
    if (!ready) throw Error("El listado no llegó a mostrarse");
    if (!(await evaluate("document.documentElement.scrollWidth<=innerWidth")))
      throw Error("Desbordamiento de página");
    await writeFile(
      "/tmp/hechos-panel-" + width + ".png",
      Buffer.from((await call("Page.captureScreenshot")).data, "base64"),
    );
    await evaluate(
      "[...document.querySelectorAll('button')].find(b=>b.textContent==='Nuevo usuario').click()",
    );
    await sleep(100);
    if (
      !(await evaluate(
        "document.querySelector('dialog[open]')?.contains(document.activeElement)",
      ))
    )
      throw Error("Foco del diálogo");
    await call("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Escape",
      windowsVirtualKeyCode: 27,
    });
    await call("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Escape",
      windowsVirtualKeyCode: 27,
    });
  }
  await call("Network.clearBrowserCookies");
  ws.close();
  console.log("Vista de escritorio y móvil verificadas.");
} finally {
  browser.kill();
}
