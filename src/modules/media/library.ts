import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { Prisma } from "../../generated/prisma/client";
import { database } from "../../lib/database";
import { requireAdmin } from "../auth/access";
import { AccessError } from "../auth/policy";
import { editMedia, externalInput, externalVideo, mediaQuery, type MediaDirectory, type MediaItem } from "./contracts";

type Store = Prisma.TransactionClient;

export async function lockMedia(db: Store) {
  await db.$executeRaw`SELECT pg_advisory_xact_lock(2026121806)`;
}

export function mediaAudit(db: Store, resourceId: string, actorId: string | null, action: string, result = "ok") {
  return db.auditLog.create({
    data: { event: "media." + action, actorId, result, metadata: { resourceId } },
  });
}

const include = { tracks: { orderBy: { language: "asc" } } } satisfies Prisma.MediaResourceInclude;
type StoredMedia = Prisma.MediaResourceGetPayload<{ include: typeof include }>;

function visibleMedia(row: StoredMedia): MediaItem {
  return {
    id: row.id, title: row.title, description: row.description, kind: row.kind, origin: row.origin,
    status: row.status, provider: row.provider, externalId: row.externalId, mime: row.mime,
    bytes: row.bytes, previewBytes: row.previewBytes, durationMs: row.durationMs, width: row.width,
    height: row.height, pages: row.pages, coverId: row.coverId, failure: row.failure,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
    archivedAt: row.archivedAt?.toISOString() ?? null,
    tracks: row.tracks.map(({ resourceId, label, language, isDefault }) => ({ resourceId, label, language, isDefault })),
  };
}

export async function mediaDirectory(query: z.infer<typeof mediaQuery>): Promise<MediaDirectory> {
  const where: Prisma.MediaResourceWhereInput = {
    title: query.q ? { contains: query.q.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_"), mode: "insensitive" } : undefined,
    kind: query.kind || undefined, origin: query.origin || undefined,
    status: query.status === "active" ? { not: "ARCHIVED" } : query.status || undefined,
  };
  const order: Prisma.MediaResourceOrderByWithRelationInput =
    query.sort === "title" ? { title: "asc" } : query.sort === "size" ? { bytes: { sort: "desc", nulls: "last" } } : { createdAt: "desc" };
  return database().$transaction(async db => {
    const total = await db.mediaResource.count({ where });
    const page = Math.min(query.page, Math.max(1, Math.ceil(total / query.size)));
    const resources = await db.mediaResource.findMany({
      where, orderBy: [order, { id: "asc" }], skip: (page - 1) * query.size, take: query.size,
    });
    // Resolver la relación por separado evita consultas simultáneas del cliente Prisma
    // sobre la misma conexión de la transacción interactiva.
    const tracks = await db.mediaTrack.findMany({ where: { videoId: { in: resources.map(row => row.id) } }, orderBy: { language: "asc" } });
    const rows = resources.map(row => ({ ...row, tracks: tracks.filter(track => track.videoId === row.id) }));
    const counts = await db.mediaResource.groupBy({
      by: ["kind", "origin"], where: { status: "READY" }, _count: { _all: true },
    });
    // El total puede exceder el rango de un entero PostgreSQL.
    const [sizes] = await db.$queryRaw<{ bytes: bigint }[]>`
      SELECT COALESCE(SUM(COALESCE("bytes", 0)::BIGINT + COALESCE("previewBytes", 0)), 0)::BIGINT AS bytes
      FROM "MediaResource" WHERE "origin" = 'LOCAL' AND "status" IN ('READY', 'ARCHIVED')
    `;
    const count = (kind: MediaItem["kind"], origin: MediaItem["origin"]) =>
      counts.find(item => item.kind === kind && item.origin === origin)?._count._all ?? 0;
    return { entries: rows.map(visibleMedia), page, size: query.size, total, summary: {
      localVideos: count("VIDEO", "LOCAL"), externalVideos: count("VIDEO", "EXTERNAL"),
      images: count("IMAGE", "LOCAL"), documents: count("PDF", "LOCAL"), storedBytes: Number(sizes.bytes),
    } };
  }, { isolationLevel: "RepeatableRead" });
}

async function checkCover(db: Store, id: string | null | undefined) {
  if (id && !await db.mediaResource.findFirst({ where: { id, kind: "IMAGE", origin: "LOCAL", status: "READY" }, select: { id: true } })) {
    throw new AccessError(422, "La portada debe ser una imagen disponible en la biblioteca.");
  }
}

export async function addExternal(headers: Headers, input: z.infer<typeof externalInput>) {
  const reference = externalVideo(input.url);
  if (!reference) throw new AccessError(422, "Pega un enlace HTTPS de un vídeo de YouTube o Vimeo.");
  return database().$transaction(async db => {
    const actor = await requireAdmin(headers, db, true);
    await lockMedia(db);
    await checkCover(db, input.coverId);
    const row = await db.mediaResource.create({
      data: { id: randomUUID(), title: input.title, description: input.description || null, coverId: input.coverId,
        origin: "EXTERNAL", kind: "VIDEO", status: "READY", actorId: actor.id, ...reference },
      include,
    });
    await mediaAudit(db, row.id, actor.id, "external-added");
    if (row.coverId) await mediaAudit(db, row.id, actor.id, "cover-changed");
    return visibleMedia(row);
  });
}

export async function updateMedia(headers: Headers, id: string, input: z.infer<typeof editMedia>) {
  return database().$transaction(async db => {
    const actor = await requireAdmin(headers, db, true);
    await lockMedia(db);
    const current = await db.mediaResource.findFirst({ where: { id, status: "READY" }, include });
    if (!current) throw new AccessError(404, "Recurso no disponible para editar.");
    if (input.coverId && current.kind !== "VIDEO") throw new AccessError(422, "La portada solo se puede asignar a vídeos.");
    if (input.tracks.length && (current.kind !== "VIDEO" || current.origin !== "LOCAL")) {
      throw new AccessError(422, "Los subtítulos se pueden asociar a vídeos locales.");
    }
    await checkCover(db, input.coverId);
    const resources = [...new Set(input.tracks.map(track => track.resourceId))];
    if (resources.length !== await db.mediaResource.count({
      where: { id: { in: resources }, kind: "SUBTITLE", origin: "LOCAL", status: "READY" },
    })) throw new AccessError(422, "Selecciona archivos de subtítulos disponibles en la biblioteca.");

    const tracksDiffer = JSON.stringify(visibleMedia(current).tracks) !==
      JSON.stringify([...input.tracks].sort((a, b) => a.language.localeCompare(b.language)));
    if (tracksDiffer) {
      await db.mediaTrack.deleteMany({ where: { videoId: id } });
      if (input.tracks.length) await db.mediaTrack.createMany({ data: input.tracks.map(track => ({ ...track, videoId: id })) });
    }
    const row = await db.mediaResource.update({
      where: { id }, include, data: {
        title: input.title, description: input.description || null, coverId: input.coverId, actorId: actor.id,
      },
    });
    await mediaAudit(db, id, actor.id, "metadata-edited");
    if (current.coverId !== input.coverId) await mediaAudit(db, id, actor.id, "cover-changed");
    if (tracksDiffer) await mediaAudit(db, id, actor.id, "subtitles-changed");
    return visibleMedia(row);
  });
}

export async function archiveMedia(headers: Headers, id: string) {
  return database().$transaction(async db => {
    const actor = await requireAdmin(headers, db, true);
    await lockMedia(db);
    const current = await db.mediaResource.findFirst({ where: { id, status: "READY" }, select: { id: true } });
    if (!current) throw new AccessError(404, "Recurso no disponible para archivar.");
    const used = await db.mediaResource.findFirst({
      where: { status: "READY", OR: [{ coverId: id }, { tracks: { some: { resourceId: id } } }] },
      select: { id: true },
    });
    if (used) throw new AccessError(409, "El recurso está asociado a un vídeo disponible. Retira esa asociación antes de archivar.");
    const trainingUse = await db.mediaResource.findFirst({
      where: { id, OR: [
        { courseCovers: { some: {} } },
        { lessonVideos: { some: {} } },
        { lessonDocuments: { some: {} } },
      ] }, select: { id: true },
    });
    if (trainingUse) throw new AccessError(409, "El recurso está asociado a un curso. Retira esa asociación antes de archivar.");
    await db.mediaResource.update({ where: { id }, data: { status: "ARCHIVED", archivedAt: new Date(), actorId: actor.id } });
    await mediaAudit(db, id, actor.id, "archived");
    return { id };
  });
}
