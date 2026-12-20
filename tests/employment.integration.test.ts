import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada.");
const db = database(), origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());

async function account(role: "admin" | "user", name = "Oferta de prueba") {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name, email, password, role } });
  const response = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(response.status).toBe(200);
  return { id: user.id, email, password, cookie: response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ") };
}
function call(path: string, cookie: string, body?: unknown, extra: Record<string, string> = {}) {
  return fetch(origin + path, { method: body === undefined ? "GET" : "POST", headers: { origin, cookie, "content-type": "application/json", ...extra }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), redirect: "manual" });
}
function input(title = "Orientador comunitario") {
  return { title, organization: "Asociación ficticia", location: "Burgos", mode: "HYBRID", schedule: "FULL_TIME", contractType: null,
    description: "Acompañamiento y orientación.", requirements: "Experiencia de atención.", benefits: null,
    applicationUrl: "https://jobs.example.test/apply", deadline: null };
}

it("recorre creación, edición, filtros, publicación, retirada y archivo con auditoría y permisos", async () => {
  const admin = await account("admin"), participant = await account("user");
  const endpoint = "/api/admin/empleo";
  expect((await call(endpoint, "")).status).toBe(401);
  expect((await call(endpoint, participant.cookie)).status).toBe(403);
  await db.user.update({ where: { id: admin.id }, data: { temporaryUntil: new Date(Date.now() + 300_000) } });
  try { expect((await call(endpoint, admin.cookie)).status).toBe(403); }
  finally { await db.user.update({ where: { id: admin.id }, data: { temporaryUntil: null } }); }
  expect((await call(endpoint, admin.cookie, input(), { origin: "https://attacker.example" })).status).toBe(403);
  for (const url of ["http://jobs.example.test", "javascript:alert(1)", "https://a:b@jobs.example.test", "https://jobs.example.test/<script>"]) {
    expect((await call(endpoint, admin.cookie, { ...input(), applicationUrl: url })).status).toBe(400);
  }
  const created = await call(endpoint, admin.cookie, input("Orientador de prueba"));
  expect(created.status).toBe(201);
  const offer = await created.json();
  expect(offer).toMatchObject({ title: "Orientador de prueba", status: "DRAFT", contractType: null, benefits: null, deadline: null, responsibleAdmin: { id: admin.id } });
  expect(await db.employmentOffer.findUnique({ where: { id: offer.id } })).toMatchObject({ status: "DRAFT", responsibleAdminId: admin.id });
  expect((await call(endpoint + "/" + offer.id, participant.cookie)).status).toBe(403);
  expect((await call(endpoint + "/" + offer.id, admin.cookie)).status).toBe(200);
  const edited = await call(endpoint + "/" + offer.id, admin.cookie, input("Orientador editado"));
  expect((await edited.json()).title).toBe("Orientador editado");
  const filtered = await (await call(endpoint + "?q=editado&status=DRAFT&page=1&size=20", admin.cookie)).json();
  expect(filtered).toMatchObject({ total: 1, page: 1, rows: [{ id: offer.id, title: "Orientador editado" }] });
  const published = await call(endpoint + "/" + offer.id + "/publish", admin.cookie, {});
  expect(published.status).toBe(200);
  expect((await published.json()).status).toBe("PUBLISHED");
  expect(await db.employmentOffer.findUnique({ where: { id: offer.id } })).toMatchObject({ status: "PUBLISHED", publishedAt: expect.any(Date) });
  expect((await call(endpoint + "/" + offer.id, admin.cookie, input("Editada ya publicada"))).status).toBe(200);
  expect((await call(endpoint + "/" + offer.id + "/publish", admin.cookie, {})).status).toBe(409);
  expect((await call(endpoint + "/" + offer.id + "/withdraw", admin.cookie, {})).status).toBe(200);
  expect(await db.employmentOffer.findUnique({ where: { id: offer.id } })).toMatchObject({ status: "DRAFT", publishedAt: null });
  expect((await call(endpoint + "/" + offer.id + "/publish", admin.cookie, {})).status).toBe(200);
  expect((await call(endpoint + "/" + offer.id + "/archive", admin.cookie, {})).status).toBe(200);
  expect((await call(endpoint + "/" + offer.id, admin.cookie, input())).status).toBe(409);
  expect((await call(endpoint + "/" + offer.id + "/publish", admin.cookie, {})).status).toBe(409);
  expect(await db.employmentOffer.findUnique({ where: { id: offer.id } })).toMatchObject({ status: "ARCHIVED", archivedAt: expect.any(Date) });
  expect(await db.auditLog.count({ where: { actorId: admin.id, event: { startsWith: "employment.offer-" }, metadata: { path: ["offerId"], equals: offer.id } } })).toBe(7);
}, 30_000);

it("serializa cambios simultáneos de estado sin duplicar transiciones", async () => {
  const admin = await account("admin"), created = await call("/api/admin/empleo", admin.cookie, input("Oferta concurrente"));
  const offer = await created.json();
  const outcomes = await Promise.all([
    call(`/api/admin/empleo/${offer.id}/publish`, admin.cookie, {}),
    call(`/api/admin/empleo/${offer.id}/publish`, admin.cookie, {}),
  ]);
  expect(outcomes.map(response => response.status).sort()).toEqual([200, 409]);
  expect(await db.employmentOffer.count({ where: { id: offer.id, status: "PUBLISHED" } })).toBe(1);
});

it("filtra, ordena y pagina ofertas desde PostgreSQL", async () => {
  const admin = await account("admin");
  await db.employmentOffer.createMany({ data: Array.from({ length: 21 }, (_, index) => ({
    id: randomUUID(), title: `Paginar empleo ${String(index).padStart(2, "0")}`, organization: "Organización ficticia",
    location: "Burgos", mode: "REMOTE" as const, schedule: "PART_TIME" as const,
    description: "Descripción", requirements: "Requisitos", applicationUrl: "https://jobs.example.test/paginar",
    status: "DRAFT" as const, responsibleAdminId: admin.id,
  })) });
  const result = await (await call("/api/admin/empleo?q=Paginar%20empleo&mode=REMOTE&schedule=PART_TIME&sort=title&dir=asc&page=2&size=20", admin.cookie)).json();
  expect(result).toMatchObject({ total: 21, pages: 2, page: 2, rows: [{ title: "Paginar empleo 20", mode: "REMOTE", schedule: "PART_TIME" }] });
});

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("Chrome completa la gestión responsive de oferta, temas y axe", async () => {
  const admin = await account("admin", "Administración Empleo Chrome");
  const result = spawnSync(process.execPath, ["scripts/test-employment-browser.mjs"], {
    input: JSON.stringify({ base: origin, email: admin.email, password: admin.password }), encoding: "utf8", timeout: 120_000,
    env: { ...process.env, HECHOS_SCREENSHOTS_DIR: mkdtempSync(join(tmpdir(), "hechos-employment-shots-")) },
  });
  expect(result.status, result.stderr || result.stdout).toBe(0);
});
