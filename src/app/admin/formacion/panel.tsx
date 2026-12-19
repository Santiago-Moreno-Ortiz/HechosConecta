"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { slugify } from "@/modules/training/contracts";

type Category = { id: string; name: string; description: string | null; active: boolean };
type Media = { id: string; title: string; kind: string };
type Lesson = { id: string; title: string; description: string | null; videoId: string | null; documents: { mediaId: string }[] };
type Course = { id: string; title: string; slug: string; summary: string; description: string; objectives: string[]; status: string; categoryId: string | null; coverId: string | null; lessons: Lesson[] };
type Directory = { categories: Category[]; media: Media[]; courses: Course[] };
const blankCourse = { title: "", slug: "", summary: "", description: "", objectives: "", categoryId: "", coverId: "" };
const blankLesson = { title: "", description: "", videoId: "", documentIds: [] as string[] };
export function TrainingPanel() {
  const [data, setData] = useState<Directory | null>(null), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [courseId, setCourseId] = useState(""), [course, setCourse] = useState(blankCourse);
  const [categoryId, setCategoryId] = useState(""), [category, setCategory] = useState({ name: "", description: "", active: true });
  const [lessonId, setLessonId] = useState(""), [lesson, setLesson] = useState(blankLesson);
  async function refresh() { const response = await fetch("/api/admin/formacion", { cache: "no-store" }); if (!response.ok) throw new Error("No se pudieron cargar los datos."); setData(await response.json() as Directory); }
  useEffect(() => { void fetch("/api/admin/formacion", { cache: "no-store" }).then(response => { if (!response.ok) throw new Error(); return response.json(); }).then((value: Directory) => setData(value)).catch(() => setError("No se pudieron cargar los datos.")); }, []);
  async function send(path: string, body: unknown) {
    setError(""); setNotice("");
    try { const response = await fetch("/api/admin/formacion/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "No se pudo guardar.");
      await refresh(); setNotice("Cambios guardados."); return true;
    } catch (problem) { setError(problem instanceof Error ? problem.message : "No se pudo guardar."); return false; }
  }
  function selectCourse(item: Course | null) { setCourseId(item?.id ?? ""); setCourse(item ? { ...item, objectives: item.objectives.join("\n"), categoryId: item.categoryId ?? "", coverId: item.coverId ?? "" } : blankCourse); setLessonId(""); setLesson(blankLesson); }
  const selected = data?.courses.find(item => item.id === courseId);
  async function saveCourse(event: FormEvent) { event.preventDefault(); const ok = await send("cursos" + (courseId ? "/" + courseId : ""), { ...course, objectives: course.objectives.split("\n").map(x => x.trim()).filter(Boolean), categoryId: course.categoryId || null, coverId: course.coverId || null }); if (ok && !courseId) setCourse(blankCourse); }
  async function saveCategory(event: FormEvent) { event.preventDefault(); if (await send("categorias" + (categoryId ? "/" + categoryId : ""), { ...category, description: category.description || null })) { setCategoryId(""); setCategory({ name: "", description: "", active: true }); } }
  async function saveLesson(event: FormEvent) { event.preventDefault(); if (await send(`cursos/${courseId}/lecciones${lessonId ? "/" + lessonId : ""}`, { ...lesson, description: lesson.description || null, videoId: lesson.videoId || null })) { setLessonId(""); setLesson(blankLesson); } }
  if (!data) return <p role="status">{error || "Cargando formación…"}</p>;
  return <div className="training-admin">
    {error && <p className="field-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <section className="profile"><h2>Categorías</h2><ul>{data.categories.map(item => <li key={item.id}>{item.name} {item.active ? "" : "(inactiva)"} <button type="button" onClick={() => { setCategoryId(item.id); setCategory({ name: item.name, description: item.description ?? "", active: item.active }); }}>Editar</button></li>)}</ul>
      <form onSubmit={saveCategory} className="training-form"><label>Nombre de categoría<input required maxLength={100} value={category.name} onChange={e => setCategory({ ...category, name: e.target.value })} /></label><label>Descripción<textarea value={category.description} maxLength={1000} onChange={e => setCategory({ ...category, description: e.target.value })} /></label><label><input type="checkbox" checked={category.active} onChange={e => setCategory({ ...category, active: e.target.checked })} /> Activa</label><button className="button" type="submit">{categoryId ? "Guardar categoría" : "Añadir categoría"}</button></form>
    </section>
    <section className="profile"><h2>Cursos</h2><button type="button" onClick={() => selectCourse(null)}>Nuevo curso</button><ul>{data.courses.map(item => <li key={item.id}><button type="button" onClick={() => selectCourse(item)}>{item.title}</button> · {item.status === "DRAFT" ? "Borrador" : item.status === "PUBLISHED" ? "Publicado" : "Archivado"} · <Link href={`/admin/formacion/${item.id}`}>Vista previa</Link></li>)}</ul></section>
    <section className="profile"><h2>{courseId ? "Editar curso" : "Nuevo curso"}</h2><form onSubmit={saveCourse} className="training-form">
      <label>Título<input required maxLength={160} value={course.title} onChange={e => setCourse({ ...course, title: e.target.value, slug: courseId ? course.slug : slugify(e.target.value) })} /></label>
      <label>Dirección<input required value={course.slug} onChange={e => setCourse({ ...course, slug: e.target.value })} /></label><label>Resumen<textarea required maxLength={500} value={course.summary} onChange={e => setCourse({ ...course, summary: e.target.value })} /></label><label>Descripción<textarea required maxLength={10000} value={course.description} onChange={e => setCourse({ ...course, description: e.target.value })} /></label><label>Objetivos, uno por línea<textarea value={course.objectives} onChange={e => setCourse({ ...course, objectives: e.target.value })} /></label>
      <label>Categoría<select value={course.categoryId} onChange={e => setCourse({ ...course, categoryId: e.target.value })}><option value="">Sin categoría</option>{data.categories.filter(x => x.active).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Portada<select value={course.coverId} onChange={e => setCourse({ ...course, coverId: e.target.value })}><option value="">Sin portada</option>{data.media.filter(x => x.kind === "IMAGE").map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label><button className="button" disabled={!!selected && selected.status !== "DRAFT"}>Guardar curso</button></form>
      {selected && <div className="actions">{selected.status === "DRAFT" && <button onClick={() => void send(`cursos/${courseId}/publish`, {})}>Publicar</button>}{selected.status === "PUBLISHED" && <button onClick={() => void send(`cursos/${courseId}/draft`, {})}>Volver a borrador</button>}{selected.status !== "ARCHIVED" && <button onClick={() => void send(`cursos/${courseId}/archive`, {})}>Archivar</button>}</div>}
    </section>
    {selected && <section className="profile"><h2>Lecciones de {selected.title}</h2><ol>{selected.lessons.map((item, i) => <li key={item.id}>{item.title} <button onClick={() => { setLessonId(item.id); setLesson({ title: item.title, description: item.description ?? "", videoId: item.videoId ?? "", documentIds: item.documents.map(x => x.mediaId) }); }}>Editar</button> <button disabled={selected.status !== "DRAFT" || i === 0} onClick={() => void send(`cursos/${courseId}/lecciones/${item.id}/up`, {})}>Subir</button> <button disabled={selected.status !== "DRAFT" || i === selected.lessons.length - 1} onClick={() => void send(`cursos/${courseId}/lecciones/${item.id}/down`, {})}>Bajar</button></li>)}</ol>
      <form onSubmit={saveLesson} className="training-form"><label>Título de la lección<input required maxLength={160} value={lesson.title} onChange={e => setLesson({ ...lesson, title: e.target.value })} /></label><label>Descripción de la lección<textarea value={lesson.description} onChange={e => setLesson({ ...lesson, description: e.target.value })} /></label><label>Vídeo<select value={lesson.videoId} onChange={e => setLesson({ ...lesson, videoId: e.target.value })}><option value="">Sin vídeo</option>{data.media.filter(x => x.kind === "VIDEO").map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label><fieldset><legend>Documentos</legend>{data.media.filter(x => x.kind === "PDF").map(x => <label key={x.id}><input type="checkbox" checked={lesson.documentIds.includes(x.id)} onChange={e => setLesson({ ...lesson, documentIds: e.target.checked ? [...lesson.documentIds, x.id] : lesson.documentIds.filter(id => id !== x.id) })} /> {x.title}</label>)}</fieldset><button className="button" disabled={selected.status !== "DRAFT"}>{lessonId ? "Guardar lección" : "Añadir lección"}</button>{lessonId && <button type="button" onClick={() => { setLessonId(""); setLesson(blankLesson); }}>Nueva lección</button>}</form>
    </section>}
  </div>;
}
