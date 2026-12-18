import { randomUUID } from "node:crypto";
import { database } from "../../lib/database";
import { requireAdmin } from "../auth/access";
import { AccessError } from "../auth/policy";
import { type Kind } from "./contracts";
import { validateMedia } from "./formats";
import { lockMedia, mediaAudit } from "./library";
import { diskReserve, libraryCapacity, mediaLimits, mediaStorage, MiB, uploadTimeout, type MediaStorage } from "./storage";

const leaseGrace = 60_000;

async function reserve(headers: Headers, title: string, kind: Kind, amount: number, storage: MediaStorage) {
  return database().$transaction(async db => {
    const actor = await requireAdmin(headers, db, true);
    await lockMedia(db);
    const active = await db.mediaResource.findMany({
      where: { status: { in: ["UPLOADING", "PROCESSING"] } },
      select: { actorId: true, reservedBytes: true },
    });
    if (active.length >= 2 || active.some(item => item.actorId === actor.id)) {
      throw new AccessError(429, "Hay cargas en curso. Espera a que terminen antes de volver a intentarlo.");
    }
    const reserved = active.reduce((total, item) => total + (item.reservedBytes ?? 0), 0);
    const [stored] = await db.$queryRaw<{ bytes: bigint }[]>`
      SELECT COALESCE(SUM(COALESCE("bytes", 0)::BIGINT + COALESCE("previewBytes", 0)), 0)::BIGINT AS bytes
      FROM "MediaResource" WHERE "status" IN ('READY', 'ARCHIVED')
    `;
    if (Number(stored.bytes) + reserved + amount > libraryCapacity() ||
        await storage.available() < diskReserve + reserved + amount) {
      throw new AccessError(507, "No hay espacio suficiente para esta carga en la biblioteca.");
    }
    return db.mediaResource.create({ data: {
      id: randomUUID(), title, kind, origin: "LOCAL", status: "UPLOADING",
      actorId: actor.id, reservedBytes: amount, leaseUntil: new Date(Date.now() + uploadTimeout + leaseGrace),
    }, select: { id: true, actorId: true } });
  });
}

async function cleanFailed(id: string, storage: MediaStorage) {
  await storage.removeIncomplete(id);
  await database().mediaResource.updateMany({ where: { id, status: "FAILED" }, data: { leaseUntil: null, reservedBytes: null } });
}

export async function reconcileUploads() {
  const db = database();
  const expired = await db.mediaResource.findMany({
    where: { status: { in: ["UPLOADING", "PROCESSING", "FAILED"] }, leaseUntil: { lt: new Date() } },
    orderBy: { leaseUntil: "asc" }, take: 8, select: { id: true, actorId: true },
  });
  if (!expired.length) return;
  const storage = await mediaStorage();
  for (const item of expired) {
    await db.$transaction(async tx => {
      const result = await tx.mediaResource.updateMany({
        where: { id: item.id, status: { in: ["UPLOADING", "PROCESSING"] }, leaseUntil: { lt: new Date() } },
        data: { status: "FAILED", failure: "La carga se interrumpió antes de terminar." },
      });
      if (result.count) await mediaAudit(tx, item.id, item.actorId, "upload-expired", "failure");
    });
    if (await db.mediaResource.findFirst({ where: { id: item.id, status: "FAILED", leaseUntil: { lt: new Date() } }, select: { id: true } })) {
      await cleanFailed(item.id, storage).catch(() => undefined);
    }
  }
}

export async function uploadMedia(request: Request, kind: Kind, title: string) {
  const max = mediaLimits()[kind];
  const announced = request.headers.get("content-length");
  const length = announced === null ? null : Number(announced);
  if (length !== null && (!Number.isSafeInteger(length) || length < 1)) throw new AccessError(400, "Selecciona un archivo que tenga contenido.");
  if (length !== null && length > max) throw new AccessError(413, "El archivo supera el tamaño permitido.");
  if (!request.body) throw new AccessError(400, "Selecciona un archivo.");

  const storage = await mediaStorage();
  const amount = (kind === "IMAGE" ? 10 * MiB : length ?? max) + (kind === "PDF" ? 4 * MiB : 0);
  const { id, actorId } = await reserve(request.headers, title, kind, amount, storage);
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(uploadTimeout)]);
  try {
    const bytes = await storage.stage(id, request.body, length ?? max, signal);
    if (bytes === 0 || length !== null && bytes !== length) throw new AccessError(400, "La carga quedó incompleta. Vuelve a intentarlo.");
    const db = database();
    const processing = await db.mediaResource.updateMany({
      where: { id, status: "UPLOADING" }, data: { status: "PROCESSING" },
    });
    if (!processing.count) throw new AccessError(409, "La carga ya no está activa.");
    const details = await validateMedia(kind, storage, id, bytes, signal);
    signal.throwIfAborted();
    await storage.commit(id);
    await db.$transaction(async tx => {
      await requireAdmin(request.headers, tx, true);
      signal.throwIfAborted();
      const ready = await tx.mediaResource.updateMany({
        where: { id, status: "PROCESSING" },
        data: { ...details, status: "READY", leaseUntil: null, reservedBytes: null },
      });
      if (ready.count !== 1) throw new AccessError(409, "La carga ya no está activa.");
      await mediaAudit(tx, id, actorId, "uploaded");
    });
    return { id };
  } catch (error) {
    const problem = signal.aborted ? new AccessError(408, "La carga se interrumpió o superó el tiempo permitido.")
      : error instanceof AccessError ? error
      : new AccessError(503, "No se pudo completar la carga. Vuelve a intentarlo.");
    const db = database();
    const failed = await db.$transaction(async tx => {
      const result = await tx.mediaResource.updateMany({
        where: { id, status: { in: ["UPLOADING", "PROCESSING"] } },
        data: { status: "FAILED", failure: problem.message, leaseUntil: new Date(0) },
      });
      if (result.count) await mediaAudit(tx, id, actorId, "upload-failed", "failure");
      return result.count === 1;
    }).catch(() => false);
    if (failed) await cleanFailed(id, storage).catch(() => undefined);
    throw problem;
  }
}
