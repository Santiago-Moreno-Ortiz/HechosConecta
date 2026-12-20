import { Prisma } from "../../generated/prisma/client";
import { database } from "../../lib/database";
import { requireAdmin } from "../auth/access";
import { AccessError } from "../auth/policy";
import { csvLine } from "../users/csv";
import { madridToday } from "../employment/public-contracts";
import { z } from "zod";

const statuses = ["", "DRAFT", "PUBLISHED", "ARCHIVED"] as const;
const date = z.union([z.iso.date(), z.literal("")]).default("");
const common = { q: z.string().trim().max(120).optional().default(""), page: z.coerce.number().int().min(1).max(100000).optional().default(1) };
const schema = z.discriminatedUnion("type", [
  z.strictObject({ ...common, type: z.literal("users"), role: z.enum(["", "user", "admin"]).optional().default(""), state: z.enum(["", "active", "disabled"]).optional().default(""), from: date, to: date }),
  z.strictObject({ ...common, type: z.literal("training"), status: z.enum(statuses).optional().default("") }),
  z.strictObject({ ...common, type: z.literal("media"), status: z.enum(["", "UPLOADING", "PROCESSING", "READY", "FAILED", "ARCHIVED"]).optional().default(""), kind: z.enum(["", "VIDEO", "IMAGE", "PDF", "SUBTITLE"]).optional().default(""), from: date, to: date }),
  z.strictObject({ ...common, type: z.literal("employment"), status: z.enum(statuses).optional().default(""), mode: z.enum(["", "ONSITE", "HYBRID", "REMOTE"]).optional().default(""), schedule: z.enum(["", "FULL_TIME", "PART_TIME", "OTHER"]).optional().default(""), vigency: z.enum(["", "current", "expired"]).optional().default("") }),
]);

export const REPORT_PAGE_SIZE = 25;
export const REPORT_EXPORT_MAX_ROWS = 5000;
export const REPORT_EXPORT_MAX_BYTES = 20 * 1024 * 1024;

type Column = { key: string; label: string };
export type ReportResult = { type: string; columns: Column[]; rows: Record<string, string | number>[]; total: number; page: number; pageSize: number; filters: Record<string, string | number> };

const definitions: Record<string, Column[]> = {
  users: [{ key: "id", label: "Identificador" }, { key: "name", label: "Nombre" }, { key: "email", label: "Correo" }, { key: "role", label: "Rol" }, { key: "state", label: "Estado" }, { key: "createdAt", label: "Fecha de registro (UTC)" }],
  training: [{ key: "title", label: "Curso" }, { key: "category", label: "Categoría" }, { key: "status", label: "Estado" }, { key: "lessons", label: "Lecciones" }, { key: "participants", label: "Participantes con progreso" }, { key: "completedLessons", label: "Lecciones finalizadas" }],
  media: [{ key: "title", label: "Recurso" }, { key: "kind", label: "Tipo" }, { key: "bytes", label: "Tamaño original (bytes)" }, { key: "status", label: "Estado" }, { key: "createdAt", label: "Fecha de carga (UTC)" }],
  employment: [{ key: "title", label: "Puesto" }, { key: "organization", label: "Empresa" }, { key: "location", label: "Ubicación" }, { key: "mode", label: "Modalidad" }, { key: "schedule", label: "Jornada" }, { key: "status", label: "Estado" }, { key: "publishedAt", label: "Fecha de publicación (UTC)" }, { key: "deadline", label: "Fecha límite" }, { key: "vigency", label: "Vigencia" }],
};

const statusLabel = (value: string) => ({ DRAFT: "Borrador", PUBLISHED: "Publicada", ARCHIVED: "Archivada", UPLOADING: "En carga", PROCESSING: "En proceso", READY: "Disponible", FAILED: "Fallido" })[value] ?? value;
const modeLabel = (value: string) => ({ ONSITE: "Presencial", HYBRID: "Híbrida", REMOTE: "Remota", FULL_TIME: "Completa", PART_TIME: "Parcial", OTHER: "Otra" })[value] ?? value;
const instant = (value: Date | null) => value ? value.toISOString() : "";
const civilDate = (value: Date | null) => value ? value.toISOString().slice(0, 10) : "";
function dateRange(from: string, to: string) {
  const range: { gte?: Date; lt?: Date } = {};
  if (from) range.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) { const next = new Date(`${to}T00:00:00.000Z`); next.setUTCDate(next.getUTCDate() + 1); range.lt = next; }
  return Object.keys(range).length ? range : undefined;
}
function validateDates(from: string, to: string) {
  if (from && to && from > to) throw new AccessError(400, "La fecha inicial debe ser anterior o igual a la final.");
}
export function exportLimitError(count: number) {
  return count > REPORT_EXPORT_MAX_ROWS ? new AccessError(400, `Aplica filtros para limitar la exportación a ${REPORT_EXPORT_MAX_ROWS} filas.`) : null;
}
export function csv(columns: Column[], rows: Record<string, string | number>[]) {
  const contents = "\uFEFF" + csvLine(columns.map(column => column.label)) + rows.map(row => csvLine(columns.map(column => String(row[column.key] ?? "")))).join("");
  if (Buffer.byteLength(contents, "utf8") > REPORT_EXPORT_MAX_BYTES) throw new AccessError(400, "El informe supera el límite de 20 MiB; aplica filtros para reducirlo.");
  return contents;
}

export function adminReport(headers: Headers, search: URLSearchParams, exportCsv: true): Promise<string>;
export function adminReport(headers: Headers, search: URLSearchParams, exportCsv?: false): Promise<ReportResult>;
export async function adminReport(headers: Headers, search: URLSearchParams, exportCsv = false): Promise<string | ReportResult> {
  const raw = Object.fromEntries(new URLSearchParams(search));
  delete raw.format;
  const f = schema.parse(raw);
  if (f.type === "users" || f.type === "media") validateDates(f.from, f.to);
  const db = database();
  return db.$transaction(async tx => {
    const actor = await requireAdmin(headers, tx);
    const page = exportCsv ? 1 : f.page;
    const take = exportCsv ? REPORT_EXPORT_MAX_ROWS : REPORT_PAGE_SIZE;
    const skip = exportCsv ? 0 : (page - 1) * take;
    const filters = f as unknown as Record<string, string | number>;
    const columns = definitions[f.type];
    let rows: Record<string, string | number>[] = [];
    let total = 0;

    if (f.type === "users") {
      const where = { ...(f.role ? { role: f.role } : {}), ...(f.state ? { banned: f.state === "disabled" } : {}), ...(dateRange(f.from, f.to) ? { createdAt: dateRange(f.from, f.to) } : {}), ...(f.q ? { OR: [{ name: { contains: f.q, mode: "insensitive" as const } }, { email: { contains: f.q, mode: "insensitive" as const } }] } : {}) };
      total = await tx.user.count({ where });
      if (exportCsv && exportLimitError(total)) throw exportLimitError(total)!;
      const found = await tx.user.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip, take, select: { id: true, name: true, email: true, role: true, banned: true, createdAt: true } });
      rows = found.map(row => ({ id: row.id, name: row.name, email: row.email, role: row.role === "admin" ? "Administrador" : "Participante", state: row.banned ? "Desactivada" : "Activa", createdAt: instant(row.createdAt) }));
    } else if (f.type === "training") {
      const where = { ...(f.status ? { status: f.status as "DRAFT" | "PUBLISHED" | "ARCHIVED" } : {}), ...(f.q ? { title: { contains: f.q, mode: "insensitive" as const } } : {}) };
      total = await tx.course.count({ where });
      if (exportCsv && exportLimitError(total)) throw exportLimitError(total)!;
      const found = await tx.course.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip, take, select: { id: true, title: true, status: true, category: { select: { name: true } }, _count: { select: { lessons: true } } } });
      const ids = found.map(row => row.id);
      const metrics = ids.length ? await tx.$queryRaw<{ courseId: string; participants: bigint; completedLessons: bigint }[]>`
        SELECT c.id AS "courseId", count(DISTINCT u.id) FILTER (WHERE u.role='user')::bigint AS participants,
          count(DISTINCT lp."lessonId") FILTER (WHERE u.role='user' AND lp."completedAt" IS NOT NULL)::bigint AS "completedLessons"
        FROM "Course" c LEFT JOIN "Lesson" l ON l."courseId"=c.id LEFT JOIN "LessonProgress" lp ON lp."lessonId"=l.id
        LEFT JOIN "User" u ON u.id=lp."userId" WHERE c.id IN (${Prisma.join(ids)}) GROUP BY c.id` : [];
      const byId = new Map(metrics.map(row => [row.courseId, row]));
      rows = found.map(row => ({ title: row.title, category: row.category?.name ?? "Sin categoría", status: statusLabel(row.status), lessons: row._count.lessons, participants: Number(byId.get(row.id)?.participants ?? 0), completedLessons: Number(byId.get(row.id)?.completedLessons ?? 0) }));
    } else if (f.type === "media") {
      const where = { ...(f.status ? { status: f.status as "UPLOADING" | "PROCESSING" | "READY" | "FAILED" | "ARCHIVED" } : {}), ...(f.kind ? { kind: f.kind as "VIDEO" | "IMAGE" | "PDF" | "SUBTITLE" } : {}), ...(dateRange(f.from, f.to) ? { createdAt: dateRange(f.from, f.to) } : {}), ...(f.q ? { title: { contains: f.q, mode: "insensitive" as const } } : {}) };
      total = await tx.mediaResource.count({ where });
      if (exportCsv && exportLimitError(total)) throw exportLimitError(total)!;
      const found = await tx.mediaResource.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip, take, select: { title: true, kind: true, bytes: true, status: true, createdAt: true } });
      rows = found.map(row => ({ title: row.title, kind: modeLabel(row.kind), bytes: row.bytes ?? "", status: statusLabel(row.status), createdAt: instant(row.createdAt) }));
    } else {
      const where: Prisma.EmploymentOfferWhereInput = {
        ...(f.status ? { status: f.status as "DRAFT" | "PUBLISHED" | "ARCHIVED" } : {}), ...(f.mode ? { mode: f.mode as "ONSITE" | "HYBRID" | "REMOTE" } : {}), ...(f.schedule ? { schedule: f.schedule as "FULL_TIME" | "PART_TIME" | "OTHER" } : {}),
        ...(f.q ? { OR: [{ title: { contains: f.q, mode: "insensitive" } }, { organization: { contains: f.q, mode: "insensitive" } }, { location: { contains: f.q, mode: "insensitive" } }] } : {}),
      };
      const conditions: Prisma.EmploymentOfferWhereInput[] = [where];
      if (f.vigency === "expired") conditions.push({ status: "PUBLISHED", deadline: { lt: madridToday() } });
      if (f.vigency === "current") conditions.push({ status: "PUBLISHED", OR: [{ deadline: null }, { deadline: { gte: madridToday() } }] });
      const queryWhere: Prisma.EmploymentOfferWhereInput = conditions.length > 1 ? { AND: conditions } : where;
      total = await tx.employmentOffer.count({ where: queryWhere });
      if (exportCsv && exportLimitError(total)) throw exportLimitError(total)!;
      const found = await tx.employmentOffer.findMany({ where: queryWhere, orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }], skip, take, select: { title: true, organization: true, location: true, mode: true, schedule: true, status: true, publishedAt: true, deadline: true } });
      const today = madridToday();
      rows = found.map(row => ({ title: row.title, organization: row.organization, location: row.location, mode: modeLabel(row.mode), schedule: modeLabel(row.schedule), status: statusLabel(row.status), publishedAt: instant(row.publishedAt), deadline: civilDate(row.deadline), vigency: row.status !== "PUBLISHED" ? "No publicada" : row.deadline && row.deadline < today ? "Vencida" : "Vigente" }));
    }

    if (exportCsv) {
      const output = csv(columns, rows);
      await tx.auditLog.create({ data: { actorId: actor.id, event: "reports.exported", result: "ok", metadata: { report: f.type, count: total, search: Boolean(f.q), filters: Object.fromEntries(Object.entries(f).filter(([key, value]) => key !== "q" && key !== "page" && value !== "")) } } });
      return output;
    }
    return { type: f.type, columns, rows, total, page, pageSize: take, filters } satisfies ReportResult;
  }, { isolationLevel: "RepeatableRead" });
}
