import Link from "next/link";
import Image from "next/image";
import { pageUser } from "@/modules/auth/page-access";
import { catalog, type CatalogParams } from "@/modules/training/catalog";
import { PageHeader } from "@/components/ui/elements";

export default async function TrainingCatalog({ searchParams }: { searchParams: Promise<CatalogParams> }) {
  await pageUser("member");
  const result = await catalog(await searchParams);
  function pageUrl(page: number) { return `/formacion?${new URLSearchParams({ q: result.q, categoria: result.category, orden: result.sort, pagina: String(page) })}`; }
  return <section><PageHeader title="Formación" description="Explora los cursos disponibles." />
    <form className="training-form training-filters" action="/formacion">
      <label>Buscar cursos<input type="search" name="q" maxLength={120} defaultValue={result.q} /></label>
      <label>Categoría<select name="categoria" defaultValue={result.category}><option value="">Todas</option>{result.categories.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label>
      <label>Ordenar por<select name="orden" defaultValue={result.sort}><option value="recientes">Más recientes</option><option value="titulo">Título</option></select></label>
      <button className="button" type="submit">Aplicar filtros</button>
    </form>
    <p role="status">{result.total} {result.total === 1 ? "curso encontrado" : "cursos encontrados"}</p>
    {result.courses.length ? <div className="training-grid">{result.courses.map(course => <article className="profile" key={course.id}>
      {course.coverId && <Image src={`/api/media/${course.coverId}`} alt="" width={640} height={360} unoptimized className="training-cover" />}
      <h2><Link href={`/formacion/${course.slug}`}>{course.title}</Link></h2>
      {course.category && <p>{course.category.name}</p>}<p>{course.summary}</p>
    </article>)}</div> : <p>No hay cursos que coincidan con estos filtros.</p>}
    {result.pages > 1 && <nav aria-label="Paginación de cursos" className="actions">{result.page > 1 && <Link href={pageUrl(result.page - 1)}>Anterior</Link>}<span>Página {result.page} de {result.pages}</span>{result.page < result.pages && <Link href={pageUrl(result.page + 1)}>Siguiente</Link>}</nav>}
  </section>;
}
