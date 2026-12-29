import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { AccessError } from "@/modules/auth/policy";
import { lockMedia } from "@/modules/media/library";
import { categoryInput, courseInput, lessonInput, slugify } from "./contracts";
import { classifyContinuity, hasBlockedExternal } from "./continuity";

const db = database;
const include = { category: true, cover: true, lessons: { orderBy: { position: "asc" as const }, include: { video: { include: { tracks: true } }, documents: { include: { media: true } } } } };
async function audit(tx: Parameters<Parameters<ReturnType<typeof database>["$transaction"]>[0]>[0], actorId: string, action: string, resourceId: string) {
  await tx.auditLog.create({ data: { event: `training.${action}`, actorId, result: "ok", metadata: { resourceId } } });
}
export async function directory() {
  const [courses, categories, media] = await Promise.all([
    db().course.findMany({ include, orderBy: { updatedAt: "desc" } }),
    db().courseCategory.findMany({ orderBy: { name: "asc" } }),
    db().mediaResource.findMany({ where: { status: "READY" }, select: { id: true, title: true, kind: true }, orderBy: { title: "asc" } }),
  ]);
  return { courses, categories, media };
}
/** Inventario administrativo sin nombres, participantes ni datos de progreso. */
export async function continuityReport() {
  const courses = await db().course.findMany({ select: { id: true, status: true, lessons: { select: {
    id: true, video: { select: { origin: true, provider: true } }, documents: { select: { mediaId: true } },
  } } }, orderBy: { id: "asc" } });
  return courses.flatMap(course => course.lessons.flatMap(lesson => {
    const classification = classifyContinuity(lesson);
    return classification === "NO_EXTERNAL_DEPENDENCY" ? [] : [{ courseId: course.id, courseStatus: course.status, lessonId: lesson.id,
      provider: lesson.video?.provider ?? null, classification, documentCount: lesson.documents.length }];
  }));
}
export async function saveCategory(headers: Headers, input: z.infer<typeof categoryInput>, id?: string) {
  const slug = slugify(input.name);
  if (!slug) throw new AccessError(422, "Introduce un nombre válido.");
  return db().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    await lockMedia(tx);
    const normalizedName = input.name.toLocaleLowerCase("es").normalize("NFKC");
    if (await tx.courseCategory.findFirst({ where: { OR: [{ slug }, { normalizedName }], ...(id ? { id: { not: id } } : {}) } })) throw new AccessError(409, "Ya existe una categoría con ese nombre.");
    if (id && !await tx.courseCategory.findUnique({ where: { id } })) throw new AccessError(404, "Categoría no disponible.");
    const row = id ? await tx.courseCategory.update({ where: { id }, data: { ...input, slug, normalizedName } }) : await tx.courseCategory.create({ data: { id: randomUUID(), ...input, slug, normalizedName } });
    await audit(tx, actor.id, id ? "category-updated" : "category-created", row.id);
    return row;
  });
}
export async function saveCourse(headers: Headers, input: z.infer<typeof courseInput>, id?: string) {
  return db().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true); await lockMedia(tx);
    if (await tx.course.findFirst({ where: { slug: input.slug, ...(id ? { id: { not: id } } : {}) } })) throw new AccessError(409, "Ya existe un curso con esa dirección.");
    if (input.categoryId && !await tx.courseCategory.findFirst({ where: { id: input.categoryId, active: true } })) throw new AccessError(422, "Selecciona una categoría activa.");
    if (input.coverId && !await tx.mediaResource.findFirst({ where: { id: input.coverId, kind: "IMAGE", origin: "LOCAL", status: "READY" } })) throw new AccessError(422, "Selecciona una portada disponible.");
    const current = id && await tx.course.findUnique({ where: { id } });
    if (id && !current) throw new AccessError(404, "Curso no disponible.");
    if (current && current.status !== "DRAFT") throw new AccessError(409, "Solo se pueden editar cursos en borrador.");
    const row = id ? await tx.course.update({ where: { id }, data: { ...input, actorId: actor.id, version: { increment: 1 } } }) : await tx.course.create({ data: { id: randomUUID(), ...input, actorId: actor.id } });
    await audit(tx, actor.id, id ? "course-updated" : "course-created", row.id); return row;
  });
}
export async function saveLesson(headers: Headers, courseId: string, input: z.infer<typeof lessonInput>, id?: string) {
  input = lessonInput.parse(input);
  return db().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true); await lockMedia(tx);
    const course = await tx.course.findUnique({ where: { id: courseId } });
    if (!course) throw new AccessError(404, "Curso no disponible.");
    if (course.status !== "DRAFT") throw new AccessError(409, "Solo se pueden editar cursos en borrador.");
    if (input.videoId && !await tx.mediaResource.findFirst({ where: { id: input.videoId, kind: "VIDEO", status: "READY" } })) throw new AccessError(422, "Selecciona un vídeo disponible.");
    if (await tx.mediaResource.count({ where: { id: { in: input.documentIds }, kind: "PDF", status: "READY" } }) !== input.documentIds.length) throw new AccessError(422, "Selecciona documentos disponibles.");
    if (id && !await tx.lesson.findFirst({ where: { id, courseId } })) throw new AccessError(404, "Lección no disponible.");
    const { documentIds, ...data } = input;
    if (data.externalQuestionnaireUrl === null) data.externalQuestionnaireLabel = null;
    const position = (await tx.lesson.aggregate({ where: { courseId }, _max: { position: true } }))._max.position ?? 0;
    const row = id ? await tx.lesson.update({ where: { id }, data }) : await tx.lesson.create({ data: { ...data, id: randomUUID(), courseId, position: position + 1 } });
    await tx.lessonDocument.deleteMany({ where: { lessonId: row.id, mediaId: { notIn: documentIds } } });
    if (documentIds.length) await tx.lessonDocument.createMany({ data: documentIds.map(mediaId => ({ lessonId: row.id, mediaId })), skipDuplicates: true });
    await tx.course.update({ where: { id: courseId }, data: { version: { increment: 1 }, actorId: actor.id } });
    await audit(tx, actor.id, id ? "lesson-updated" : "lesson-created", row.id); return row;
  });
}
export async function changeCourse(headers: Headers, id: string, action: "publish" | "draft" | "archive") {
  return db().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true); await lockMedia(tx);
    const course = await tx.course.findUnique({ where: { id } });
    if (!course) throw new AccessError(404, "Curso no disponible.");
    if (action === "publish") {
      const lessons = await tx.lesson.findMany({ where: { courseId: id }, select: { id: true, videoId: true, video: { select: { origin: true, provider: true } }, documents: { select: { mediaId: true } } } });
      if (course.status !== "DRAFT" || !lessons.length) throw new AccessError(422, "El curso debe estar en borrador y tener al menos una lección.");
      const documents = await tx.lessonDocument.findMany({ where: { lessonId: { in: lessons.map(lesson => lesson.id) } }, select: { lessonId: true } });
      if (lessons.some(lesson => !lesson.videoId && !documents.some(document => document.lessonId === lesson.id))) throw new AccessError(422, "Cada lección necesita un vídeo o documento disponible.");
      if (lessons.some(hasBlockedExternal)) throw new AccessError(422, "No se puede publicar: una lección depende de un vídeo externo bloqueado. Sustitúyelo por contenido local viable; los documentos asociados no acreditan equivalencia por sí solos.");
      if (course.categoryId && !await tx.courseCategory.findFirst({ where: { id: course.categoryId, active: true }, select: { id: true } })) throw new AccessError(422, "La categoría debe estar activa.");
    } else if (action === "draft" ? course.status !== "PUBLISHED" : course.status === "ARCHIVED") throw new AccessError(409, "Cambio de estado no disponible.");
    const now = new Date();
    const row = await tx.course.update({ where: { id }, data: { status: action === "publish" ? "PUBLISHED" : action === "draft" ? "DRAFT" : "ARCHIVED", publishedAt: action === "publish" ? now : null, archivedAt: action === "archive" ? now : null, actorId: actor.id, version: { increment: 1 } } });
    await audit(tx, actor.id, `course-${action}`, id); return row;
  });
}
export async function moveLesson(headers: Headers, courseId: string, id: string, direction: "up" | "down") {
  return db().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true); await lockMedia(tx);
    const course = await tx.course.findUnique({ where: { id: courseId }, include: { lessons: { orderBy: { position: "asc" } } } });
    if (!course) throw new AccessError(404, "Curso no disponible.");
    if (course.status !== "DRAFT") throw new AccessError(409, "Solo se pueden editar cursos en borrador.");
    const index = course.lessons.findIndex(item => item.id === id);
    const lesson = course.lessons[index], other = course.lessons[index + (direction === "up" ? -1 : 1)];
    if (!lesson || !other) throw new AccessError(409, "No se puede mover la lección.");
    await tx.lesson.update({ where: { id }, data: { position: -lesson.position } });
    await tx.lesson.update({ where: { id: other.id }, data: { position: lesson.position } });
    await tx.lesson.update({ where: { id }, data: { position: other.position } });
    await tx.course.update({ where: { id: courseId }, data: { version: { increment: 1 }, actorId: actor.id } });
    await audit(tx, actor.id, "lesson-moved", id);
    return { id };
  });
}
