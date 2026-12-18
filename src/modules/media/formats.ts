import { execFile } from "node:child_process";
import { open } from "node:fs/promises";
import { promisify } from "node:util";
import { AccessError } from "../auth/policy";
import { sanitizeImage } from "../settings/assets";
import type { Kind } from "./contracts";
import { MiB, type MediaStorage } from "./storage";

const execute = promisify(execFile);

function run(tool: string, args: string[], signal: AbortSignal, maxBuffer = 64 * 1024) {
  return execute(process.env.MEDIA_PRLIMIT ?? "prlimit", ["--as=805306368", "--cpu=28", "--nofile=96", "--", tool, ...args], {
    encoding: "buffer", maxBuffer, timeout: 30_000, killSignal: "SIGKILL", signal, windowsHide: true,
    env: { PATH: process.env.PATH, LANG: "C", LC_ALL: "C", NODE_ENV: "production" },
  }).catch(error => {
    if (signal.aborted) throw signal.reason;
    if (error.code === "ENOENT" || Buffer.isBuffer(error.stderr) && error.stderr.toString("utf8").startsWith("prlimit: failed to execute")) throw new AccessError(503, "La herramienta de validación multimedia no está disponible.");
    throw new AccessError(422, "El archivo está dañado, no es compatible o tardó demasiado en validarse.");
  });
}

type ValidatedMedia = {
  mime: string;
  bytes: number;
  previewBytes?: number;
  durationMs?: number;
  width?: number;
  height?: number;
  pages?: number;
};

const validBrands = new Set(["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "MSNV"]);

async function validateMp4Boxes(path: string, size: number, signal: AbortSignal) {
  const file = await open(path, "r");
  try {
    let offset = 0;
    let count = 0;
    const boxes = new Set<string>();
    const header = Buffer.alloc(16);
    while (offset < size && count++ < 50_000) {
      signal.throwIfAborted();
      const { bytesRead } = await file.read(header, 0, header.byteLength, offset);
      if (bytesRead < 8) break;
      const base = header.readUInt32BE(0);
      const type = header.toString("ascii", 4, 8);
      const length = base === 1 && bytesRead === 16 ? Number(header.readBigUInt64BE(8)) : base || size - offset;
      const headerSize = base === 1 ? 16 : 8;
      if (!Number.isSafeInteger(length) || length < headerSize || offset + length > size) break;
      if (!offset && (type !== "ftyp" || base < 16 || !validBrands.has(header.toString("ascii", 8, 12)))) break;
      if (length > headerSize) boxes.add(type);
      offset += length;
    }
    if (offset !== size || !boxes.has("ftyp") || !boxes.has("moov") || !boxes.has("mdat")) {
      throw new AccessError(415, "Selecciona un MP4 completo. Exporta el vídeo como MP4 con vídeo H.264 y audio AAC, si tiene audio.");
    }
  } finally { await file.close(); }
}

type Probe = {
  format?: { duration?: string; size?: string };
  streams?: { codec_name: string; codec_type: string; width?: number; height?: number;
    pix_fmt?: string; channels?: number; nb_read_packets?: string; disposition?: { attached_pic?: number } }[];
};

async function probeVideo(path: string, bytes: number, signal: AbortSignal): Promise<ValidatedMedia> {
  await validateMp4Boxes(path, bytes, signal);
  const result = await run(process.env.MEDIA_FFPROBE ?? "ffprobe", [
    "-v", "error", "-max_alloc", "67108864", "-protocol_whitelist", "file", "-f", "mov",
    "-enable_drefs", "0", "-use_absolute_path", "0", "-probesize", "10000000",
    "-analyzeduration", "5000000", "-i", path, "-count_packets",
    "-show_entries", "format=duration,size:stream=codec_name,codec_type,width,height,pix_fmt,channels,nb_read_packets:stream_disposition=attached_pic",
    "-of", "json",
  ], signal);
  let report: Probe;
  try { report = JSON.parse(result.stdout.toString("utf8")); }
  catch { throw new AccessError(422, "No se pudieron leer los datos técnicos del vídeo."); }
  const video = report.streams?.filter(stream => stream.codec_type === "video") ?? [];
  const main = video[0];
  const durationMs = Math.round(Number(report.format?.duration) * 1000);
  const audio = report.streams?.filter(stream => stream.codec_type === "audio") ?? [];
  const width = main?.width ?? 0;
  const height = main?.height ?? 0;
  if (result.stderr.byteLength || Number(report.format?.size) !== bytes || video.length !== 1 ||
      main.codec_name !== "h264" || main.disposition?.attached_pic || !["yuv420p", "yuvj420p"].includes(main.pix_fmt ?? "") ||
      !width || !height || width > 3840 || height > 3840 || width * height > 3840 * 2160 ||
      !Number.isSafeInteger(durationMs) || durationMs < 1 || durationMs > 8 * 3600 * 1000 ||
      !(Number(main.nb_read_packets) > 0) || audio.length > 2 ||
      report.streams?.some(stream => !["video", "audio"].includes(stream.codec_type)) ||
      audio.some(item => item.codec_name !== "aac" || !item.channels || item.channels > 8 || !(Number(item.nb_read_packets) > 0))) {
    throw new AccessError(422, "Exporta un MP4 con un vídeo H.264 de 8 bits (4:2:0), hasta 4K y 8 horas, y audio AAC opcional. Carga los subtítulos por separado.");
  }
  return { mime: "video/mp4", bytes, width, height, durationMs };
}

function cueTime(value: string) {
  const parts = /^(?:(\d{2,4}):)?([0-5]\d):([0-5]\d)\.(\d{3})$/.exec(value);
  if (!parts) return NaN;
  return Number(parts[1] ?? 0) * 3600000 + Number(parts[2]) * 60000 + Number(parts[3]) * 1000 + Number(parts[4]);
}

export function validateVtt(bytes: Uint8Array) {
  try {
    const data = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/\r\n?/g, "\n");
    const [header, ...blocks] = data.trimEnd().split(/\n[ \t]*\n+/);
    if (!/^WEBVTT(?:[ \t][^\n]*)?$/.test(header) || header.includes("-->") || data.includes("\u0000")) throw Error();
    let previous = -1;
    let cues = 0;
    for (const block of blocks) {
      if (/^NOTE(?:\s|$)/.test(block)) continue;
      const lines = block.split("\n");
      if (!lines[0].includes("-->")) lines.shift();
      const timing = lines.shift();
      const times = /^(\S+)[ \t]+-->[ \t]+(\S+)$/.exec(timing ?? "");
      if (!times || !lines.length || lines.some(line => line.includes("-->"))) throw Error();
      const start = cueTime(times[1]);
      const end = cueTime(times[2]);
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < previous || end <= start || end > 8 * 3600000) throw Error();
      previous = start;
      cues++;
    }
    if (!cues) throw Error();
    return Buffer.from(data);
  } catch {
    throw new AccessError(422, "Usa un archivo WebVTT en UTF-8 con cabecera WEBVTT y marcas de tiempo válidas, sin estilos ni regiones personalizadas.");
  }
}

async function validatePdf(path: string, bytes: number, signal: AbortSignal) {
  const handle = await open(path, "r");
  try {
    const header = Buffer.alloc(8);
    const tail = Buffer.alloc(Math.min(1024, bytes));
    await handle.read(header, 0, header.length, 0);
    await handle.read(tail, 0, tail.length, bytes - tail.length);
    if (!/^%PDF-[12]\.\d$/.test(header.toString("ascii")) || !/%%EOF\s*$/.test(tail.toString("ascii"))) {
      throw new AccessError(415, "Selecciona un documento PDF completo.");
    }
  } finally { await handle.close(); }
  const input = await run(process.env.MEDIA_PDFINFO ?? "pdfinfo", [path], signal);
  const info = input.stdout.toString("utf8");
  const pages = Number(/^Pages:\s*(\d+)\s*$/m.exec(info)?.[1]);
  if (input.stderr.length || !pages || pages > 500 || !/^Encrypted:\s*no\s*$/m.test(info) || !/^JavaScript:\s*no\s*$/m.test(info)) {
    throw new AccessError(422, "Usa un PDF sin cifrado ni JavaScript, de hasta 500 páginas.");
  }
  const preview = await run(process.env.MEDIA_PDFTOPPM ?? "pdftoppm", [
    "-f", "1", "-l", "1", "-scale-to", "900", "-singlefile", "-png", path,
  ], signal, 4 * MiB);
  if (preview.stderr.length || !preview.stdout.length) throw new AccessError(422, "No se pudo validar la primera página del PDF.");
  return { pages, preview: preview.stdout };
}

export async function validateMedia(kind: Kind, storage: MediaStorage, id: string, bytes: number, signal: AbortSignal): Promise<ValidatedMedia> {
  if (kind === "VIDEO") return storage.withStageFile(id, path => probeVideo(path, bytes, signal));
  if (kind === "PDF") {
    const { pages, preview } = await storage.withStageFile(id, path => validatePdf(path, bytes, signal));
    await storage.writePreview(id, preview);
    return { mime: "application/pdf", bytes, pages, previewBytes: preview.length };
  }
  const body = await storage.readStage(id);
  if (kind === "SUBTITLE") {
    const data = validateVtt(body);
    await storage.replaceStage(id, data);
    return { mime: "text/vtt", bytes: data.length };
  }
  const image = await sanitizeImage(body, "loginBackgroundId");
  await storage.replaceStage(id, image.data);
  return { mime: image.contentType, bytes: image.data.length, width: image.width, height: image.height };
}
