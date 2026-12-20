import Link from "next/link";
import { headers } from "next/headers";
import { pageUser } from "@/modules/auth/page-access";
import { learningHistory } from "@/modules/learning/history";

function position(ms: number) { const seconds = Math.floor(ms / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`; }
export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await pageUser("member");
  const value = (await searchParams).pagina;
  const page = value && /^\d{1,5}$/.test(value) ? Math.max(1, Math.min(10000, Number(value))) : 1;
  const history = await learningHistory(await headers(), page);
  return <section className="training-course"><h1>Mi historial</h1>
    <p>Cursos iniciados: {history.startedCourses}. Consulta los contenidos que has visitado y continúa donde lo dejaste.</p>
    <p>El progreso de reproducción no acredita atención ni aprobación. Los cuestionarios externos no comunican aquí su entrega o calificación; tampoco se registra su apertura.</p>
    {!history.entries.length && <p>Aún no tienes actividad guardada. <Link href="/formacion">Explorar formación</Link></p>}
    {history.entries.map(entry => <article className="profile" key={entry.id}><h2>{entry.courseTitle}</h2><h3>{entry.lessonTitle}</h3>
      {entry.videoTitle && <p>Vídeo: {entry.videoTitle}</p>}
      {!entry.current && <p>Registro de un contenido anterior sustituido.</p>}
      {entry.archived && <p>Curso no disponible actualmente. Se conserva tu progreso.</p>}
      {entry.kind === "VIDEO" ? <><p>{entry.external ? "Cobertura comunicada por el proveedor (no verificada)" : "Vídeo visualizado"}: {Math.floor(entry.percent ?? 0)} %.</p><p>Última posición: {position(entry.positionMs)}{entry.durationMs ? ` de ${position(entry.durationMs)}` : ""}.</p></> : <p>{entry.completed ? "Lectura confirmada por ti; no demuestra lectura completa." : "Lectura pendiente de confirmación."}</p>}
      {entry.kind === "VIDEO" && <p>{entry.completed ? "Contenido finalizado." : "Contenido en progreso."}</p>}
      {entry.external && <p>El seguimiento depende del proveedor. YouTube conserva la posición sin inferir cobertura; los rangos y la duración de Vimeo no se verifican de forma independiente.</p>}
      <p>Último acceso: <time dateTime={entry.lastAccess}>{new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.lastAccess))}</time> (hora de Madrid).</p>
      {entry.continueUrl && <Link className="button" href={entry.continueUrl}>Continuar lección</Link>}
    </article>)}
    {history.pages > 1 && <nav className="actions" aria-label="Páginas del historial">{history.page > 1 && <Link href={`/historial?pagina=${history.page - 1}`}>Anterior</Link>}<span>Página {history.page} de {history.pages}</span>{history.page < history.pages && <Link href={`/historial?pagina=${history.page + 1}`}>Siguiente</Link>}</nav>}
  </section>;
}
