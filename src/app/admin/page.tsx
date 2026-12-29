import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { ArrowUpRight, BookOpen, BriefcaseBusiness, Images, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/ui/elements";
import { pageUser } from "@/modules/auth/page-access";
import { adminDashboardSummary, formatStorageBytes } from "@/modules/admin/dashboard";
import styles from "./dashboard.module.css";

const updatedFormat = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" });

function Metrics({ items }: { items: { label: string; value: string | number; definition: string }[] }) {
  return <dl className={styles.metrics}>
    {items.map(item => <div className={styles.metric} key={item.label}>
      <dt>{item.label}</dt><dd>{item.value}<small>{item.definition}</small></dd>
    </div>)}
  </dl>;
}

export default async function AdminPage() {
  const actor = await pageUser("admin");
  const summary = await adminDashboardSummary(actor);
  return <div className={styles.dashboard}>
    <PageHeader title="Administración" description="Indicadores actuales de usuarios, formación, multimedia y empleo." />
    <p className={styles.updated}>Datos consultados desde PostgreSQL · Actualizado {updatedFormat.format(new Date(summary.generatedAt))}</p>

    <section className={styles.section} aria-labelledby="dashboard-users">
      <h2 id="dashboard-users"><UsersRound aria-hidden="true" /> Usuarios</h2>
      <Metrics items={[
        { label: "Usuarios registrados", value: summary.users.total, definition: "Todas las cuentas creadas; no representa sesiones simultáneas." },
        { label: "Cuentas activas", value: summary.users.active, definition: "Cuentas no desactivadas en la plataforma." },
        { label: "Cuentas desactivadas", value: summary.users.disabled, definition: "Cuentas marcadas como desactivadas." },
        { label: "Altas últimos 30 días", value: summary.users.recent30Days, definition: "Cuentas creadas en los 30 días anteriores a la consulta." },
      ]} />
    </section>

    <section className={styles.section} aria-labelledby="dashboard-training">
      <h2 id="dashboard-training"><BookOpen aria-hidden="true" /> Formación</h2>
      <Metrics items={[
        { label: "Cursos totales", value: summary.training.total, definition: "Cursos en cualquier estado." },
        { label: "Publicados", value: summary.training.published, definition: "Estado editorial publicado; no mide participación." },
        { label: "En borrador", value: summary.training.draft, definition: "Cursos que aún no están publicados." },
        { label: "Archivados", value: summary.training.archived, definition: "Cursos conservados fuera del catálogo activo." },
        { label: "Participantes con progreso", value: summary.training.participantsWithProgress, definition: "Cuentas participantes distintas con al menos un registro de progreso." },
        { label: "Lecciones completadas", value: summary.training.completedLessons, definition: "Registros de progreso con finalización persistida; no equivale a aprobar una evaluación." },
      ]} />
      {summary.training.total === 0 && <p className={styles.empty} role="status">Todavía no hay cursos registrados.</p>}
    </section>

    <section className={styles.section} aria-labelledby="dashboard-media">
      <h2 id="dashboard-media"><Images aria-hidden="true" /> Multimedia</h2>
      <Metrics items={[
        { label: "Recursos totales", value: summary.multimedia.total, definition: "Recursos registrados, incluidos los que están en proceso o fallidos." },
        { label: "Disponibles", value: summary.multimedia.available, definition: "Recursos listos para utilizar; no significa que estén asociados a un curso." },
        { label: "Archivados", value: summary.multimedia.archived, definition: "Recursos archivados que se conservan." },
        { label: "Almacenamiento local", value: formatStorageBytes(summary.multimedia.storedBytes), definition: "Tamaño original más vista previa de recursos locales listos o archivados." },
      ]} />
      {summary.multimedia.total === 0 && <p className={styles.empty} role="status">Todavía no hay recursos multimedia registrados.</p>}
    </section>

    <section className={styles.section} aria-labelledby="dashboard-employment">
      <h2 id="dashboard-employment"><BriefcaseBusiness aria-hidden="true" /> Empleo</h2>
      <Metrics items={[
        { label: "Ofertas totales", value: summary.employment.total, definition: "Ofertas en cualquier estado." },
        { label: "Publicadas", value: summary.employment.published, definition: "Estado editorial publicado, aunque el plazo haya vencido." },
        { label: "Publicadas vigentes", value: summary.employment.publishedCurrent, definition: "Publicadas sin plazo vencido, incluidas las que no tienen fecha límite." },
        { label: "Plazo vencido", value: summary.employment.publishedExpired, definition: "Siguen publicadas pero su fecha límite ya pasó en Europe/Madrid." },
        { label: "En borrador", value: summary.employment.draft, definition: "Ofertas aún no publicadas, incluidas las retiradas." },
        { label: "Archivadas", value: summary.employment.archived, definition: "Ofertas archivadas y conservadas." },
      ]} />
      {summary.employment.total === 0 && <p className={styles.empty} role="status">Todavía no hay ofertas registradas.</p>}
      <p className={styles.note}>La apertura de un enlace externo no se registra como candidatura ni indica postulación o aprobación.</p>
    </section>

    <section className={styles.section} aria-labelledby="dashboard-shortcuts">
      <h2 id="dashboard-shortcuts">Accesos rápidos</h2>
      <div className={styles.shortcuts}>
        <Link className="feature-link" href="/admin/usuarios"><span className="feature-icon"><UsersRound aria-hidden="true" /></span><span><strong>Gestión de usuarios</strong><small>Cuentas, acceso e historial de actividad</small></span><ArrowUpRight size={20} aria-hidden="true" /></Link>
        <Link className="feature-link" href="/admin/formacion"><span className="feature-icon"><BookOpen aria-hidden="true" /></span><span><strong>Formación</strong><small>Cursos y lecciones</small></span><ArrowUpRight size={20} aria-hidden="true" /></Link>
        <Link className="feature-link" href="/admin/multimedia"><span className="feature-icon"><Images aria-hidden="true" /></span><span><strong>Biblioteca multimedia</strong><small>Vídeos, documentos e imágenes</small></span><ArrowUpRight size={20} aria-hidden="true" /></Link>
        <Link className="feature-link" href="/admin/empleo"><span className="feature-icon"><BriefcaseBusiness aria-hidden="true" /></span><span><strong>Empleo</strong><small>Ofertas laborales publicadas y borradores</small></span><ArrowUpRight size={20} aria-hidden="true" /></Link>
      </div>
    </section>

    <section className={styles.section} aria-labelledby="dashboard-session">
      <h2 id="dashboard-session">Sesión</h2>
      <p>Sesión de {actor.name}</p>
      <div className={styles.sessionActions}>
        <Link href="/cuenta/privacidad">Privacidad y derechos</Link>
        <Link href="/cambiar-contrasena">Cambiar contraseña</Link>
        <AuthForm mode="logout" />
      </div>
    </section>
  </div>;
}
