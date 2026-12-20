import Link from "next/link";
import { headers } from "next/headers";
import { PageHeader } from "@/components/ui/elements";
import { pageUser } from "@/modules/auth/page-access";
import { employmentCatalog } from "@/modules/employment/public-catalog";
import type { EmploymentCatalogParams } from "@/modules/employment/public-contracts";

const modes = { ONSITE: "Presencial", HYBRID: "Híbrida", REMOTE: "Remota" } as const;
const schedules = { FULL_TIME: "Jornada completa", PART_TIME: "Jornada parcial", OTHER: "Otra jornada" } as const;
const dateFormat = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "Europe/Madrid" });

export default async function EmploymentCatalogPage({ searchParams }: { searchParams: Promise<EmploymentCatalogParams> }) {
  await pageUser("member");
  const result = await employmentCatalog(await headers(), await searchParams);
  function pageUrl(page: number) {
    const query = new URLSearchParams({ q: result.q, modalidad: result.mode, jornada: result.schedule, orden: result.sort, pagina: String(page) });
    return `/empleo?${query}`;
  }
  return <section className="employment-catalog">
    <PageHeader title="Empleo" description="Consulta oportunidades laborales publicadas por la Asociación Hechos." />
    <form className="training-form training-filters employment-filters" action="/empleo" role="search" aria-label="Buscar ofertas de empleo">
      <label>Buscar ofertas<input type="search" name="q" maxLength={120} defaultValue={result.q} placeholder="Puesto, organización o ubicación" /></label>
      <label>Modalidad<select name="modalidad" defaultValue={result.mode}><option value="">Todas</option><option value="ONSITE">Presencial</option><option value="HYBRID">Híbrida</option><option value="REMOTE">Remota</option></select></label>
      <label>Jornada<select name="jornada" defaultValue={result.schedule}><option value="">Todas</option><option value="FULL_TIME">Completa</option><option value="PART_TIME">Parcial</option><option value="OTHER">Otra</option></select></label>
      <label>Ordenar por<select name="orden" defaultValue={result.sort}><option value="recientes">Más recientes</option><option value="antiguas">Más antiguas</option></select></label>
      <button className="button" type="submit">Aplicar filtros</button>
    </form>
    <p role="status" aria-live="polite">{result.total} {result.total === 1 ? "oferta encontrada" : "ofertas encontradas"}</p>
    {result.rows.length ? <div className="training-grid employment-grid">
      {result.rows.map(offer => <article className="profile employment-public-card" key={offer.id}>
        <p className="employment-public-meta">{offer.organization} · {offer.location}</p>
        <h2><Link href={`/empleo/${offer.id}`}>{offer.title}</Link></h2>
        <p>{modes[offer.mode]} · {schedules[offer.schedule]}{offer.contractType ? ` · ${offer.contractType}` : ""}</p>
        <p>{offer.summary}{offer.description.length > offer.summary.length ? "…" : ""}</p>
        <p className="employment-published">Publicada el {offer.publishedAt ? dateFormat.format(new Date(offer.publishedAt)) : "fecha por confirmar"}</p>
        <Link className="employment-detail-link" href={`/empleo/${offer.id}`}>Ver oferta</Link>
      </article>)}
    </div> : <div className="employment-empty" role="status"><h2>No hay ofertas disponibles</h2><p>No encontramos ofertas publicadas vigentes con esos filtros. Prueba a cambiar la búsqueda o vuelve más tarde.</p></div>}
    {result.pages > 1 && <nav aria-label="Paginación de ofertas" className="actions employment-pagination">
      {result.page > 1 && <Link href={pageUrl(result.page - 1)}>Anterior</Link>}
      <span>Página {result.page} de {result.pages}</span>
      {result.page < result.pages && <Link href={pageUrl(result.page + 1)}>Siguiente</Link>}
    </nav>}
  </section>;
}
