import { database } from "@/lib/database";
import type { Prisma } from "@/generated/prisma/client";

export type CatalogParams = { q?: string | string[]; categoria?: string | string[]; orden?: string | string[]; pagina?: string | string[] };
export async function catalog(params: CatalogParams) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const category = typeof params.categoria === "string" && /^[a-z0-9-]{1,120}$/.test(params.categoria) ? params.categoria : "";
  const sort = params.orden === "titulo" ? "titulo" : "recientes";
  const requested = typeof params.pagina === "string" && /^\d{1,5}$/.test(params.pagina) ? Math.max(1, Number(params.pagina)) : 1;
  const where: Prisma.CourseWhereInput = { status: "PUBLISHED", ...(category && { category: { slug: category } }), ...(q && { OR: [
    { title: { contains: q.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_"), mode: "insensitive" } },
    { summary: { contains: q.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_"), mode: "insensitive" } },
  ] }) };
  const db = database();
  const total = await db.course.count({ where });
  const pages = Math.max(1, Math.ceil(total / 9));
  const page = Math.min(requested, pages);
  const courses = await db.course.findMany({ where, include: { category: true }, orderBy: sort === "titulo" ? [{ title: "asc" }, { id: "asc" }] : [{ publishedAt: "desc" }, { id: "asc" }], skip: (page - 1) * 9, take: 9 });
  const categories = await db.courseCategory.findMany({ where: { courses: { some: { status: "PUBLISHED" } } }, orderBy: { name: "asc" }, select: { name: true, slug: true } });
  return { q, category, sort, page, pages, total, courses, categories };
}
