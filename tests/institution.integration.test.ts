import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFile, readdir, rename } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
import { snapshotOf } from "../src/modules/settings/brand";
import { defaultInstitution, type AssetField, type Institution } from "../src/modules/settings/institution";
import { uploadInstitutionalAsset } from "../src/modules/settings/assets";
import { institutionalStorage } from "../src/modules/settings/storage";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) {
  throw new Error("Ejecuta las pruebas institucionales mediante npm run test:integration.");
}
const base = process.env.BETTER_AUTH_URL!;
const assetsDir = process.env.INSTITUTION_ASSET_DIR!;
const db = database();
const endpoint = "/api/admin/settings";
let adminCookie: string;
let secondCookie: string;
let memberCookie: string;
let memberId: string;
let identity: Institution;
let version: number;
let originalLogo: string;
let secondLogo: string;
let oldPublishedVersion: number;
let image: Buffer;

afterAll(() => db.$disconnect());

function call(path: string, cookie = adminCookie, init: RequestInit = {}, origin = base) {
  // Chrome se ejecuta con spawnSync: una conexión inactiva puede caducar mientras
  // el bucle de eventos está bloqueado. Cada solicitud usa una conexión nueva.
  return fetch(base + path, { redirect: "manual", ...init, headers: { connection: "close", origin, cookie, ...init.headers } });
}

function jsonCall(path: string, method: string, body: object, cookie = adminCookie, origin = base) {
  return call(path, cookie, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, origin);
}

async function account(email: string, role: "admin" | "user") {
  const password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Cuenta institucional ficticia", email, password, role } });
  const response = await jsonCall("/api/auth/sign-in/email", "POST", { email, password }, "");
  expect(response.status).toBe(200);
  return { id: user.id, cookie: response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ") };
}

async function upload(slot: AssetField, body = image, cookie = adminCookie) {
  return call(endpoint + "/assets?slot=" + slot, cookie, { method: "POST", body: new Uint8Array(body) });
}

async function published() {
  const response = await call(endpoint);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  return response.json() as Promise<{ settings: Institution; version: number }>;
}

it("verifica ADMIN, sesión y origen en el editor y en las API", async () => {
  ({ cookie: adminCookie } = await account("institucion@example.test", "admin"));
  ({ cookie: secondCookie } = await account("institucion-dos@example.test", "admin"));
  ({ cookie: memberCookie, id: memberId } = await account("institucion-participante@example.test", "user"));
  expect((await call("/admin/personalizacion")).status).toBe(200);
  expect((await call("/admin/personalizacion", memberCookie)).headers.get("location")).toBe("/inicio");
  expect((await call("/admin/personalizacion", "")).headers.get("location")).toBe("/login");
  expect((await call(endpoint, memberCookie)).status).toBe(403);
  expect((await call(endpoint, "")).status).toBe(401);
  expect((await jsonCall(endpoint, "PATCH", {}, adminCookie, "https://ajeno.example")).status).toBe(403);
  const row = await published();
  expect(row.settings.platformName).toBe(defaultInstitution.platformName);
  expect(row.version).toBe(1);
  ({ settings: identity, version } = row);
});

it("aísla borradores y rechaza archivos no válidos, grandes y rutas ajenas", async () => {
  image = await sharp({ create: { width: 160, height: 100, channels: 4, background: "#28637b" } }).png().toBuffer();
  expect((await upload("logoId", Buffer.from("#!/bin/sh"))).status).toBe(415);
  expect((await upload("logoId", Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).status).toBe(422);
  expect((await upload("logoId", Buffer.alloc(2 * 1024 * 1024 + 1))).status).toBe(413);
  expect((await upload("logoId", image, memberCookie)).status).toBe(403);
  expect((await call("/api/institution/assets/..%2Flogo.image", "")).status).toBe(404);

  const logo = await upload("logoId");
  const background = await upload("loginBackgroundId");
  const favicon = await upload("faviconId");
  const welcome = await upload("welcomeImageId");
  for (const response of [logo, background, favicon, welcome]) expect(response.status).toBe(201);
  originalLogo = (await logo.json()).id;
  identity = {
    ...identity, logoId: originalLogo, loginBackgroundId: (await background.json()).id,
    faviconId: (await favicon.json()).id, welcomeImageId: (await welcome.json()).id,
  };
  expect((await call("/api/institution/assets/" + originalLogo, "")).status).toBe(404);
  expect((await call(endpoint + "/assets/" + originalLogo)).status).toBe(200);
  expect((await call(endpoint + "/assets/" + originalLogo, secondCookie)).status).toBe(404);
  expect((await jsonCall(endpoint, "PATCH", { settings: identity, version }, secondCookie)).status).toBe(422);
  expect((await published()).version).toBe(version);
});

it("reacciona a fallos parciales del almacenamiento y de la transacción", async () => {
  const before = await readdir(assetsDir);
  const storage = institutionalStorage();
  await expect(uploadInstitutionalAsset(new Headers(), "logoId", image, storage)).rejects.toMatchObject({ status: 401 });
  expect((await readdir(assetsDir)).sort()).toEqual(before.sort());

  const headers = new Headers({ cookie: adminCookie });
  const amount = await db.institutionalAsset.count();
  await expect(uploadInstitutionalAsset(headers, "logoId", image, {
    ...storage,
    async write(id, bytes) {
      await storage.write(id, bytes);
      throw new Error("Fallo de escritura simulado");
    },
  })).rejects.toThrow("Fallo de escritura simulado");
  expect(await db.institutionalAsset.count()).toBe(amount);
  expect((await readdir(assetsDir)).sort()).toEqual(before.sort());

  const file = join(assetsDir, originalLogo + ".image");
  await rename(file, file + ".held");
  try {
    expect((await jsonCall(endpoint, "PATCH", { settings: identity, version })).status).toBe(422);
    expect((await published()).version).toBe(version);
  } finally { await rename(file + ".held", file); }
});

it("publica textos y colores, conserva las sesiones y escapa el texto institucional", async () => {
  await db.user.update({ where: { id: memberId }, data: { theme: "dark" } });
  const sessions = await db.session.count({ where: { userId: memberId } });
  identity = {
    ...identity,
    platformName: "Conecta de prueba", slogan: "Identidad ficticia",
    welcomeTitle: "Bienvenida ficticia", welcomeText: "<script>texto institucional</script>",
    trainingTitle: "Formación ficticia", trainingText: "Un texto formativo de prueba",
    employmentTitle: "Empleo ficticio", employmentText: "Descripción de empleo de prueba",
    footerText: "Pie de página ficticio", accentColor: "#5993b0", contactEmail: "contacto@example.test",
    officialUrl: "https://example.test/organizacion",
    legalLinks: [{ label: "Privacidad ficticia", url: "https://example.test/privacidad" }],
  };
  for (const changes of [{ accentColor: "transparent" }, { secondaryColor: "#ffffff" }, { officialUrl: "javascript:alert(1)" }]) {
    expect((await jsonCall(endpoint, "PATCH", { version, settings: { ...identity, ...changes } })).status).toBe(400);
  }
  const response = await jsonCall(endpoint, "PATCH", { version, settings: identity });
  expect(response.status).toBe(200);
  oldPublishedVersion = version = (await response.json()).version;
  expect((await published()).settings).toEqual(identity);
  const login = await (await call("/login", "")).text();
  expect(login).toContain("Conecta de prueba");
  expect(login).toContain("Identidad ficticia");
  expect(login).toContain("&lt;script&gt;texto institucional&lt;/script&gt;");
  expect(login).not.toContain("<script>texto institucional</script>");
  expect(login).toContain("Pie de página ficticio");
  expect(login).not.toContain('href="/api/institution/assets/' + identity.faviconId + '"');
  expect(login).toContain('href="/identidad/favicon-hechos-32.png"');
  expect(login).toContain('src="/api/institution/assets/' + originalLogo + '"');
  expect(login).not.toContain("favicon-hechos.svg");
  expect(login).not.toContain("brand-symbol-default");
  expect(login).toContain("--brand-accent:#5993b0");
  expect(await (await call("/admin", adminCookie)).text()).toContain("Conecta de prueba");
  expect(await (await call("/inicio", memberCookie)).text()).toContain('data-theme="dark"');
  expect(await db.session.count({ where: { userId: memberId } })).toBe(sessions);
  expect((await db.user.findUniqueOrThrow({ where: { id: memberId } })).theme).toBe("dark");
  const asset = await call("/api/institution/assets/" + originalLogo, "");
  expect(asset.status).toBe(200);
  expect(asset.headers.get("content-type")).toBe("image/webp");
  expect(asset.headers.get("cache-control")).toBe("no-store");
  expect(Buffer.from(await asset.arrayBuffer())).toEqual(await readFile(join(assetsDir, originalLogo + ".image")));
});

it("protege contra escrituras concurrentes y restaura las imágenes sin borrar versiones", async () => {
  const response = await upload("logoId");
  secondLogo = (await response.json()).id;
  const changed = { ...identity, logoId: secondLogo };
  const simultaneous = await Promise.all([
    jsonCall(endpoint, "PATCH", { version, settings: changed }, adminCookie),
    jsonCall(endpoint, "PATCH", { version, settings: { ...identity, slogan: "Otra sesión" } }, secondCookie),
  ]);
  expect(simultaneous.map(response => response.status).sort()).toEqual([200, 409]);
  version = (await published()).version;
  if ((await published()).settings.logoId !== secondLogo) {
    expect((await jsonCall(endpoint, "PATCH", { version, settings: changed })).status).toBe(200);
    version++;
  }
  expect((await call("/api/institution/assets/" + originalLogo, "")).status).toBe(404);
  expect((await call("/api/institution/assets/" + secondLogo, "")).status).toBe(200);
  expect((await jsonCall(endpoint + "/restore", "POST", { version, target: oldPublishedVersion }, secondCookie)).status).toBe(200);
  version++;
  expect((await published()).settings).toEqual(identity);
  expect((await call("/api/institution/assets/" + originalLogo, "")).status).toBe(200);
  expect((await call("/api/institution/assets/" + secondLogo, "")).status).toBe(404);
  expect((await jsonCall(endpoint + "/restore", "POST", { version, target: "defaults" })).status).toBe(200);
  version++;
  expect((await published()).settings).toEqual(defaultInstitution);
  const login = await (await call("/login", "")).text();
  expect(login).toContain('href="/identidad/favicon-hechos-32.png"');
  expect(login).toContain("brand-symbol-default");
  const history = await (await call(endpoint + "/history")).json();
  expect(history.entries[0]).toMatchObject({ version, operation: "defaults", actorName: "Cuenta institucional ficticia" });
  expect(history.entries[1]).toMatchObject({ operation: "restore", restoredFrom: oldPublishedVersion });
  expect(history.entries[0]).not.toHaveProperty("snapshot");
  expect(await db.auditLog.count({ where: { event: { in: ["institution.publish", "institution.restore", "institution.defaults", "institution.assets-changed"] } } }))
    .toBeGreaterThanOrEqual(6);
});

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("Chrome verifica el editor responsive, borradores, publicaciones y restauración", () => {
  const result = spawnSync(process.execPath, ["scripts/test-institution-browser.mjs"], {
    input: JSON.stringify({ base, adminCookie, memberCookie, sample: image.toString("base64") }),
    stdio: ["pipe", "inherit", "inherit"], timeout: 150_000,
  });
  expect(result.status).toBe(0);
}, 160_000);

it("prepara la versión publicada para verificar reinicio y seed", async () => {
  version = (await published()).version;
  const response = await jsonCall(endpoint, "PATCH", {
    version,
    settings: { ...identity, platformName: "Portal de prueba tras reiniciar" },
  });
  expect(response.status).toBe(200);
  expect(snapshotOf(await db.siteSettings.findUniqueOrThrow({ where: { id: 1 } })).logoId).toBe(originalLogo);
});
