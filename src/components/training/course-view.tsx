import Link from "next/link";
import { MediaPreview } from "@/components/media/player";
import type { MediaItem } from "@/modules/media/contracts";
import { database } from "@/lib/database";
import { notFound } from "next/navigation";
import { externalQuestionnaireUrl } from "@/modules/training/contracts";
import { LessonStatus } from "./lesson-status";

export async function CourseView({ id, slug, lessonId, preview = false }: { id?: string; slug?: string; lessonId?: string; preview?: boolean }) {
  const course = await database().course.findFirst({ where: preview ? { id } : { slug, status: "PUBLISHED" }, include: {
    category: true, lessons: { orderBy: { position: "asc" }, include: { video: { include: { tracks: { orderBy: { language: "asc" } } } }, documents: { include: { media: true } } } },
  } });
  if (!course) notFound();
  const selected = lessonId ? course.lessons.find(item => item.id === lessonId) : course.lessons[0];
  if (lessonId && !selected) notFound();
  const base = preview ? `/admin/formacion/${course.id}` : `/formacion/${course.slug}`;
  const index = course.lessons.findIndex(item => item.id === selected?.id);
  const video = selected?.video;
  const item: MediaItem | null = video ? { ...video, createdAt: video.createdAt.toISOString(), updatedAt: video.updatedAt.toISOString(), archivedAt: video.archivedAt?.toISOString() ?? null,
    tracks: video.tracks.map(({ resourceId, label, language, isDefault }) => ({ resourceId, label, language, isDefault })) } : null;
  return <section className="training-course"><p><Link href={preview ? "/admin/formacion" : "/formacion"}>← Volver a {preview ? "administración" : "formación"}</Link></p>
    {preview && <p>Vista previa administrativa · {course.status === "DRAFT" ? "Borrador" : course.status === "PUBLISHED" ? "Publicado" : "Archivado"}</p>}
    <h1>{course.title}</h1><p>{course.summary}</p><p>{course.description}</p>
    {course.objectives.length > 0 && <><h2>Objetivos</h2><ul>{course.objectives.map((objective, i) => <li key={i}>{objective}</li>)}</ul></>}
    <nav aria-label="Lecciones"><h2>Lecciones</h2><ol>{course.lessons.map(lesson => <li key={lesson.id}><Link href={`${base}?leccion=${lesson.id}`} aria-current={lesson.id === selected?.id ? "page" : undefined}>{lesson.title}</Link></li>)}</ol></nav>
    {selected && <article><h2>{selected.title}</h2>{selected.description && <p>{selected.description}</p>}
      {item && preview && <MediaPreview item={item} />}
      {selected.documents.length > 0 && <><h3>Documentos</h3><ul>{selected.documents.map(({ media }) => <li key={media.id}><a href={`/api/media/${media.id}`}>{media.title}</a></li>)}</ul></>}
      {!preview && <LessonStatus key={selected.id} courseId={course.id} lessonId={selected.id} video={item} />}
      {selected.externalQuestionnaireUrl && externalQuestionnaireUrl.safeParse(selected.externalQuestionnaireUrl).success && <section className="profile" aria-label="Cuestionario final"><h3>Cuestionario final</h3><p>Visualiza primero el contenido formativo y después responde al cuestionario.</p><a className="button" href={selected.externalQuestionnaireUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{selected.externalQuestionnaireLabel || "Responder cuestionario"}</a><p>Se abre en una nueva pestaña, en un servicio externo. Hechos Conecta no registra su entrega ni su calificación.</p></section>}
      <nav aria-label="Navegación entre lecciones" className="actions">
        {index > 0 && <Link href={`${base}?leccion=${course.lessons[index - 1].id}`}>← Lección anterior</Link>}
        {index < course.lessons.length - 1 && <Link href={`${base}?leccion=${course.lessons[index + 1].id}`}>Lección siguiente →</Link>}
      </nav></article>}
  </section>;
}
