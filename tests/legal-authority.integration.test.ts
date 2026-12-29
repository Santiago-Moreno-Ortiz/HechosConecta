import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name || new URL(process.env.DATABASE_URL ?? "").port !== "55432") throw new Error("Se requiere base aislada.");
const db = database(), origin = process.env.BETTER_AUTH_URL!, endpoint = "/api/admin/cumplimiento-legal";
afterAll(() => db.$disconnect());
async function account(role: "admin" | "user") {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Persona ficticia", email, password, role } });
  const r = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, connection: "close", "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(r.status).toBe(200);
  return { id: user.id, cookie: r.headers.getSetCookie().map(item => item.split(";")[0]).join("; "), email, password };
}
function call(path: string, cookie: string, body: unknown) {
  return fetch(origin + endpoint + path, { method: "POST", headers: { origin, cookie, connection: "close", "content-type": "application/json" }, body: JSON.stringify(body) });
}
function mandate(subjectId: string, permissions: string[], validUntil: string | null = null) {
  return { subjectId, evidenceReference: "EXPEDIENTE-FICTICIO-2026", designatedAt: "2026-01-01T00:00:00.000Z", verifiedAt: new Date(Date.now() - 1000).toISOString(), validUntil, permissions, externalVerification: "VERIFICADA_POR_ASOCIACION_HECHOS" };
}
function bootstrap(verifier: { email: string; password: string }, value: unknown, enabled: boolean) {
  return spawnSync("node_modules/.bin/tsx", ["scripts/legal-bootstrap.ts", "--confirmar-verificacion-externa"], { input: JSON.stringify({ verifierEmail: verifier.email, verifierPassword: verifier.password, mandate: value }), encoding: "utf8", env: { ...process.env, HECHOS_LEGAL_BOOTSTRAP: enabled ? "enabled" : "" } });
}
const transition = (id: string, cookie: string, version: number, status: string, action: string) => call(`/${id}/transition`, cookie, { expectedVersion: version, expectedStatus: status, action });
it("autoriza, publica y retira únicamente mediante evidencia ficticia y facultades vigentes", async () => {
  const verifier = await account("admin"), manager = await account("admin"), lawyer = await account("admin"), publisher = await account("admin"), unauthorized = await account("admin"), participant = await account("user");
  expect(bootstrap(verifier, mandate(manager.id, ["MANAGE_AUTHORIZATIONS"]), false).status).not.toBe(0);
  expect(bootstrap({ ...verifier, password: randomBytes(24).toString("base64url") }, mandate(manager.id, ["MANAGE_AUTHORIZATIONS"]), true).status).not.toBe(0);
  expect(bootstrap(verifier, mandate(verifier.id, ["MANAGE_AUTHORIZATIONS"]), true).status).not.toBe(0);
  expect(bootstrap(verifier, { ...mandate(manager.id, ["MANAGE_AUTHORIZATIONS"]), evidenceReference: "" }, true).status).not.toBe(0);
  const boot = bootstrap(verifier, mandate(manager.id, ["MANAGE_AUTHORIZATIONS"]), true);
  expect(boot.status, boot.stderr).toBe(0);
  expect(bootstrap(verifier, mandate(unauthorized.id, ["PUBLISH"]), true).status).not.toBe(0);
  expect((await call("/designaciones", unauthorized.cookie, mandate(unauthorized.id, ["PUBLISH"]))).status).toBe(403);
  expect((await call("/designaciones", manager.cookie, mandate(manager.id, ["PUBLISH"]))).status).toBe(403);
  expect((await call("/designaciones", manager.cookie, { ...mandate(lawyer.id, ["APPROVE"]), externalVerification: "NO" })).status).toBe(400);
  expect((await call("/designaciones", manager.cookie, { ...mandate(lawyer.id, ["APPROVE"]), evidenceReference: "" })).status).toBe(400);
  expect((await call("", unauthorized.cookie, { type: "INTELLECTUAL_PROPERTY", title: "Prueba", content: "prueba", sources: "", legalNotes: "" })).status).toBe(403);
  expect((await call("/designaciones", manager.cookie, mandate(unauthorized.id, ["PREPARE", "REQUEST_REVIEW"]))).status).toBe(201);
  const reviewGrant = await call("/designaciones", manager.cookie, mandate(lawyer.id, ["REVIEW", "APPROVE", "AUTHORIZE_PUBLICATION"]));
  expect(reviewGrant.status).toBe(201);
  const { id: legalMandate } = await reviewGrant.json();
  const pubGrant = await call("/designaciones", manager.cookie, mandate(publisher.id, ["PUBLISH"]));
  expect(pubGrant.status).toBe(201);
  const { id: publisherMandate } = await pubGrant.json();
  const expiring = await call("/designaciones", manager.cookie, mandate(unauthorized.id, ["REVIEW"], new Date(Date.now() + 1500).toISOString()));
  expect(expiring.status).toBe(201);
  await expect(db.legalMandatePermission.create({ data: { mandateId: publisherMandate, permission: "APPROVE" } })).rejects.toThrow();
  const made = await call("", unauthorized.cookie, { type: "INTELLECTUAL_PROPERTY", title: "Política ficticia", content: "CONTENIDO PUBLICADO <script>window.xss=1</script>", sources: "fuente ficticia", legalNotes: "solo pruebas" });
  expect(made.status).toBe(201);
  const { id } = await made.json();
  const html = () => fetch(origin + "/cuenta/privacidad", { headers: { cookie: participant.cookie, connection: "close" } }).then(r => r.text());
  expect(await html()).not.toContain("CONTENIDO PUBLICADO");
  expect((await transition(id, unauthorized.cookie, 1, "DRAFT", "review")).status).toBe(200);
  await new Promise(resolve => setTimeout(resolve, 1700));
  expect((await transition(id, unauthorized.cookie, 1, "IN_REVIEW", "reviewed")).status).toBe(403);
  expect((await transition(id, publisher.cookie, 1, "IN_REVIEW", "approve")).status).toBe(403);
  expect((await transition(id, publisher.cookie, 1, "IN_REVIEW", "publish")).status).toBe(409);
  await db.user.update({ where: { id: lawyer.id }, data: { banned: true } });
  expect((await transition(id, lawyer.cookie, 1, "IN_REVIEW", "reviewed")).status).toBe(403);
  await db.user.update({ where: { id: lawyer.id }, data: { banned: false } });
  expect((await transition(id, lawyer.cookie, 1, "IN_REVIEW", "reviewed")).status).toBe(200);
  expect((await transition(id, lawyer.cookie, 1, "IN_REVIEW", "approve")).status).toBe(200);
  const version = await db.legalVersion.findUniqueOrThrow({ where: { documentId_number: { documentId: id, number: 1 } } });
  await expect(db.legalVersion.update({ where: { id: version.id }, data: { content: "alterado" } })).rejects.toThrow();
  expect((await transition(id, publisher.cookie, 1, "APPROVED", "publish")).status).toBe(409);
  expect((await transition(id, lawyer.cookie, 1, "APPROVED", "authorize")).status).toBe(200);
  const concurrent = await Promise.all([transition(id, publisher.cookie, 1, "APPROVED", "publish"), transition(id, publisher.cookie, 1, "APPROVED", "publish")]);
  expect(concurrent.map(r => r.status).sort()).toEqual([200, 409]);
  const published = await html();
  expect(published).toContain("CONTENIDO PUBLICADO");
  expect(published).not.toContain("<script>window.xss=1</script>");
  if (process.env.HECHOS_VISUAL_TEST === "1") {
    const browser = spawnSync(process.execPath, ["scripts/test-legal-authority-browser.mjs"], { input: JSON.stringify({ base: origin, participant, manager }), encoding: "utf8", timeout: 120000, env: process.env });
    expect(browser.status, browser.stderr || browser.stdout).toBe(0);
  }
  expect((await call(`/designaciones/${legalMandate}/revocar`, manager.cookie, {})).status).toBe(200);
  expect(await html()).toContain("CONTENIDO PUBLICADO");
  const edited = await call(`/${id}`, unauthorized.cookie, { title: "Nueva versión ficticia", content: "BORRADOR PRIVADO NUEVO", sources: "prueba", legalNotes: "prueba", expectedVersion: 1, expectedStatus: "PUBLISHED" });
  expect(edited.status).toBe(200);
  expect((await transition(id, publisher.cookie, 2, "DRAFT", "publish")).status).toBe(409);
  expect(await html()).not.toContain("BORRADOR PRIVADO NUEVO");
  expect((await transition(id, lawyer.cookie, 1, "PUBLISHED", "withdraw")).status).toBe(403);
  const audit = await db.auditLog.findMany({ where: { event: { startsWith: "legal." }, metadata: { path: ["documentId"], equals: id } } });
  expect(audit.map(x => x.event)).toEqual(expect.arrayContaining(["legal.review-requested", "legal.review-completed", "legal.approved", "legal.publication-authorized", "legal.published"]));
  expect(JSON.stringify(audit)).not.toContain("CONTENIDO PUBLICADO");
  expect((await transition(id, publisher.cookie, 1, "PUBLISHED", "withdraw")).status).toBe(200);
  expect(await html()).not.toContain("CONTENIDO PUBLICADO");
  expect((await call("/designaciones", manager.cookie, mandate(lawyer.id, ["REVIEW", "APPROVE", "AUTHORIZE_PUBLICATION"]))).status).toBe(201);
  expect((await transition(id, unauthorized.cookie, 2, "DRAFT", "review")).status).toBe(200);
  expect((await transition(id, lawyer.cookie, 2, "IN_REVIEW", "reviewed")).status).toBe(200);
  expect((await transition(id, lawyer.cookie, 2, "IN_REVIEW", "approve")).status).toBe(200);
  expect((await transition(id, lawyer.cookie, 2, "APPROVED", "authorize")).status).toBe(200);
  expect((await transition(id, publisher.cookie, 2, "APPROVED", "publish")).status).toBe(200);
  expect((await call(`/designaciones/${publisherMandate}/revocar`, manager.cookie, {})).status).toBe(200);
  expect(await html()).toContain("BORRADOR PRIVADO NUEVO");
  expect((await transition(id, publisher.cookie, 2, "PUBLISHED", "withdraw")).status).toBe(403);
  const mandateAudit = await db.auditLog.findMany({ where: { event: { in: ["legal.mandate-verified", "legal.mandate-revoked"] } } });
  expect(mandateAudit.filter(event => event.event === "legal.mandate-verified").length).toBeGreaterThanOrEqual(5);
  expect(mandateAudit.filter(event => event.event === "legal.mandate-revoked").length).toBe(2);
  expect(JSON.stringify(mandateAudit)).not.toContain("EXPEDIENTE-FICTICIO-2026");
  // Solo esta base ficticia: provoca un error de consulta y restaura el nombre en todos los casos.
  await db.$executeRaw`ALTER TABLE "LegalMandate" RENAME TO "LegalMandate_test_unavailable"`;
  try {
    const failed = await fetch(origin + "/cuenta/privacidad", { headers: { cookie: participant.cookie, connection: "close" } });
    const body = await failed.text();
    expect(body).not.toContain("LegalMandate_test_unavailable");
    expect(body).not.toContain("EXPEDIENTE-FICTICIO-2026");
    if (process.env.HECHOS_VISUAL_TEST === "1") {
      const errorBrowser = spawnSync(process.execPath, ["scripts/test-privacy-error-browser.mjs"], { input: JSON.stringify({ base: origin, participant }), encoding: "utf8", timeout: 60000, env: process.env });
      expect(errorBrowser.status, errorBrowser.stderr || errorBrowser.stdout).toBe(0);
    }
  } finally { await db.$executeRaw`ALTER TABLE "LegalMandate_test_unavailable" RENAME TO "LegalMandate"`; }
}, 150000);
