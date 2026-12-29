import { randomUUID } from "node:crypto";
import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { AccessError } from "@/modules/auth/policy";
import type { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import { legalCreate, legalEdit, legalTransition } from "./contracts";
import { requireAuthority } from "./authority";

type Create = z.infer<typeof legalCreate>;
type Edit = z.infer<typeof legalEdit>;
type Transition = z.infer<typeof legalTransition>;
const include = { versions: { orderBy: { number: "desc" as const }, include: { author: { select: { name: true } }, reviewer: { select: { name: true } }, approver: { select: { name: true } }, workflowEvents: { select: { kind: true } } } } };
async function audit(tx: Prisma.TransactionClient, actorId: string, event: string, documentId: string, version: number) {
  await tx.auditLog.create({ data: { actorId, event: `legal.${event}`, result: "ok", metadata: { documentId, version } } });
}
export async function overview(headers: Headers) {
  return database().$transaction(async tx => {
    await requireAdmin(headers, tx);
    const documents = await tx.legalDocument.findMany({ include, orderBy: { createdAt: "asc" } });
    const decisions = await tx.legalDecision.findMany({ where: { resolved: false }, orderBy: { id: "asc" } });
    const mandates = await tx.legalMandate.findMany({ include: { permissions: true, subject: { select: { name: true } }, verifier: { select: { name: true } }, revokedBy: { select: { name: true } } }, orderBy: { createdAt: "desc" } });
    const currentAuthorities = await tx.legalMandate.findMany({ where: { subjectId: (await requireAdmin(headers, tx)).id, sealedAt: { not: null }, revokedAt: null, verifiedAt: { lte: new Date() }, OR: [{ validUntil: null }, { validUntil: { gt: new Date() } }] }, include: { permissions: true } });
    const events = await tx.auditLog.findMany({ where: { event: { startsWith: "legal." } }, select: { id: true, event: true, createdAt: true, metadata: true, actor: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 50 });
    const latest = documents.map(d => d.versions[0]);
    return { documents, decisions, events, mandates, permissions: [...new Set(currentAuthorities.flatMap(m => m.permissions.map(p => p.permission)))], counts: { documents: documents.length,
      drafts: latest.filter(v => v?.status === "DRAFT").length,
      review: latest.filter(v => v?.status === "IN_REVIEW").length,
      approved: documents.flatMap(d => d.versions).filter(v => v.status === "APPROVED").length,
      published: documents.filter(d => d.versions.some(v => v.status === "PUBLISHED")).length,
      pending: documents.filter(d => Boolean(d.versions[0]?.legalNotes.trim())).length } };
  });
}
export async function createDocument(headers: Headers, input: Create) {
  return database().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    await requireAuthority(tx, actor.id, "PREPARE");
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2026122401)`;
    if (await tx.legalDocument.findUnique({ where: { type: input.type } })) throw new AccessError(409, "Ya existe un documento de este tipo.");
    const documentId = randomUUID();
    await tx.legalDocument.create({ data: { id: documentId, type: input.type, versions: { create: {
      id: randomUUID(), number: 1, title: input.title, content: input.content, sources: input.sources, legalNotes: input.legalNotes, authorId: actor.id,
    } } } });
    await audit(tx, actor.id, "document-created", documentId, 1);
    return { id: documentId };
  });
}
async function locked(tx: Prisma.TransactionClient, id: string, expectedVersion: number, expectedStatus: Transition["expectedStatus"]) {
  await tx.$queryRaw`SELECT id FROM "LegalDocument" WHERE id = ${id}::uuid FOR UPDATE`;
  const document = await tx.legalDocument.findUnique({ where: { id }, include: { versions: { orderBy: { number: "desc" }, take: 1 } } });
  if (!document || !document.versions[0]) throw new AccessError(404, "Documento no disponible.");
  const latest = document.versions[0];
  if (latest.number !== expectedVersion || latest.status !== expectedStatus) throw new AccessError(409, "El documento cambió; recarga antes de continuar.");
  return latest;
}
export async function editDocument(headers: Headers, id: string, input: Edit) {
  return database().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    await requireAuthority(tx, actor.id, "PREPARE");
    const latest = await locked(tx, id, input.expectedVersion, input.expectedStatus);
    if (latest.status === "IN_REVIEW") throw new AccessError(409, "Devuelve la revisión a borrador antes de editar.");
    const number = latest.number + 1;
    await tx.legalVersion.create({ data: { id: randomUUID(), documentId: id, number, title: input.title, content: input.content, sources: input.sources, legalNotes: input.legalNotes, authorId: actor.id } });
    await tx.legalDocument.update({ where: { id }, data: { updatedAt: new Date() } });
    await audit(tx, actor.id, "version-created", id, number);
    return { id, number };
  });
}
export async function transition(headers: Headers, id: string, input: Transition) {
  return database().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    const latest = input.action === "withdraw" ? await (async () => {
      await tx.$queryRaw`SELECT id FROM "LegalDocument" WHERE id = ${id}::uuid FOR UPDATE`;
      const version = await tx.legalVersion.findUnique({ where: { documentId_number: { documentId: id, number: input.expectedVersion } } });
      if (!version || version.status !== input.expectedStatus) throw new AccessError(409, "El documento cambió; recarga antes de continuar.");
      return version;
    })() : await locked(tx, id, input.expectedVersion, input.expectedStatus);
    const required = { review: "REQUEST_REVIEW", reviewed: "REVIEW", return: "REVIEW", approve: "APPROVE", authorize: "AUTHORIZE_PUBLICATION", publish: "PUBLISH", withdraw: "PUBLISH" } as const;
    if (input.action in required) await requireAuthority(tx, actor.id, required[input.action as keyof typeof required]);
    if (input.action === "archive") await requireAuthority(tx, actor.id, latest.status === "IN_REVIEW" ? "REVIEW" : "PREPARE");
    const record = async (kind: "REVIEW" | "APPROVE" | "AUTHORIZE_PUBLICATION" | "PUBLISH" | "WITHDRAW", permission: "REVIEW" | "APPROVE" | "AUTHORIZE_PUBLICATION" | "PUBLISH") => {
      const mandateId = await requireAuthority(tx, actor.id, permission);
      if (await tx.legalWorkflowEvent.findUnique({ where: { versionId_kind: { versionId: latest.id, kind } } })) throw new AccessError(409, "La decisión ya está registrada.");
      await tx.legalWorkflowEvent.create({ data: { id: randomUUID(), versionId: latest.id, kind, actorId: actor.id, mandateId } });
    };
    if (input.action === "reviewed") {
      if (latest.status !== "IN_REVIEW") throw new AccessError(409, "La versión no está en revisión.");
      await record("REVIEW", "REVIEW");
      await tx.legalVersion.update({ where: { id: latest.id }, data: { reviewerId: actor.id, reviewedAt: new Date() } });
      await audit(tx, actor.id, "review-completed", id, latest.number);
      return { id, number: latest.number };
    }
    if (input.action === "approve") {
      if (latest.status !== "IN_REVIEW" || !latest.reviewerId || !latest.reviewedAt) throw new AccessError(409, "Se requiere una revisión previa de esta versión.");
      if (!await tx.legalWorkflowEvent.findUnique({ where: { versionId_kind: { versionId: latest.id, kind: "REVIEW" } } })) throw new AccessError(409, "Falta la evidencia de revisión.");
      await record("APPROVE", "APPROVE");
      await tx.legalVersion.update({ where: { id: latest.id }, data: { status: "APPROVED", approverId: actor.id, approvedAt: new Date() } });
      await audit(tx, actor.id, "approved", id, latest.number);
      return { id, number: latest.number };
    }
    if (input.action === "authorize") {
      if (latest.status !== "APPROVED") throw new AccessError(409, "Se requiere una versión aprobada.");
      if (!await tx.legalWorkflowEvent.findUnique({ where: { versionId_kind: { versionId: latest.id, kind: "APPROVE" } } })) throw new AccessError(409, "Falta la evidencia de aprobación.");
      await record("AUTHORIZE_PUBLICATION", "AUTHORIZE_PUBLICATION");
      await audit(tx, actor.id, "publication-authorized", id, latest.number);
      return { id, number: latest.number };
    }
    if (input.action === "publish") {
      if (latest.status !== "APPROVED") throw new AccessError(409, "Se requiere una versión aprobada.");
      if (!await tx.legalWorkflowEvent.findUnique({ where: { versionId_kind: { versionId: latest.id, kind: "AUTHORIZE_PUBLICATION" } } })) throw new AccessError(409, "Falta la autorización de publicación.");
      const prior = await tx.legalVersion.findMany({ where: { documentId: id, status: "PUBLISHED", workflowEvents: { some: { kind: "PUBLISH" }, none: { kind: "WITHDRAW" } } }, select: { id: true } });
      if (prior.length) throw new AccessError(409, "Retira la publicación anterior antes de publicar otra versión.");
      await record("PUBLISH", "PUBLISH");
      await tx.legalVersion.update({ where: { id: latest.id }, data: { status: "PUBLISHED", publishedAt: new Date() } });
      await audit(tx, actor.id, "published", id, latest.number);
      return { id, number: latest.number };
    }
    if (input.action === "withdraw") {
      if (latest.status !== "PUBLISHED") throw new AccessError(409, "No hay publicación para retirar.");
      await record("WITHDRAW", "PUBLISH");
      await audit(tx, actor.id, "withdrawn", id, latest.number);
      return { id, number: latest.number };
    }
    if (input.action === "review") {
      if (latest.status !== "DRAFT") throw new AccessError(409, "Solo se envían borradores a revisión.");
      await tx.legalVersion.update({ where: { id: latest.id }, data: { status: "IN_REVIEW" } });
      await audit(tx, actor.id, "review-requested", id, latest.number);
      return { id, number: latest.number };
    }
    if (input.action === "return") {
      if (latest.status !== "IN_REVIEW") throw new AccessError(409, "La versión no está en revisión.");
      await tx.legalVersion.update({ where: { id: latest.id }, data: { status: "ARCHIVED", reviewerId: actor.id, reviewedAt: new Date() } });
      const number = latest.number + 1;
      await tx.legalVersion.create({ data: { id: randomUUID(), documentId: id, number, title: latest.title, content: latest.content, sources: latest.sources, legalNotes: latest.legalNotes, authorId: actor.id } });
      await audit(tx, actor.id, "review-returned", id, number);
      return { id, number };
    }
    if (latest.status !== "DRAFT" && latest.status !== "IN_REVIEW") throw new AccessError(409, "No se puede archivar esta versión.");
    await tx.legalVersion.update({ where: { id: latest.id }, data: { status: "ARCHIVED" } });
    await audit(tx, actor.id, "archived", id, latest.number);
    return { id, number: latest.number };
  });
}
