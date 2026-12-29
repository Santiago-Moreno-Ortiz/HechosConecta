import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma, LegalAuthorityPermission } from "@/generated/prisma/client";
import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { AccessError } from "@/modules/auth/policy";
import { isAuthorizationEffective } from "./authorization-policy";

const permissions = ["PREPARE", "REQUEST_REVIEW", "REVIEW", "APPROVE", "AUTHORIZE_PUBLICATION", "PUBLISH", "MANAGE_AUTHORIZATIONS"] as const;
export const mandateInput = z.strictObject({
  subjectId: z.string().min(1).max(200),
  evidenceReference: z.string().trim().min(8).max(1000),
  designatedAt: z.iso.datetime({ offset: true }),
  verifiedAt: z.iso.datetime({ offset: true }),
  validUntil: z.iso.datetime({ offset: true }).nullable(),
  permissions: z.array(z.enum(permissions)).min(1).max(permissions.length).refine(v => new Set(v).size === v.length),
  externalVerification: z.literal("VERIFICADA_POR_ASOCIACION_HECHOS"),
});
type MandateInput = z.infer<typeof mandateInput>;

// El bloqueo se mantiene hasta el commit, por lo que una revocación concurrente se serializa con el acto.
export async function requireAuthority(tx: Prisma.TransactionClient, actorId: string, permission: LegalAuthorityPermission) {
  const now = new Date();
  const candidates = await tx.$queryRaw<{ id: string }[]>`
    SELECT m.id FROM "LegalMandate" m JOIN "LegalMandatePermission" p ON p."mandateId"=m.id
    WHERE m."subjectId"=${actorId} AND p.permission=${permission}::"LegalAuthorityPermission"
      AND m."sealedAt" IS NOT NULL AND m."revokedAt" IS NULL AND m."verifiedAt"<=${now} AND (m."validUntil" IS NULL OR m."validUntil">${now})
    ORDER BY m."createdAt", m.id FOR UPDATE OF m`;
  for (const candidate of candidates) {
    const mandate = await tx.legalMandate.findUniqueOrThrow({ where: { id: candidate.id } });
    if (mandate.sealedAt && isAuthorizationEffective({ ...mandate, verifiedById: mandate.verifierId, permission }, actorId, permission, new Date())) return mandate.id;
  }
  throw new AccessError(403, "No dispone de la facultad institucional necesaria.");
}

async function insertMandate(tx: Prisma.TransactionClient, verifierId: string, input: MandateInput) {
  if (input.subjectId === verifierId) throw new AccessError(403, "No se permite la autodesignación.");
  const now = new Date(), designatedAt = new Date(input.designatedAt), verifiedAt = new Date(input.verifiedAt);
  const validUntil = input.validUntil ? new Date(input.validUntil) : null;
  if (designatedAt > verifiedAt || verifiedAt > now || (validUntil && validUntil <= now)) throw new AccessError(400, "Las fechas de la designación no son válidas.");
  await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${input.subjectId}, ${verifierId}) ORDER BY id FOR UPDATE`;
  const users = await tx.user.findMany({ where: { id: { in: [input.subjectId, verifierId] } } });
  if (users.length !== 2 || users.some(u => u.role !== "admin" || u.banned || u.temporaryUntil)) throw new AccessError(400, "Las cuentas deben ser administrativas y estar activas.");
  const id = randomUUID();
  await tx.legalMandate.create({ data: { id, subjectId: input.subjectId, verifierId, entity: "ASOCIACIÓN HECHOS", evidenceReference: input.evidenceReference,
    designatedAt, verifiedAt, validUntil, permissions: { create: input.permissions.map(permission => ({ permission })) } } });
  await tx.legalMandate.update({ where: { id }, data: { sealedAt: new Date() } });
  await tx.auditLog.create({ data: { actorId: verifierId, subjectId: input.subjectId, event: "legal.mandate-verified", result: "ok", metadata: { mandateId: id, permissions: input.permissions } } });
  return { id };
}

export async function createMandate(headers: Headers, input: MandateInput) {
  return database().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    await requireAuthority(tx, actor.id, "MANAGE_AUTHORIZATIONS");
    return insertMandate(tx, actor.id, input);
  });
}
export async function revokeMandate(headers: Headers, id: string) {
  return database().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    await requireAuthority(tx, actor.id, "MANAGE_AUTHORIZATIONS");
    await tx.$queryRaw`SELECT id FROM "LegalMandate" WHERE id=${id}::uuid FOR UPDATE`;
    const mandate = await tx.legalMandate.findUnique({ where: { id } });
    if (!mandate) throw new AccessError(404, "Designación no disponible.");
    if (mandate.revokedAt) throw new AccessError(409, "La designación ya está revocada.");
    await tx.legalMandate.update({ where: { id }, data: { revokedAt: new Date(), revokedById: actor.id } });
    await tx.auditLog.create({ data: { actorId: actor.id, subjectId: mandate.subjectId, event: "legal.mandate-revoked", result: "ok", metadata: { mandateId: id } } });
    return { id };
  });
}
/** Solo un operador supervisado con acceso al proceso y a la base puede ejecutar el bootstrap explícito. */
export async function bootstrapMandate(verifierId: string, input: MandateInput) {
  if (process.env.HECHOS_LEGAL_BOOTSTRAP !== "enabled") throw new Error("Incorporación institucional deshabilitada.");
  return database().$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2026122402)`;
    if (await tx.legalMandate.count()) throw new Error("La incorporación inicial ya se ha utilizado.");
    return insertMandate(tx, verifierId, input);
  });
}
