import type { Prisma } from "@/generated/prisma/client";
import { database } from "@/lib/database";
import { requirePasswordChanged } from "@/modules/auth/access";
import { employmentOfferId } from "./contracts";
import { madridToday, parseEmploymentCatalogParams, type EmploymentCatalogParams } from "./public-contracts";
const pageSize = 12;

function escapedContains(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

function publicWhere(filters: ReturnType<typeof parseEmploymentCatalogParams>, now = new Date()): Prisma.EmploymentOfferWhereInput {
  const q = escapedContains(filters.q);
  return {
    status: "PUBLISHED",
    OR: [{ deadline: null }, { deadline: { gte: madridToday(now) } }],
    ...(filters.mode ? { mode: filters.mode as "ONSITE" | "HYBRID" | "REMOTE" } : {}),
    ...(filters.schedule ? { schedule: filters.schedule as "FULL_TIME" | "PART_TIME" | "OTHER" } : {}),
    ...(q ? { AND: [{ OR: [
      { title: { contains: q, mode: "insensitive" } },
      { organization: { contains: q, mode: "insensitive" } },
      { location: { contains: q, mode: "insensitive" } },
    ] }] } : {}),
  };
}

export async function employmentCatalog(headers: Headers, params: EmploymentCatalogParams, now = new Date()) {
  await requirePasswordChanged(headers, database());
  const filters = parseEmploymentCatalogParams(params);
  const where = publicWhere(filters, now);
  const db = database();
  const total = await db.employmentOffer.count({ where });
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(filters.requested, pages);
  const rows = await db.employmentOffer.findMany({
    where,
    select: {
      id: true, title: true, organization: true, location: true, mode: true, schedule: true,
      contractType: true, description: true, publishedAt: true,
    },
    orderBy: [{ publishedAt: filters.sort === "antiguas" ? "asc" : "desc" }, { id: "asc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
  return { ...filters, page, pages, pageSize, total, rows: rows.map(row => ({ ...row, summary: row.description.slice(0, 240) })) };
}

export async function publishedEmploymentOffer(headers: Headers, id: string, now = new Date()) {
  await requirePasswordChanged(headers, database());
  if (!employmentOfferId.safeParse(id).success) return null;
  return database().employmentOffer.findFirst({
    where: {
      id,
      status: "PUBLISHED",
      OR: [{ deadline: null }, { deadline: { gte: madridToday(now) } }],
    },
    select: {
      id: true, title: true, organization: true, location: true, mode: true, schedule: true,
      contractType: true, description: true, requirements: true, benefits: true, applicationUrl: true,
      deadline: true, publishedAt: true,
    },
  });
}
