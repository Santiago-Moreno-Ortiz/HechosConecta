import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { request as httpRequest } from "node:http";
import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
import { fixturePdf, fixtureVideo, captions } from "./fixtures/media";

const testDb = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(testDb) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + testDb) {
  throw new Error("Ejecuta la integración mediante npm run test:integration.");
}
const base = process.env.BETTER_AUTH_URL!;
const root = process.env.MEDIA_ASSET_DIR!;
const endpoint = "/api/admin/media";
const db = database();
let admin: Account;
let other: Account;
let member: Account;
let videoId: string;
let video: Buffer;
let logoId: string;
let captionsId: string;
let pdfId: string;
let externalId: string;

type Account = { id: string; cookie: string };
afterAll(() => db.$disconnect());

type TestRequest = { method?: string; headers?: Record<string, string>; body?: string | Uint8Array };

function call(path: string, cookie = admin?.cookie ?? "", init: TestRequest = {}, origin = base) {
  const { method = "GET", body } = init;
  const length = typeof body === "string" ? Buffer.byteLength(body) : body?.byteLength;
  // Cada medición HTTP es independiente de los sockets interrumpidos a propósito por las demás pruebas.
  return new Promise<Response>((resolve, reject) => {
    const req = httpRequest(base + path, {
      agent: false, method,
      headers: { origin, cookie, ...init.headers, ...(length !== undefined && { "content-length": length }) },
    }, response => {
      const headers = new Headers();
      for (const [name, value] of Object.entries(response.headers)) {
        if (typeof value === "string") headers.set(name, value);
        else if (value) for (const part of value) headers.append(name, part);
      }
      const chunks: Buffer[] = [];
      response.on("data", chunk => chunks.push(chunk));
      response.on("error", reject);
      response.on("end", () => resolve(new Response(
        chunks.length ? new Uint8Array(Buffer.concat(chunks)) : null,
        { status: response.statusCode, headers },
      )));
    });
    req.on("error", error => reject(new Error(`Falló ${method} ${path}.`, { cause: error })));
    req.setTimeout(8000, () => req.destroy(new Error("Tiempo de respuesta agotado.")));
    req.end(body);
  });
}
function json(path: string, method: string, data: object, cookie?: string, origin?: string) {
  return call(path, cookie, { method, body: JSON.stringify(data), headers: { "content-type": "application/json" } }, origin);
}

async function account(email: string, role: "admin" | "user"): Promise<Account> {
  const password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Prueba multimedia", email, password, role } });
  const response = await json("/api/auth/sign-in/email", "POST", { email, password }, "");
  expect(response.status).toBe(200);
  return { id: user.id, cookie: response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ") };
}

function upload(kind: string, title: string, bytes: Buffer, cookie?: string) {
  return call(endpoint + "/upload?kind=" + kind, cookie, {
    method: "POST", headers: { "x-media-title": encodeURIComponent(title), "content-type": "application/octet-stream" },
    body: new Uint8Array(bytes),
  });
}

async function created(response: Response) {
  const data = await response.json();
  expect(response.status, JSON.stringify(data)).toBe(201);
  return data.id as string;
}

function bytesFor(id: string, cookie?: string, range?: string) {
  return call("/api/media/" + id, cookie, { headers: range ? { range } : {} });
}

function waitFor(operation: () => Promise<boolean>) {
  return expect.poll(operation, { timeout: 5000, interval: 80 }).toBe(true);
}

function partialUpload(who: Account, title: string, body: Buffer) {
  const connection = httpRequest(base + endpoint + "/upload?kind=VIDEO", {
    method: "POST",
    headers: { origin: base, cookie: who.cookie, "x-media-title": encodeURIComponent(title), "content-type": "application/octet-stream" },
  });
  connection.on("error", () => undefined);
  connection.write(body.subarray(0, 1024));
  return connection;
}

it("protege biblioteca, escritura y entrega con sesión válida, rol y origen", async () => {
  admin = await account("media-administracion@example.test", "admin");
  other = await account("media-segunda@example.test", "admin");
  member = await account("media-participante@example.test", "user");
  expect((await call("/admin/multimedia")).status).toBe(200);
  expect((await call("/admin/multimedia", member.cookie)).headers.get("location")).toBe("/inicio");
  expect((await call("/admin/multimedia", "")).headers.get("location")).toBe("/login");
  expect((await call(endpoint, member.cookie)).status).toBe(403);
  expect((await call(endpoint, "")).status).toBe(401);
  expect((await json(endpoint, "POST", {}, admin.cookie, "https://ajeno.example")).status).toBe(403);
  expect((await upload("VIDEO", "No autorizado", Buffer.from("x"), member.cookie)).status).toBe(403);
  await db.user.update({ where: { id: other.id }, data: { temporaryUntil: new Date(Date.now() + 300_000) } });
  try { expect((await call(endpoint, other.cookie)).status).toBe(403); }
  finally { await db.user.update({ where: { id: other.id }, data: { temporaryUntil: null } }); }
});

it("valida y conserva un MP4 H.264/AAC y sus metadatos reales", async () => {
  const fixtures = await mkdtemp(join(tmpdir(), "hechos-media-fixture-"));
  video = fixtureVideo(join(fixtures, "correcto.mp4"));
  videoId = await created(await upload("VIDEO", "Vídeo local de prueba", video));
  const row = await db.mediaResource.findUniqueOrThrow({ where: { id: videoId } });
  expect(row).toMatchObject({ mime: "video/mp4", width: 320, height: 180, bytes: video.length, status: "READY" });
  expect(row.durationMs).toBeGreaterThanOrEqual(5900);
  expect(await readFile(join(root, videoId + ".media"))).toEqual(video);
  expect((await readdir(root)).some(file => file.endsWith(".upload"))).toBe(false);

  const bad = fixtureVideo(join(fixtures, "incompatible.mp4"), true);
  expect((await upload("VIDEO", "Códec incompatible", bad)).status).toBe(422);
  expect((await upload("VIDEO", "Vídeo truncado", video.subarray(0, video.length - 100))).status).toBe(415);
}, 20_000);

it("rechaza formatos manipulados, archivos inválidos y exceso de bytes con o sin Content-Length", async () => {
  expect((await upload("VIDEO", "Firma falsa", Buffer.from("texto ftyp isom"))).status).toBe(415);
  expect((await upload("PDF", "Ejecutable", Buffer.from("#!/bin/sh\n"))).status).toBe(415);
  expect((await upload("SUBTITLE", "Subtítulos inválidos", Buffer.from("esto no es VTT"))).status).toBe(422);
  expect((await upload("IMAGE", "Firma manipulada", Buffer.from("<svg/>"))).status).toBe(415);
  const over = 4 * 1024 * 1024 + 1;
  expect((await upload("VIDEO", "Supera límite declarado", Buffer.alloc(over))).status).toBe(413);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < 5; i++) controller.enqueue(new Uint8Array(1024 * 1024));
      controller.close();
    },
  });
  const response = await fetch(base + endpoint + "/upload?kind=VIDEO", {
    method: "POST", headers: { origin: base, cookie: admin.cookie, "x-media-title": "Supera limite por flujo" },
    body: stream, duplex: "half",
  } as RequestInit & { duplex: "half" });
  expect(response.status).toBe(413);
  await waitFor(async () => !(await readdir(root)).some(file => file.endsWith(".upload")));
  expect(await db.mediaResource.count({ where: { title: "Supera limite por flujo", status: "FAILED" } })).toBe(1);
});

it("cancela cargas interrumpidas, limita la concurrencia y reconcilia cargas abandonadas", async () => {
  const one = partialUpload(admin, "Carga parcial primera", video);
  const two = partialUpload(other, "Carga parcial segunda", video);
  try {
    await waitFor(async () => await db.mediaResource.count({
      where: { title: { startsWith: "Carga parcial" }, status: "UPLOADING" },
    }) === 2);
    const third = await upload("VIDEO", "Tercera carga rechazada", video);
    expect(third.status).toBe(429);
  } finally { one.destroy(); two.destroy(); }
  await waitFor(async () => (await db.mediaResource.count({
    where: { title: { startsWith: "Carga parcial" }, status: "FAILED", leaseUntil: null },
  })) === 2);
  expect((await readdir(root)).some(file => file.endsWith(".upload"))).toBe(false);

  const dead = randomUUID();
  await db.mediaResource.create({ data: {
    id: dead, title: "Carga simulada tras caída", origin: "LOCAL", kind: "VIDEO", status: "PROCESSING",
    actorId: admin.id, leaseUntil: new Date(0), reservedBytes: 1024,
  } });
  await writeFile(join(root, dead + ".media"), "archivo creado antes de confirmar");
  expect((await call(endpoint)).status).toBe(200);
  await expect(readFile(join(root, dead + ".media"))).rejects.toMatchObject({ code: "ENOENT" });
  expect((await db.mediaResource.findUniqueOrThrow({ where: { id: dead } })).status).toBe("FAILED");
}, 14_000);

it("carga imágenes verificadas, genera vista previa PDF y asocia subtítulos y portada", async () => {
  const image = await sharp({ create: { width: 420, height: 240, channels: 3, background: "#28637b" } }).png().toBuffer();
  logoId = await created(await upload("IMAGE", "Portada sintética", image, other.cookie));
  pdfId = await created(await upload("PDF", "Documento sintético", fixturePdf(), other.cookie));
  captionsId = await created(await upload("SUBTITLE", "Subtítulos en español", captions, other.cookie));
  const logo = await bytesFor(logoId);
  expect(logo.headers.get("content-type")).toBe("image/webp");
  await logo.arrayBuffer();
  const pdf = await bytesFor(pdfId);
  expect(pdf.headers.get("content-disposition")).toContain("attachment");
  await pdf.arrayBuffer();
  const preview = await bytesFor(pdfId + "?preview=1");
  expect(preview.status).toBe(200);
  expect((await sharp(Buffer.from(await preview.arrayBuffer())).metadata()).format).toBe("png");
  const subtitles = await bytesFor(captionsId);
  expect(subtitles.headers.get("content-type")).toBe("text/vtt");
  expect(await subtitles.text()).toBe(captions.toString());
  const settings = { title: "Vídeo local de prueba", description: "Material sintético autorizado para la prueba.", coverId: logoId,
    tracks: [{ resourceId: captionsId, language: "es", label: "Español", isDefault: true }] };
  expect((await json(endpoint + "/" + videoId, "PATCH", { ...settings, coverId: pdfId })).status).toBe(422);
  expect((await json(endpoint + "/" + videoId, "PATCH", { ...settings, status: "READY" })).status).toBe(400);
  const updated = await json(endpoint + "/" + videoId, "PATCH", settings);
  expect(updated.status, await updated.clone().text()).toBe(200);
  expect(await updated.json()).toMatchObject(settings);
  const altered = await json(endpoint + "/" + videoId, "PATCH", { ...settings, tracks: [{ ...settings.tracks[0], label: "Español de prueba" }] });
  expect(altered.status, await altered.clone().text()).toBe(200);
}, 15_000);

it("normaliza YouTube y Vimeo y comprueba filtros, búsqueda literal, orden y paginación", async () => {
  externalId = await created(await json(endpoint, "POST", {
    title: "Demostración de YouTube", url: "https://youtu.be/DemoAbc1_2-", description: null,
  }));
  const vimeo = await created(await json(endpoint, "POST", {
    title: "Demostración de Vimeo", url: "https://vimeo.com/12345678", description: null,
  }));
  for (const url of ["<iframe src=https://example.test>", "http://127.0.0.1/private", "https://youtube.com.example.test/watch?v=DemoAbc1_2-"]) {
    expect((await json(endpoint, "POST", { title: "No válido", url, description: null })).status).toBe(422);
  }
  expect((await db.mediaResource.findUniqueOrThrow({ where: { id: vimeo } }))).toMatchObject({ externalId: "12345678", provider: "VIMEO" });
  const first = await (await call(endpoint + "?kind=VIDEO&origin=EXTERNAL&q=demostración&sort=title&size=1")).json();
  const second = await (await call(endpoint + "?kind=VIDEO&origin=EXTERNAL&q=demostración&sort=title&size=1&page=2")).json();
  expect(first).toMatchObject({ total: 2, entries: [{ id: vimeo }] });
  expect(second).toMatchObject({ total: 2, page: 2, entries: [{ id: externalId }] });
  expect((await (await call(endpoint + "?q=%25&status=")).json()).total).toBe(0);
  expect(first.summary).toMatchObject({ localVideos: 1, externalVideos: 2, images: 1, documents: 1 });
  expect(first.summary.storedBytes).toBeGreaterThanOrEqual(video.length);
});

it("bloquea los archivos privados, archivados y dependencias sin permitir borrado", async () => {
  expect((await bytesFor(videoId, member.cookie)).status).toBe(403);
  expect((await bytesFor(videoId, "")).status).toBe(401);
  expect((await bytesFor("%2e%2e%2farchivo")).status).toBe(404);
  expect((await call(endpoint + "/" + logoId, admin.cookie, { method: "DELETE" })).status).toBe(405);
  for (const id of [logoId, captionsId]) expect((await json(endpoint + "/" + id + "/archive", "POST", {})).status).toBe(409);
  expect((await json(endpoint + "/" + pdfId + "/archive", "POST", {})).status).toBe(200);
  expect((await bytesFor(pdfId)).status).toBe(404);
  expect((await call("/api/media/" + pdfId + "?preview=1")).status).toBe(404);
  expect((await readFile(join(root, pdfId + ".media"))).length).toBeGreaterThan(0);
  expect((await (await call(endpoint + "?status=ARCHIVED")).json()).entries).toEqual([expect.objectContaining({ id: pdfId })]);
});

it("entrega bytes reales completos y parciales, y rechaza rangos no satisfacibles", async () => {
  const head = await call("/api/media/" + videoId, admin.cookie, { method: "HEAD" });
  expect(head.status).toBe(200);
  expect(head.headers.get("content-length")).toBe(String(video.length));
  expect(head.headers.get("accept-ranges")).toBe("bytes");
  const complete = await bytesFor(videoId);
  expect(complete.status).toBe(200);
  expect(complete.headers.get("content-type")).toBe("video/mp4");
  expect(Buffer.from(await complete.arrayBuffer())).toEqual(video);
  for (const [header, start, end] of [
    ["bytes=203-815", 203, 815], ["bytes=200-", 200, video.length - 1], ["bytes=-155", video.length - 155, video.length - 1],
  ] as const) {
    const response = await bytesFor(videoId, admin.cookie, header);
    expect(response.status).toBe(206);
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(response.headers.get("content-type")).toBe("video/mp4");
    expect(response.headers.get("content-range")).toBe(`bytes ${start}-${end}/${video.length}`);
    expect(response.headers.get("content-length")).toBe(String(end - start + 1));
    expect(Buffer.from(await response.arrayBuffer())).toEqual(video.subarray(start, end + 1));
  }
  for (const bad of ["bytes=999999999-", "bytes=-0", "bytes=20-2", "bytes=1-2,3-4"]) {
    const response = await bytesFor(videoId, admin.cookie, bad);
    expect(response.status).toBe(416);
    expect(response.headers.get("content-range")).toBe("bytes */" + video.length);
  }
});

it("transmite ocho rangos concurrentes, tolera desconexiones y registra operaciones sin URLs", async () => {
  const started = performance.now();
  const transfers = await Promise.all(Array.from({ length: 8 }, async (_item, i) => {
    const start = i * 8192;
    const response = await bytesFor(videoId, i % 2 ? admin.cookie : other.cookie, `bytes=${start}-${start + 65_535}`);
    expect(response.status).toBe(206);
    const payload = Buffer.from(await response.arrayBuffer());
    expect(payload).toEqual(video.subarray(start, start + 65_536));
    return payload.length;
  }));
  const elapsed = Math.round(performance.now() - started);
  expect(elapsed).toBeLessThan(5000);
  console.log(`Streaming acotado: 8 rangos simultáneos, ${transfers.reduce((sum, bytes) => sum + bytes, 0)} bytes, ${elapsed} ms.`);
  await new Promise<void>((resolve, reject) => {
    const connection = httpRequest(base + "/api/media/" + videoId, { headers: { cookie: admin.cookie } }, response => {
      response.once("data", () => { response.destroy(); resolve(); });
      response.once("error", error => { if (error.message !== "aborted") reject(error); });
    });
    connection.once("error", reject);
    connection.end();
  });
  expect((await bytesFor(videoId, admin.cookie, "bytes=0-15")).status).toBe(206);
  const events = await db.auditLog.findMany({ where: { event: { startsWith: "media." } } });
  for (const action of ["uploaded", "upload-failed", "upload-expired", "external-added", "metadata-edited", "cover-changed", "subtitles-changed", "archived"]) {
    expect(events.some(event => event.event === "media." + action)).toBe(true);
  }
  expect(JSON.stringify(events.map(event => event.metadata))).not.toMatch(/https?:\/\//);
  expect((await call("/api/health", "")).status).toBe(200);
  expect((await call("/api/ready", "")).status).toBe(200);
});

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("Chrome reproduce el vídeo y valida cargas, temas y biblioteca responsive", async () => {
  const browser = await account("media-navegador@example.test", "admin");
  const result = spawnSync(process.execPath, ["scripts/test-media-browser.mjs"], {
    input: JSON.stringify({ base, cookie: browser.cookie, video: video.toString("base64"), videoId }),
    stdio: ["pipe", "inherit", "inherit"], timeout: 120_000,
  });
  expect(result.status).toBe(0);
}, 128_000);
