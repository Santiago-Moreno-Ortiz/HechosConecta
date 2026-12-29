import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Se requiere base aislada.");
const db = database(), origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());
async function account(role: "admin" | "user") {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Persona de prueba", email, password, role } });
  const response = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(response.status).toBe(200);
  return { user, email, password, cookie: response.headers.getSetCookie().map(item => item.split(";")[0]).join("; ") };
}
it("protege la ruta e impide mostrar versiones sin autorización verificable", async () => {
  const admin = await account("admin"), participant = await account("user");
  const path = origin + "/cuenta/privacidad";
  expect((await fetch(path, { redirect: "manual" })).status).toBe(307);
  const empty = await fetch(path, { headers: { cookie: participant.cookie } });
  expect(empty.status).toBe(200);
  expect(await empty.text()).toContain("Los documentos legales de Hechos Conecta aún no están disponibles");
  const doc = await db.legalDocument.create({ data: { id: randomUUID(), type: "ACCESSIBILITY" } });
  const statuses = ["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED"] as const;
  for (const [index, status] of statuses.entries()) await db.legalVersion.create({ data: {
    id: randomUUID(), documentId: doc.id, number: index + 1, title: `PRIVADO-${status}`, content: `CONTENIDO-PRIVADO-${status}`,
    sources: "FUENTE-PRIVADA", legalNotes: "NOTAS-PRIVADAS", authorId: admin.user.id, status,
    ...(status === "APPROVED" || status === "PUBLISHED" ? { approverId: admin.user.id, approvedAt: new Date() } : {}),
    ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
  } });
  for (const cookie of [participant.cookie, admin.cookie]) {
    const response = await fetch(path, { headers: { cookie } });
    expect(response.status).toBe(200);
    const html = await response.text();
    for (const secret of ["PRIVADO-DRAFT", "PRIVADO-IN_REVIEW", "PRIVADO-APPROVED", "PRIVADO-PUBLISHED", "FUENTE-PRIVADA", "NOTAS-PRIVADAS"]) expect(html).not.toContain(secret);
    expect(html).toContain("Los documentos legales de Hechos Conecta aún no están disponibles");
  }
  await db.user.update({ where: { id: participant.user.id }, data: { temporaryUntil: new Date(Date.now() + 300000) } });
  try {
    const restricted = await fetch(path, { headers: { cookie: participant.cookie }, redirect: "manual" });
    expect(restricted.status).toBe(307);
    expect(restricted.headers.get("location")).toBe("/cambiar-contrasena");
  } finally { await db.user.update({ where: { id: participant.user.id }, data: { temporaryUntil: null } }); }
  expect((await fetch(origin + "/api/admin/cumplimiento-legal", { headers: { cookie: participant.cookie } })).status).toBe(403);
  for (const slug of ["aviso-legal", "privacidad", "cookies", "condiciones"]) expect((await fetch(origin + "/legal/" + slug)).status).toBe(404);
}, 30000);

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("presenta privacidad accesible en móvil y escritorio sin duplicar el layout", async () => {
  const participant = await account("user");
  const result = spawnSync(process.execPath, ["scripts/test-privacy-browser.mjs"], { input: JSON.stringify({ base: origin, email: participant.email, password: participant.password }), encoding: "utf8", timeout: 120000, env: process.env });
  expect(result.status, result.stderr || result.stdout).toBe(0);
}, 125000);
