import { createHash, randomUUID } from "node:crypto";
import { database } from "@/lib/database";
import { requirePasswordChanged } from "@/modules/auth/access";
import { AccessError } from "@/modules/auth/policy";
import { lockMedia } from "@/modules/media/library";
import { playbackCoverage, type Interval } from "./progress";

type Tx = Parameters<Parameters<ReturnType<typeof database>["$transaction"]>[0]>[0];

/** One source of truth for current lesson content and access eligibility. */
async function lessonState(tx: Tx, courseId: string, lessonId: string, userId: string) {
  const lesson = await tx.lesson.findFirst({
    where: { id: lessonId, courseId, course: { status: "PUBLISHED" } },
    select: { id: true, videoId: true },
  });
  if (!lesson) throw new AccessError(404, "Lección no disponible.");
  const video = lesson.videoId ? await tx.mediaResource.findUnique({ where: { id: lesson.videoId } }) : null;
  if (lesson.videoId && (!video || video.status !== "READY")) throw new AccessError(403, "Contenido no disponible.");
  const documents = await tx.lessonDocument.findMany({ where: { lessonId }, select: { mediaId: true } });
  const documentIds = documents.map(item => item.mediaId).sort();
  if (documentIds.length && await tx.mediaResource.count({ where: { id: { in: documentIds }, status: "READY" } }) !== documentIds.length) throw new AccessError(403, "Contenido no disponible.");
  const configured = Boolean(await tx.assessmentVersion.findFirst({ where: { status: "PUBLISHED", questionnaire: { lessonId } }, select: { id: true } }));
  const contentRef = lesson.videoId ? `video:${lesson.videoId}` : documentIds.length
    ? `document:${createHash("sha256").update(JSON.stringify(documentIds)).digest("hex")}` : null;
  const progress = contentRef ? await tx.lessonProgress.findUnique({ where: { userId_lessonId_contentRef: { userId, lessonId, contentRef } } }) : null;
  const complete = Boolean(progress?.completedAt);
  return { lesson: { ...lesson, video, documents }, contentRef, progress, configured, complete };
}

/** Called inside the caller's transaction after account and media locks. */
export async function requireLessonAssessmentAccess(tx: Tx, courseId: string, lessonId: string, userId: string) {
  const state = await lessonState(tx, courseId, lessonId, userId);
  if (!state.configured || !state.complete || state.lesson.video?.origin === "EXTERNAL") {
    throw new AccessError(403, "Completa el contenido y espera a que la evaluación esté disponible.");
  }
}

export async function getLessonEligibility(headers: Headers, courseId: string, lessonId: string) {
  return database().$transaction(async tx => {
    const user = await requirePasswordChanged(headers, tx);
    const state = await lessonState(tx, courseId, lessonId, user.id);
    const duration = state.lesson.video?.origin === "EXTERNAL" ? state.progress?.durationMs : state.lesson.video?.durationMs;
    const coverage = duration && state.progress ? playbackCoverage(state.progress.intervals as Interval[], duration / 1000).percent : 0;
    return {
      contentType: state.lesson.video ? state.lesson.video.origin === "LOCAL" ? "LOCAL_VIDEO" : "EXTERNAL_VIDEO" : "DOCUMENT",
      contentRef: state.contentRef, positionMs: state.progress?.positionMs ?? 0,
      durationMs: duration ?? null,
      completed: state.lesson.video?.origin === "EXTERNAL" ? false : state.complete,
      percent: coverage,
      assessment: !state.configured ? "NOT_CONFIGURED" : state.complete && state.lesson.video?.origin !== "EXTERNAL" ? "AVAILABLE" : "LOCKED",
    } as const;
  });
}

/** Merges client playback reports under the same lock as course and media edits. */
export async function updateVideoProgress(headers: Headers, courseId: string, lessonId: string, input: { videoId: string; position: number; intervals: Interval[]; reportedDuration?: number }) {
  return database().$transaction(async tx => {
    const user = await requirePasswordChanged(headers, tx, true);
    await lockMedia(tx);
    const state = await lessonState(tx, courseId, lessonId, user.id);
    const video = state.lesson.video;
    if (!video || video.id !== input.videoId || video.kind !== "VIDEO" || !state.contentRef) throw new AccessError(409, "El vídeo ya no está disponible para esta lección.");
    const external = video.origin === "EXTERNAL";
    if (external && (!input.reportedDuration || input.reportedDuration > 28800) || !external && (!video.durationMs || input.reportedDuration !== undefined)) throw new AccessError(400, "Duración no disponible.");
    if (external && state.progress?.durationMs && Math.abs(state.progress.durationMs / 1000 - input.reportedDuration!) > 1) throw new AccessError(409, "La duración comunicada por el proveedor ha cambiado.");
    const duration = external ? (state.progress?.durationMs ? state.progress.durationMs / 1000 : input.reportedDuration!) : video.durationMs! / 1000;
    if (!Number.isFinite(input.position) || input.position < 0 || input.position > duration || input.intervals.length > 128) throw new AccessError(400, "Progreso inválido.");
    let current;
    let next;
    try {
      current = playbackCoverage((state.progress?.intervals ?? []) as Interval[], duration);
      next = playbackCoverage([...current.intervals, ...input.intervals], duration);
    } catch { throw new AccessError(400, "Intervalos de reproducción inválidos."); }
    const elapsed = state.progress ? Math.max(0, (Date.now() - state.progress.updatedAt.getTime()) / 1000) : 0;
    if (next.covered - current.covered > elapsed * 2 + 0.5) throw new AccessError(409, "Espera un momento antes de guardar el progreso.");
    const completedAt = external ? null : state.progress?.completedAt ?? (next.complete ? new Date() : null);
    const durationMs = external ? Math.round(duration * 1000) : video.durationMs!;
    await tx.lessonProgress.upsert({ where: { userId_lessonId_contentRef: { userId: user.id, lessonId, contentRef: state.contentRef } },
      create: { id: randomUUID(), userId: user.id, lessonId, contentRef: state.contentRef, durationMs, positionMs: Math.round(input.position * 1000), intervals: next.intervals, completedAt },
      update: { positionMs: Math.round(input.position * 1000), durationMs, intervals: next.intervals, completedAt } });
    return { percent: next.percent, completed: Boolean(completedAt), assessment: !state.configured ? "NOT_CONFIGURED" : completedAt ? "AVAILABLE" : "LOCKED" } as const;
  });
}

export async function confirmDocumentRead(headers: Headers, courseId: string, lessonId: string) {
  return database().$transaction(async tx => {
    const user = await requirePasswordChanged(headers, tx, true);
    await lockMedia(tx);
    const state = await lessonState(tx, courseId, lessonId, user.id);
    if (state.lesson.videoId || !state.contentRef || !state.lesson.documents.length) throw new AccessError(409, "Esta lección no admite confirmación documental.");
    await tx.lessonProgress.upsert({ where: { userId_lessonId_contentRef: { userId: user.id, lessonId, contentRef: state.contentRef } },
      create: { id: randomUUID(), userId: user.id, lessonId, contentRef: state.contentRef, intervals: [], completedAt: new Date() },
      update: { completedAt: state.progress?.completedAt ?? new Date() } });
    return { completed: true, assessment: state.configured ? "AVAILABLE" : "NOT_CONFIGURED" } as const;
  });
}
