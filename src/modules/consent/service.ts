import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { database } from "../../lib/database";
import { requirePasswordChanged } from "../auth/access";
import { AccessError } from "../auth/policy";

import { choiceInput } from "./contracts";
type Choice = z.infer<typeof choiceInput>;

// Ninguna finalidad real está aprobada. La única excepción es una prueba sin terceros,
// activada exclusivamente en una base ficticia del servidor dedicado de integración.
function permittedPurposeIds(): string[] {
  try {
    const url = new URL(process.env.DATABASE_URL ?? "");
    const name = process.env.AUTH_TEST_DB ?? "";
    if (process.env.HECHOS_CONSENT_TEST === "1" && url.protocol === "postgresql:" && url.hostname === "127.0.0.1" && url.port === "55432" && /^hechos_test_[0-9a-f]{16}$/.test(name) && url.pathname === `/${name}` && !url.search && !url.hash) return ["integration_fixture"];
  } catch { /* configuración ausente: denegar */ }
  return [];
}
export function consentTestFixtureAvailable() { return permittedPurposeIds().includes("integration_fixture"); }

export async function listConsents(headers: Headers) {
  const db = database();
  const user = await requirePasswordChanged(headers, db);
  const permitted = permittedPurposeIds();
  // No consultar tablas inexistentes en instalaciones aún sin migrar ni exponer borradores.
  if (!permitted.length) return [];
  const purposes = await db.consentPurpose.findMany({ where: { id: { in: permitted } }, include: { notices: { orderBy: { version: "desc" } }, events: { where: { userId: user.id }, orderBy: { revision: "desc" } } }, orderBy: { id: "asc" } });
  return purposes.flatMap(purpose => {
    const latest = purpose.events[0];
    const current = purpose.notices.find(n => n.version === purpose.currentVersion && n.approvedAt && n.approvedAt <= new Date());
    const notice = current ?? (latest ? purpose.notices.find(n => n.id === latest.noticeId) : undefined);
    // Conservar la posibilidad de retirar un otorgamiento anterior aunque se deshabilite.
    if (!notice || (!purpose.enabled && !latest)) return [];
    return [{ id: purpose.id, enabled: Boolean(purpose.enabled && current), noticeVersion: notice.version, title: notice.title, description: notice.description, consequences: notice.consequences,
      revision: latest?.revision ?? 0, granted: Boolean(purpose.enabled && current && latest?.action === "GRANT" && latest.noticeId === current.id),
      withdrawable: latest?.action === "GRANT", history: purpose.events.map(event => ({ id: event.id, action: event.action, revision: event.revision, date: event.createdAt, noticeVersion: purpose.notices.find(n => n.id === event.noticeId)?.version ?? null })) }];
  });
}
export async function recordChoice(headers: Headers, input: Choice) {
  if (!permittedPurposeIds().includes(input.purposeId)) throw new AccessError(404, "Finalidad no disponible.");
  return database().$transaction(async tx => {
    const user = await requirePasswordChanged(headers, tx, true);
    await tx.$queryRaw`SELECT id FROM "ConsentPurpose" WHERE id = ${input.purposeId} FOR UPDATE`;
    const purpose = await tx.consentPurpose.findUnique({ where: { id: input.purposeId }, include: { notices: true } });
    if (!purpose) throw new AccessError(404, "Finalidad no disponible.");
    const latest = await tx.consentEvent.findFirst({ where: { userId: user.id, purposeId: purpose.id }, orderBy: { revision: "desc" } });
    if ((latest?.revision ?? 0) !== input.expectedRevision) throw new AccessError(409, "La elección ha cambiado. Recarga antes de continuar.");
    const current = purpose.notices.find(n => n.version === purpose.currentVersion && n.approvedAt && n.approvedAt <= new Date());
    const notice = current ?? (latest ? purpose.notices.find(n => n.id === latest.noticeId) : undefined);
    if (!notice || input.noticeVersion !== notice.version) throw new AccessError(409, "La información ha cambiado. Revísala antes de continuar.");
    if (input.action === "GRANT" && (!purpose.enabled || !current)) throw new AccessError(403, "La finalidad no está habilitada.");
    if (input.action === "WITHDRAW" && latest?.action !== "GRANT") return { revision: latest?.revision ?? 0, changed: false };
    if (input.action === "GRANT" && latest?.action === "GRANT" && latest.noticeId === notice.id) return { revision: latest.revision, changed: false };
    const revision = (latest?.revision ?? 0) + 1;
    const event = await tx.consentEvent.create({ data: { id: randomUUID(), userId: user.id, purposeId: purpose.id,
      noticeId: notice.id, relatedGrantId: input.action === "WITHDRAW" ? latest?.id : undefined, action: input.action, revision } });
    await tx.auditLog.create({ data: { actorId: user.id, subjectId: user.id, event: "consent." + input.action.toLowerCase(), result: "ok", metadata: { purposeId: purpose.id, consentEventId: event.id, revision } } });
    return { revision, changed: true };
  });
}
export async function mayProcessOptional(headers: Headers, purposeId: string) {
  const entry = (await listConsents(headers)).find(item => item.id === purposeId);
  return entry?.granted === true;
}
