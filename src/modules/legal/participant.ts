import { database } from "@/lib/database";
import { requirePasswordChanged } from "@/modules/auth/access";
import type { LegalAuthorityPermission, LegalWorkflowKind } from "@/generated/prisma/client";

const required = { REVIEW: "REVIEW", APPROVE: "APPROVE", AUTHORIZE_PUBLICATION: "AUTHORIZE_PUBLICATION", PUBLISH: "PUBLISH" } as const;
export async function participantLegalDocuments(headers: Headers) {
  const db = database();
  await requirePasswordChanged(headers, db);
  // Una instalación aún sin las migraciones legales conserva el portal cerrado e informativo.
  const migration = await db.$queryRaw<{ ready: boolean }[]>`SELECT to_regclass('"LegalWorkflowEvent"') IS NOT NULL AS ready`;
  if (!migration[0]?.ready) return { available: false, documents: [] };
  const versions = await db.legalVersion.findMany({
    where: { status: "PUBLISHED", workflowEvents: { some: { kind: "PUBLISH" }, none: { kind: "WITHDRAW" } } },
    select: { id: true, number: true, title: true, content: true, reviewerId: true, reviewedAt: true, approverId: true, approvedAt: true, publishedAt: true,
      document: { select: { type: true } }, workflowEvents: { include: { mandate: { include: { permissions: true } } } } },
    orderBy: { number: "desc" },
  });
  const result = versions.filter(version => {
    const eventFor = (kind: LegalWorkflowKind) => version.workflowEvents.find(event => event.kind === kind);
    const chain = (["REVIEW", "APPROVE", "AUTHORIZE_PUBLICATION", "PUBLISH"] as const).map(kind => eventFor(kind));
    if (chain.some(event => !event) || !version.reviewedAt || !version.approvedAt || !version.publishedAt) return false;
    for (let i = 0; i < chain.length; i++) {
      const event = chain[i]!; const mandate = event.mandate; const at = event.createdAt.getTime();
      if (event.actorId !== mandate.subjectId || mandate.subjectId === mandate.verifierId || mandate.entity !== "ASOCIACIÓN HECHOS"
        || !mandate.sealedAt || mandate.sealedAt.getTime() > at || !mandate.evidenceReference.trim() || mandate.verifiedAt.getTime() > at || mandate.designatedAt > mandate.verifiedAt
        || (mandate.validUntil && mandate.validUntil.getTime() <= at) || (mandate.revokedAt && mandate.revokedAt.getTime() < at)
        || !mandate.permissions.some(p => p.permission === required[event.kind as keyof typeof required] as LegalAuthorityPermission)
        || (i > 0 && chain[i - 1]!.createdAt.getTime() > at)) return false;
    }
    return chain[0]!.actorId === version.reviewerId && chain[1]!.actorId === version.approverId;
  });
  const types = new Set<string>();
  const documents = result.filter(v => { if (types.has(v.document.type)) return false; types.add(v.document.type); return true; })
    .map(v => ({ type: v.document.type, title: v.title, content: v.content, number: v.number, publishedAt: v.publishedAt! }));
  return { available: documents.length > 0, documents };
}
