import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { database } from "../../lib/database";
import { requireAdmin } from "../auth/access";
import { AccessError } from "../auth/policy";
import { assetFields, type AssetField } from "./institution";
import { institutionalStorage, type InstitutionalStorage } from "./storage";

const MiB = 1024 * 1024;

const limits = {
  logoId: { size: 2 * MiB, dimension: 4096, pixels: 12_000_000, output: 960 },
  faviconId: { size: 2 * MiB, dimension: 4096, pixels: 12_000_000, output: 48 },
  loginBackgroundId: { size: 10 * MiB, dimension: 7000, pixels: 24_000_000, output: 2200 },
  welcomeImageId: { size: 10 * MiB, dimension: 7000, pixels: 24_000_000, output: 1800 },
};

export async function readImage(request: Request, slot: AssetField) {
  const max = limits[slot].size;
  const reader = request.body?.getReader();
  if (!reader) throw new AccessError(400, "Selecciona una imagen.");
  if (Number(request.headers.get("content-length")) > max) {
    await reader.cancel();
    throw new AccessError(413, "El archivo supera el tamaño permitido.");
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) return Buffer.concat(chunks, total);
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      throw new AccessError(413, "El archivo supera el tamaño permitido.");
    }
    chunks.push(value);
  }
}

export async function sanitizeImage(bytes: Buffer, slot: AssetField) {
  const limit = limits[slot];
  if (bytes.length > limit.size) throw new AccessError(413, "El archivo supera el tamaño permitido.");
  const format = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? "png"
    : bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? "jpeg"
    : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" ? "webp"
    : null;
  if (!format) throw new AccessError(415, "Usa una imagen PNG, JPEG o WebP.");
  try {
    const input = sharp(bytes, { failOn: "warning", limitInputPixels: limit.pixels });
    const meta = await input.metadata();
    if (meta.format !== format || !meta.width || !meta.height ||
        Math.max(meta.width, meta.height) > limit.dimension || (meta.pages ?? 1) !== 1) {
      throw new AccessError(422, "Usa una imagen fija dentro de las dimensiones permitidas.");
    }
    const ready = input.autoOrient().resize({
      width: limit.output,
      height: limit.output,
      fit: slot === "faviconId" ? "contain" : "inside",
      withoutEnlargement: slot !== "faviconId",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });
    const encoder = slot === "faviconId" ? ready.png() : ready.webp({ quality: 84 });
    const { data, info } = await encoder.toBuffer({ resolveWithObject: true });
    if (info.size > limit.size) throw new AccessError(413, "La imagen optimizada supera el tamaño permitido.");
    return { data, width: info.width, height: info.height, contentType: "image/" + info.format };
  } catch (error) {
    if (error instanceof AccessError) throw error;
    throw new AccessError(422, "La imagen está dañada o supera los límites de dimensiones.");
  }
}

export async function uploadInstitutionalAsset(headers: Headers, slot: AssetField, bytes: Buffer, storage = institutionalStorage()) {
  const image = await sanitizeImage(bytes, slot);
  const id = randomUUID();
  const db = database();
  try {
    await storage.write(id, image.data);
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) {
      await storage.remove(id).catch(() => undefined);
    }
    throw error;
  }
  try {
    return await db.$transaction(async tx => {
      const actor = await requireAdmin(headers, tx, true);
      const current = await tx.siteSettings.findUniqueOrThrow({ where: { id: 1 }, select: { version: true } });
      await tx.institutionalAsset.create({
        data: { id, slot, contentType: image.contentType, width: image.width, height: image.height,
          bytes: image.data.length, uploadedById: actor.id },
      });
      await tx.auditLog.create({
        data: { actorId: actor.id, event: "institution.asset-uploaded", result: "ok", metadata: { version: current.version, slot, id } },
      });
      return { id };
    });
  } catch (error) {
    const row = await db.institutionalAsset.findUnique({ where: { id }, select: { id: true } }).catch(() => undefined);
    if (row === null) await storage.remove(id).catch(() => undefined);
    throw error;
  }
}

export async function imageResponse(id: string, asset: { contentType: string; bytes: number }, storage: InstitutionalStorage = institutionalStorage()) {
  const bytes = await storage.read(id).catch(() => null);
  if (!bytes || bytes.length !== asset.bytes) throw new AccessError(404, "Imagen no disponible.");
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": asset.contentType, "Content-Length": String(bytes.length),
    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'",
  } });
}

export async function publishedImage(id: string) {
  const db = database();
  const asset = await db.$transaction(async tx => {
    const current = await tx.siteSettings.findFirst({
      where: { id: 1, OR: assetFields.map(field => ({ [field]: id })) },
      select: { id: true },
    });
    if (!current) return null;
    return tx.institutionalAsset.findUnique({ where: { id, publishedAt: { not: null } } });
  });
  if (!asset) throw new AccessError(404, "Imagen no disponible.");
  return imageResponse(id, asset);
}
