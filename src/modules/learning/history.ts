import { createHash } from "node:crypto";
import { database } from "@/lib/database";
import { requirePasswordChanged } from "@/modules/auth/access";
import { playbackCoverage, type Interval } from "./progress";

export async function learningHistory(headers: Headers, page = 1) {
  const db = database();
  const user = await requirePasswordChanged(headers, db);
  const total = await db.lessonProgress.count({ where: { userId: user.id } });
  const startedCourses = await db.course.count({ where: { lessons: { some: { progress: { some: { userId: user.id } } } } } });
  const pages = Math.max(1, Math.ceil(total / 20));
  const currentPage = Math.min(Math.max(1, page), pages);
  const rows = await db.lessonProgress.findMany({ where: { userId: user.id }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], skip: (currentPage - 1) * 20, take: 20,
    include: { lesson: { include: { course: true, documents: { select: { mediaId: true } } } } } });
  const videoIds = rows.filter(r => r.contentRef.startsWith("video:")).map(r => r.contentRef.slice(6));
  const videos = await db.mediaResource.findMany({ where: { id: { in: videoIds } }, select: { id: true, title: true, origin: true, status: true } });
  return { page: currentPage, pages, total, startedCourses, entries: rows.map(row => {
    const video = videos.find(v => `video:${v.id}` === row.contentRef);
    const currentRef = row.lesson.videoId ? `video:${row.lesson.videoId}` : `document:${createHash("sha256").update(JSON.stringify(row.lesson.documents.map(d => d.mediaId).sort())).digest("hex")}`;
    const current = currentRef === row.contentRef;
    const external = video?.origin === "EXTERNAL";
    const percent = row.durationMs ? playbackCoverage(row.intervals as Interval[], row.durationMs / 1000).percent : null;
    return { id: row.id, courseTitle: row.lesson.course.title, lessonTitle: row.lesson.title, videoTitle: video?.title ?? null,
      kind: video ? "VIDEO" : "DOCUMENT", external, current, archived: row.lesson.course.status !== "PUBLISHED",
      positionMs: row.positionMs, durationMs: row.durationMs, percent,
      completed: !external && Boolean(row.completedAt), lastAccess: row.updatedAt.toISOString(),
      continueUrl: current && row.lesson.course.status === "PUBLISHED" && (!video || video.status === "READY") ? `/formacion/${row.lesson.course.slug}?leccion=${row.lessonId}` : null };
  }) };
}
