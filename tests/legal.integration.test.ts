import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const dbName = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(dbName) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + dbName) throw new Error("Se requiere base aislada.");
const db = database(), origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());
async function grantFixture(subjectId: string) {
  const verifierId = "legal-fixture-verifier";
  await db.user.upsert({ where: { id: verifierId }, create: { id: verifierId, name: "Verificador ficticio", email: "legal-verifier@example.test", role: "admin" }, update: {} });
  const id = randomUUID();
  await db.legalMandate.create({ data: { id, subjectId, verifierId, entity: "ASOCIACIÓN HECHOS", evidenceReference: "EVIDENCIA FICTICIA AISLADA", designatedAt: new Date(Date.now() - 60000), verifiedAt: new Date(Date.now() - 30000), permissions: { create: ["PREPARE", "REQUEST_REVIEW", "REVIEW"].map(permission => ({ permission: permission as "PREPARE" | "REQUEST_REVIEW" | "REVIEW" })) } } });
  await db.legalMandate.update({ where: { id }, data: { sealedAt: new Date() } });
}
async function account(role: "admin" | "user") {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Cuenta ficticia", email, password, role } });
  if (role === "admin") await grantFixture(user.id);
  const response = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(response.status).toBe(200);
  return response.headers.getSetCookie().map(item => item.split(";")[0]).join("; ");
}
const endpoint = "/api/admin/cumplimiento-legal";
function call(path: string, cookie: string, data?: unknown, requestOrigin = origin) {
  return fetch(origin + path, { method: data === undefined ? "GET" : "POST", headers: { origin: requestOrigin, cookie, "content-type": "application/json" }, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
}
const input = { type: "NOTICE", title: "Borrador ficticio", content: "<script>window.xss=1</script>", sources: "Referencia ficticia", legalNotes: "Pendiente" };
it("protege borradores, preserva versiones, resuelve concurrencia y bloquea publicación", async () => {
  const admin = await account("admin"), otherAdmin = await account("admin"), user = await account("user");
  expect((await call(endpoint, "")).status).toBe(401);
  expect((await call(endpoint, user)).status).toBe(403);
  expect((await call(endpoint, user, input)).status).toBe(403);
  expect((await call(endpoint, admin, input, "https://attacker.example")).status).toBe(403);
  for (const route of ["aviso-legal", "privacidad", "cookies", "condiciones"]) expect((await fetch(origin + "/legal/" + route)).status).toBe(404);
  const empty = await (await call(endpoint, admin)).json();
  expect(empty.counts.documents).toBeGreaterThanOrEqual(0);
  expect(empty.decisions.length).toBeGreaterThan(0);
  const created = await call(endpoint, admin, input);
  expect(created.status).toBe(201);
  const { id } = await created.json();
  expect((await call(endpoint, admin, input)).status).toBe(409);
  const data = { title: "Nueva versión", content: "Texto actualizado", sources: "Fuente", legalNotes: "Pendiente", expectedVersion: 1, expectedStatus: "DRAFT" };
  const concurrent = await Promise.all([call(`${endpoint}/${id}`, admin, data), call(`${endpoint}/${id}`, otherAdmin, data)]);
  expect(concurrent.map(x => x.status).sort()).toEqual([200, 409]);
  expect((await db.legalVersion.findMany({ where: { documentId: id }, orderBy: { number: "asc" } })).map(v => v.content)).toEqual([input.content, data.content]);
  expect((await call(`${endpoint}/${id}/transition`, admin, { expectedVersion: 2, expectedStatus: "DRAFT", action: "review" })).status).toBe(200);
  expect((await call(`${endpoint}/${id}/transition`, admin, { expectedVersion: 2, expectedStatus: "IN_REVIEW", action: "approve" })).status).toBe(403);
  expect((await call(`${endpoint}/${id}/transition`, admin, { expectedVersion: 2, expectedStatus: "IN_REVIEW", action: "publish" })).status).toBe(403);
  expect((await call(`${endpoint}/${id}`, admin, { ...data, expectedVersion: 2, expectedStatus: "IN_REVIEW" })).status).toBe(409);
  expect((await call(`${endpoint}/${id}/transition`, admin, { expectedVersion: 2, expectedStatus: "IN_REVIEW", action: "return" })).status).toBe(200);
  expect(await db.legalVersion.count({ where: { documentId: id } })).toBe(3);
  expect(await db.legalVersion.findUniqueOrThrow({ where: { documentId_number: { documentId: id, number: 2 } } })).toMatchObject({ status: "ARCHIVED", reviewerId: expect.any(String), reviewedAt: expect.any(Date) });
  await expect(db.legalVersion.updateMany({ where: { documentId: id, number: 1 }, data: { content: "alterado" } })).rejects.toThrow();
  await expect(db.legalVersion.deleteMany({ where: { documentId: id } })).rejects.toThrow();
  // Solo en esta base ficticia: insertar una versión cerrada para verificar la barrera de base de datos.
  const fixtureAuthor = await db.user.findFirstOrThrow({ where: { role: "admin" } });
  const closedDocument = await db.legalDocument.create({ data: { id: randomUUID(), type: "COOKIES" } });
  const closedVersion = await db.legalVersion.create({ data: { id: randomUUID(), documentId: closedDocument.id, number: 1, title: "Ejemplo ficticio", content: "Solo prueba", sources: "Test", legalNotes: "Test", authorId: fixtureAuthor.id, approverId: fixtureAuthor.id, approvedAt: new Date(), publishedAt: new Date(), status: "PUBLISHED" } });
  await expect(db.legalVersion.update({ where: { id: closedVersion.id }, data: { status: "ARCHIVED" } })).rejects.toThrow();
  await expect(db.legalVersion.update({ where: { id: closedVersion.id }, data: { content: "alterado" } })).rejects.toThrow();
  const audit = await db.auditLog.findMany({ where: { event: { startsWith: "legal." }, metadata: { path: ["documentId"], equals: id } } });
  expect(audit.length).toBe(4);
  const overview = await (await call(endpoint, admin)).json();
  expect(overview.events.filter((event: { event: string }) => event.event.startsWith("legal.")).length).toBeGreaterThanOrEqual(4);
  expect(JSON.stringify(audit)).not.toContain("<script>");
  const page = await fetch(origin + "/admin/cumplimiento-legal", { headers: { cookie: user }, redirect: "manual" });
  expect(page.status).toBe(307);
}, 30000);

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("muestra una vista previa segura y accesible en navegador", async () => {
  const { spawnSync } = await import("node:child_process");
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Administración ficticia", email, password, role: "admin" } });
  await grantFixture(user.id);
  const result = spawnSync(process.execPath, ["scripts/test-legal-browser.mjs"], { input: JSON.stringify({ base: origin, email, password }), encoding: "utf8", timeout: 120000 });
  expect(result.status, result.stderr || result.stdout).toBe(0);
}, 125000);

it("archiva sin borrar y permite una nueva versión sobre el historial", async () => {
  const admin = await account("admin");
  const created = await call(endpoint, admin, { ...input, type: "TERMS", title: "Condiciones de prueba" });
  expect(created.status).toBe(201);
  const { id } = await created.json();
  expect((await call(`${endpoint}/${id}/transition`, admin, { expectedVersion: 1, expectedStatus: "DRAFT", action: "archive" })).status).toBe(200);
  const edit = { title: "Condiciones revisadas", content: "Texto", sources: "Fuente", legalNotes: "Pendiente", expectedVersion: 1 };
  expect((await call(`${endpoint}/${id}`, admin, { ...edit, expectedStatus: "DRAFT" })).status).toBe(409);
  expect((await call(`${endpoint}/${id}`, admin, { ...edit, expectedStatus: "ARCHIVED" })).status).toBe(200);
  const versions = await db.legalVersion.findMany({ where: { documentId: id }, orderBy: { number: "asc" } });
  expect(versions.map(v => v.status)).toEqual(["ARCHIVED", "DRAFT"]);
  expect(versions.map(v => v.number)).toEqual([1, 2]);
});
