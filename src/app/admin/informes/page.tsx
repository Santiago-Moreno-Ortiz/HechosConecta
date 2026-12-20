import Link from "next/link";
import { headers } from "next/headers";
import { Download, FileSpreadsheet } from "lucide-react";
import { PageHeader } from "@/components/ui/elements";
import { pageUser } from "@/modules/auth/page-access";
import { adminReport, type ReportResult } from "@/modules/reports/admin";
import styles from "./reports.module.css";

const reports = [
  { type: "users", title: "Usuarios", description: "Cuentas, estado y fecha de registro." },
  { type: "training", title: "Formación", description: "Cursos, lecciones y progreso verificable." },
  { type: "media", title: "Multimedia", description: "Recursos, tamaño original y fecha de carga." },
  { type: "employment", title: "Empleo", description: "Ofertas, publicación y vigencia." },
] as const;
const label: Record<string, string> = { DRAFT: "Borrador", PUBLISHED: "Publicada", ARCHIVED: "Archivada", UPLOADING: "En carga", PROCESSING: "En proceso", READY: "Disponible", FAILED: "Fallido", VIDEO: "Vídeo", IMAGE: "Imagen", PDF: "PDF", SUBTITLE: "Subtítulos", ONSITE: "Presencial", HYBRID: "Híbrida", REMOTE: "Remota", FULL_TIME: "Completa", PART_TIME: "Parcial", OTHER: "Otra", admin: "Administrador", user: "Participante" };
function display(value: string | number) {
  if (typeof value === "number") return new Intl.NumberFormat("es-ES").format(value);
  if (value && /^\d{4}-\d\d-\d\dT/.test(value)) return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));
  return label[value] ?? value;
}
function options(items: readonly (readonly [string, string])[]) {
  return <><option value="">Todos</option>{items.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</>;
}

function Filters({ result }: { result: ReportResult }) {
  const f = result.filters;
  return <form className={styles.filters} method="get" action="/admin/informes">
    <input type="hidden" name="type" value={result.type} />
    <label className={styles.search}>Buscar<input name="q" maxLength={120} defaultValue={String(f.q ?? "")} /></label>
    {result.type === "users" && <>
      <label>Rol<select name="role" defaultValue={String(f.role ?? "")}>{options([["user", "Participante"], ["admin", "Administrador"]])}</select></label>
      <label>Estado<select name="state" defaultValue={String(f.state ?? "")}>{options([["active", "Activa"], ["disabled", "Desactivada"]])}</select></label>
      <label>Registro desde<input type="date" name="from" defaultValue={String(f.from ?? "")} /></label><label>Registro hasta<input type="date" name="to" defaultValue={String(f.to ?? "")} /></label>
    </>}
    {result.type === "training" && <label>Publicación<select name="status" defaultValue={String(f.status ?? "")}>{options([["DRAFT", "Borrador"], ["PUBLISHED", "Publicado"], ["ARCHIVED", "Archivado"]])}</select></label>}
    {result.type === "media" && <>
      <label>Estado<select name="status" defaultValue={String(f.status ?? "")}>{options([["UPLOADING", "En carga"], ["PROCESSING", "En proceso"], ["READY", "Disponible"], ["FAILED", "Fallido"], ["ARCHIVED", "Archivado"]])}</select></label>
      <label>Tipo<select name="kind" defaultValue={String(f.kind ?? "")}>{options([["VIDEO", "Vídeo"], ["IMAGE", "Imagen"], ["PDF", "PDF"], ["SUBTITLE", "Subtítulos"]])}</select></label>
      <label>Carga desde<input type="date" name="from" defaultValue={String(f.from ?? "")} /></label><label>Carga hasta<input type="date" name="to" defaultValue={String(f.to ?? "")} /></label>
    </>}
    {result.type === "employment" && <>
      <label>Estado<select name="status" defaultValue={String(f.status ?? "")}>{options([["DRAFT", "Borrador"], ["PUBLISHED", "Publicada"], ["ARCHIVED", "Archivada"]])}</select></label>
      <label>Modalidad<select name="mode" defaultValue={String(f.mode ?? "")}>{options([["ONSITE", "Presencial"], ["HYBRID", "Híbrida"], ["REMOTE", "Remota"]])}</select></label>
      <label>Jornada<select name="schedule" defaultValue={String(f.schedule ?? "")}>{options([["FULL_TIME", "Completa"], ["PART_TIME", "Parcial"], ["OTHER", "Otra"]])}</select></label>
      <label>Vigencia<select name="vigency" defaultValue={String(f.vigency ?? "")}>{options([["current", "Vigente"], ["expired", "Plazo vencido"]])}</select></label>
    </>}
    <button type="submit">Aplicar filtros</button>
  </form>;
}

function pagesUrl(result: ReportResult, page: number) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(result.filters)) if (String(value)) params.set(key, String(value));
  params.set("page", String(page));
  return `/admin/informes?${params}`;
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await pageUser("admin");
  const incoming = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(incoming)) {
    if (typeof value === "string") params.set(key, value);
    else if (Array.isArray(value)) throw new Error("Parámetro de informe duplicado.");
  }
  if (!params.has("type")) params.set("type", "users");
  const result = await adminReport(await headers(), params) as ReportResult;
  const exportParams = new URLSearchParams(params);
  exportParams.delete("page");
  exportParams.set("format", "csv");
  const current = reports.find(report => report.type === result.type)!;
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  return <main className={styles.reports}>
    <PageHeader title="Informes" description="Consulta y descarga información administrativa real. Los resultados se filtran en el servidor." />
    <nav className={styles.reportTypes} aria-label="Tipo de informe">{reports.map(report => <Link key={report.type} aria-current={report.type === result.type ? "page" : undefined} href={`/admin/informes?type=${report.type}`}><FileSpreadsheet size={18} aria-hidden="true" /><span><strong>{report.title}</strong><small>{report.description}</small></span></Link>)}</nav>
    <section aria-labelledby="selected-report">
      <div className={styles.heading}><div><h2 id="selected-report">{current.title}</h2><p>{result.total === 1 ? "1 resultado" : `${new Intl.NumberFormat("es-ES").format(result.total)} resultados`}</p></div><a className="button primary" href={`/api/admin/informes?${exportParams}`}><Download size={18} aria-hidden="true" /> Descargar CSV</a></div>
      <Filters result={result} />
      <div className={styles.tableWrap} role="region" aria-label={`Resultados de ${current.title}`} tabIndex={0}>
        <table><caption>{current.title} · página {result.page} de {totalPages}. La descarga aplica los mismos filtros y contiene como máximo 5000 registros.</caption><thead><tr>{result.columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead><tbody>{result.rows.map((row, index) => <tr key={String(row.id ?? `${result.page}-${index}`)}>{result.columns.map(column => <td key={column.key}>{display(row[column.key] ?? "") || "—"}</td>)}</tr>)}</tbody></table>
        {result.rows.length === 0 && <p className={styles.empty} role="status">No hay resultados para estos filtros.</p>}
      </div>
      <nav className={styles.pagination} aria-label="Paginación de resultados"><Link aria-disabled={result.page <= 1} tabIndex={result.page <= 1 ? -1 : undefined} href={pagesUrl(result, Math.max(1, result.page - 1))}>Anterior</Link><span>Página {result.page} de {totalPages}</span><Link aria-disabled={result.page >= totalPages} tabIndex={result.page >= totalPages ? -1 : undefined} href={pagesUrl(result, Math.min(totalPages, result.page + 1))}>Siguiente</Link></nav>
    </section>
    <p className={styles.note}>Las finalizaciones cuentan contenido con registro persistido; no acreditan cuestionarios respondidos. El informe no muestra postulaciones externas ni rutas privadas de archivos.</p>
  </main>;
}
