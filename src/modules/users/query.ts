import { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import { database } from "../../lib/database";
import { requireAdmin } from "../auth/access";
import { AccessError } from "../auth/policy";
import { csvLine } from "./csv";

const filters = z.strictObject({
  q: z.string().trim().max(254).default(""),
  role: z.enum(["", "user", "admin"]).default(""),
  state: z.enum(["", "enabled", "disabled"]).default(""),
  activation: z.enum(["", "personal", "pending", "expired"]).default(""),
  sort: z
    .enum(["name", "email", "createdAt", "lastLogin"])
    .default("createdAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  size: z.coerce
    .number()
    .pipe(z.union([z.literal(20), z.literal(50), z.literal(100)]))
    .default(20),
});
export interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  temporaryUntil: string | null;
  createdAt: string;
  lastLogin: string | null;
  activation: string;
}
const projection = Prisma.sql`SELECT u.id,u.name,u.email,u.role,u.banned,u."temporaryUntil",u."createdAt",
  l."lastLogin",CASE WHEN u."temporaryUntil" IS NULL THEN 'personal' WHEN u."temporaryUntil" <= now() THEN 'expired' ELSE 'pending' END AS activation
  FROM "User" u LEFT JOIN (SELECT "subjectId",max("createdAt") AS "lastLogin" FROM "AuditLog" WHERE event='login.success' GROUP BY "subjectId") l ON l."subjectId"=u.id`;
export async function directory(
  headers: Headers,
  params: URLSearchParams,
  exportCsv = false,
) {
  const f = filters.parse(Object.fromEntries(params));
  return database().$transaction(
    async (db) => {
      const actor = await requireAdmin(headers, db);
      const conditions = [Prisma.sql`true`];
      if (exportCsv) conditions.push(Prisma.sql`role='user'`);
      if (f.role) conditions.push(Prisma.sql`role=${f.role}`);
      if (f.state)
        conditions.push(Prisma.sql`banned=${f.state === "disabled"}`);
      if (f.activation) conditions.push(Prisma.sql`activation=${f.activation}`);
      if (f.q)
        conditions.push(
          Prisma.sql`(strpos(lower(name),lower(${f.q}))>0 OR strpos(lower(email),lower(${f.q}))>0)`,
        );
      const from = Prisma.sql`FROM (${projection}) directory WHERE ${Prisma.join(conditions, " AND ")}`;
      const [{ count }] = await db.$queryRaw<
        { count: number }[]
      >`SELECT count(*)::int AS count ${from}`;
      if (exportCsv && count > 5000)
        throw new AccessError(
          400,
          "Limita la exportación a 5000 participantes mediante los filtros.",
        );
      const rows = await db.$queryRaw<
        Member[]
      >`SELECT * ${from} ORDER BY ${Prisma.raw('"' + f.sort + '"')} ${Prisma.raw(f.dir)} NULLS LAST,id
      LIMIT ${exportCsv ? 5000 : f.size} OFFSET ${exportCsv ? 0 : (f.page - 1) * f.size}`;
      if (!exportCsv) return { rows, count };
      await db.auditLog.create({
        data: {
          actorId: actor.id,
          event: "users.exported",
          result: "ok",
          metadata: {
            count,
            state: f.state,
            role: f.role,
            activation: f.activation,
            search: Boolean(f.q),
          },
        },
      });
      return (
        "\uFEFF" +
        csvLine([
          "Nombre",
          "Correo",
          "Rol",
          "Estado",
          "Activación",
          "Fecha de registro UTC",
          "Último acceso UTC",
        ]) +
        rows
          .map((r) =>
            csvLine([
              r.name,
              r.email,
              "Participante",
              r.banned ? "Desactivada" : "Habilitada",
              activationLabel(r.activation),
              new Date(r.createdAt).toISOString(),
              r.lastLogin ? new Date(r.lastLogin).toISOString() : "",
            ]),
          )
          .join("")
      );
    },
    { isolationLevel: "RepeatableRead" },
  );
}
export function activationLabel(s: string) {
  return (
    {
      personal: "Contraseña personal",
      pending: "Pendiente",
      expired: "Caducada",
    }[s] ?? s
  );
}
export async function stats(headers: Headers) {
  const db = database();
  await requireAdmin(headers, db);
  const [row] = await db.$queryRaw<
    {
      total: number;
      personal: number;
      pending: number;
      expired: number;
      disabled: number;
    }[]
  >`
    SELECT count(*)::int total,count(*) FILTER (WHERE NOT banned AND "temporaryUntil" IS NULL)::int personal,
    count(*) FILTER (WHERE NOT banned AND "temporaryUntil">now())::int pending,count(*) FILTER (WHERE NOT banned AND "temporaryUntil"<=now())::int expired,
    count(*) FILTER (WHERE banned)::int disabled FROM "User" WHERE role='user'`;
  return row;
}
export async function detail(headers: Headers, id: string) {
  const db = database();
  await requireAdmin(headers, db);
  const [user] = await db.$queryRaw<Member[]>`${projection} WHERE u.id=${id}`;
  if (!user) throw new AccessError(404, "Cuenta no encontrada.");
  const history = await db.auditLog.findMany({
    where: { subjectId: id, event: { notIn: ["login.success", "logout"] } },
    select: {
      event: true,
      createdAt: true,
      result: true,
      actor: { select: { name: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 25,
  });
  return { user, history };
}
