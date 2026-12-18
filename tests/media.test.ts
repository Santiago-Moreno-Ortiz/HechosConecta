import { randomUUID } from "node:crypto";
import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { expect, it } from "vitest";
import { byteRange } from "../src/modules/media/range";
import { editMedia, externalVideo, providerUrls } from "../src/modules/media/contracts";
import { validateVtt } from "../src/modules/media/formats";
import { mediaStorage } from "../src/modules/media/storage";
import { captions } from "./fixtures/media";

it.each([
  ["bytes=2-5", { start: 2, end: 5 }],
  ["bytes=9-", { start: 9, end: 9 }],
  ["bytes=-3", { start: 7, end: 9 }],
  ["bytes=-10000000000000000000", { start: 0, end: 9 }],
  ["bytes=2-10000000000000000000", { start: 2, end: 9 }],
  ["bytes=9-2", false], ["bytes=-0", false], ["bytes=10-", false],
  ["bytes=0-0,2-3", false], ["bytes=-", false], ["items=0-1", false], [null, null],
] as const)("procesa o rechaza el rango %s", (value, expected) => {
  expect(byteRange(value, 10)).toEqual(expected);
});

it("normaliza únicamente enlaces de proveedores autorizados y genera URLs restringidas", () => {
  const id = "DemoAbc1_2-";
  for (const url of [
    "https://www.youtube.com/watch?v=" + id + "&t=10",
    "https://youtu.be/" + id,
    "https://youtube.com/shorts/" + id,
    "https://www.youtube-nocookie.com/embed/" + id,
  ]) expect(externalVideo(url)).toEqual({ provider: "YOUTUBE", externalId: id });
  for (const url of ["https://vimeo.com/12345678", "https://player.vimeo.com/video/12345678"]) {
    expect(externalVideo(url)).toEqual({ provider: "VIMEO", externalId: "12345678" });
  }
  for (const url of [
    "https://youtube.com.example.test/watch?v=" + id, "https://youtube.com@127.0.0.1/" + id,
    "https://www.youtube.com:9443/watch?v=" + id, "http://youtu.be/" + id, "https://vimeo.com/channels/1234",
    "<iframe src=https://youtu.be/" + id + ">", "javascript:alert(1)", "file:///var/video.mp4",
  ]) expect(externalVideo(url)).toBeNull();
  expect(providerUrls("YOUTUBE", id)?.embed).toBe("https://www.youtube-nocookie.com/embed/" + id);
  expect(providerUrls("VIMEO", "12345678")?.embed).toBe("https://player.vimeo.com/video/12345678?dnt=1");
  expect(providerUrls("VIMEO", "1/../../")).toBeNull();
});

it("comprueba estructura, UTF-8, duración y cabecera WebVTT", () => {
  expect(validateVtt(captions)).toEqual(captions);
  for (const bad of [
    Buffer.from([255, 255]), Buffer.from("WEBVTT\n"),
    Buffer.from("WEBVTT\n\nSTYLE\n::cue { color: red }\n"),
    Buffer.from("WEBVTT\n\n00:04.000 --> 00:01.000\nTexto\n"),
    Buffer.from("WEBVTT\n\n00:01.000 --> 00:02.000\nTexto\n\n00:00.000 --> 00:04.000\nPrueba\n"),
  ]) expect(() => validateVtt(bad)).toThrow(/WebVTT/);
});

it("rechaza varios subtítulos predeterminados y evita asignación de campos internos", () => {
  const track = { resourceId: randomUUID(), language: "es", label: "Español", isDefault: true };
  const input = { title: "Vídeo", description: null, coverId: null, tracks: [track] };
  expect(editMedia.parse(input)).toEqual(input);
  expect(editMedia.safeParse({ ...input, tracks: [track, { ...track, language: "ca" }] }).success).toBe(false);
  expect(editMedia.safeParse({ ...input, tracks: [track, { ...track, language: "ES", isDefault: false }] }).success).toBe(false);
  expect(editMedia.safeParse({ ...input, status: "READY" }).success).toBe(false);
});

it("aplica el límite sobre el flujo real, evita traversal y conserva rangos en disco", async () => {
  const root = await mkdtemp(join(tmpdir(), "hechos-media-unit-"));
  const storage = await mediaStorage(root);
  const id = randomUUID();
  const source = () => new ReadableStream<Uint8Array>({ start(controller) {
    controller.enqueue(Buffer.from("abcd"));
    controller.enqueue(Buffer.from("efgh"));
    controller.close();
  } });
  const signal = new AbortController().signal;
  await expect(storage.stage(id, source(), 5, signal)).rejects.toMatchObject({ status: 413 });
  await storage.removeIncomplete(id);
  expect(await readdir(root)).toEqual([]);
  await expect(storage.stage("../documento", source(), 9, signal)).rejects.toThrow();
  await expect(storage.stage(id, source(), 8, signal)).resolves.toBe(8);
  await storage.commit(id);
  const reopened = await mediaStorage(root);
  const stream = await reopened.open(id, false, 8, { start: 2, end: 4 });
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  expect(Buffer.concat(chunks).toString()).toBe("cde");
});

it("libera el descriptor al cancelar una lectura web antes de consumir todo el archivo", async () => {
  const root = await mkdtemp(join(tmpdir(), "hechos-media-close-"));
  const storage = await mediaStorage(root);
  const id = randomUUID();
  const bytes = Buffer.alloc(8 * 1024 * 1024);
  await storage.stage(id, new ReadableStream({ start(controller) { controller.enqueue(bytes); controller.close(); } }), bytes.length, new AbortController().signal);
  await storage.commit(id);
  const node = await storage.open(id, false, bytes.length);
  const closed = new Promise(resolve => node.once("close", resolve));
  const reader = Readable.toWeb(node).getReader();
  expect((await reader.read()).done).toBe(false);
  await reader.cancel();
  await closed;
  expect(node.destroyed).toBe(true);
});
