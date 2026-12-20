import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
import { madridToday } from "../src/modules/employment/public-contracts";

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

it("muestra solo ofertas públicas vigentes, protege el detalle y filtra desde PostgreSQL", async () => {
  const admin = await account("admin"), participant = await account("user", "Participante de empleo");
  const today = madridToday(), tomorrow = new Date(today.getTime() + 86_400_000), yesterday = new Date(today.getTime() - 86_400_000);
  const futureId = randomUUID(), noDeadlineId = randomUUID(), expiredId = randomUUID(), draftId = randomUUID(), archivedId = randomUUID();
  const base = {
    organization: "Fundación Puentes", location: "Burgos", mode: "REMOTE" as const, schedule: "PART_TIME" as const,
    contractType: "Indefinido", description: "Acompañamiento educativo completo.", requirements: "Experiencia de atención.",
    benefits: "Formación continua.", applicationUrl: "https://jobs.example.test/educadora", responsibleAdminId: admin.id,
  };
  await db.employmentOffer.createMany({ data: [
    { ...base, id: futureId, title: "Educadora de ruta", deadline: tomorrow, status: "PUBLISHED", publishedAt: new Date() },
    { ...base, id: noDeadlineId, title: "Orientadora de comunidad", location: "Aranda de Duero", deadline: null, status: "PUBLISHED", publishedAt: new Date(Date.now() - 60_000) },
    { ...base, id: expiredId, title: "Oferta vencida", deadline: yesterday, status: "PUBLISHED", publishedAt: new Date() },
    { ...base, id: draftId, title: "Oferta borrador", deadline: tomorrow, status: "DRAFT", publishedAt: null },
    { ...base, id: archivedId, title: "Oferta archivada", deadline: tomorrow, status: "ARCHIVED", publishedAt: new Date() },
    ...Array.from({ length: 13 }, (_, index) => ({ ...base, id: randomUUID(), title: `Oportunidad listado ${String(index).padStart(2, "0")}`, deadline: null, status: "PUBLISHED" as const, publishedAt: new Date(Date.now() + index * 1000) })),
  ] });

  expect((await call("/empleo", "")).status).toBe(307);
  await db.user.update({ where: { id: participant.id }, data: { temporaryUntil: new Date(Date.now() + 300_000) } });
  try { expect((await call("/empleo", participant.cookie)).headers.get("location")).toBe("/cambiar-contrasena"); }
  finally { await db.user.update({ where: { id: participant.id }, data: { temporaryUntil: null } }); }
  const catalog = await call("/empleo", participant.cookie);
  expect(catalog.status).toBe(200);
  const html = await catalog.text();
  expect(html).not.toContain("Oferta vencida"); expect(html).not.toContain("Oferta borrador"); expect(html).not.toContain("Oferta archivada");
  const visiblePublished = await (await call("/empleo?q=Educadora%20de%20ruta", participant.cookie)).text();
  expect(visiblePublished).toContain("Educadora de ruta");
  expect((await (await call("/empleo?q=Orientadora%20de%20comunidad", participant.cookie)).text())).toContain("Orientadora de comunidad");
  expect((await call("/empleo?q=Puentes", participant.cookie)).status).toBe(200);
  const organizationSearch = await (await call("/empleo?q=Puentes&pagina=2", participant.cookie)).text();
  expect(organizationSearch).toContain("Educadora de ruta"); expect(organizationSearch).toContain("Oportunidad listado 00");
  const locationSearch = await (await call("/empleo?q=Aranda%20de%20Duero", participant.cookie)).text();
  expect(locationSearch).toContain("Orientadora de comunidad");
  const filtered = await (await call("/empleo?modalidad=REMOTE&jornada=PART_TIME&orden=antiguas", participant.cookie)).text();
  expect(filtered).toContain("Educadora de ruta");
  const pageTwo = await (await call("/empleo?q=Oportunidad%20listado&pagina=2&orden=antiguas", participant.cookie)).text();
  expect(pageTwo).toContain("Oportunidad listado 12"); expect(pageTwo).not.toContain("Oportunidad listado 00");
  const empty = await (await call("/empleo?q=No%20existe%20esta%20vacante", participant.cookie)).text();
  expect(empty).toContain("No hay ofertas disponibles");

  const detail = await call(`/empleo/${futureId}`, participant.cookie);
  expect(detail.status).toBe(200);
  const detailHtml = await detail.text();
  for (const text of ["Fundación Puentes", "Burgos", "Indefinido", "Descripción", "Requisitos", "Beneficios", "Experiencia de atención", "Formación continua", "jobs.example.test/educadora", "rel=\"noopener noreferrer\"", "no-referrer", "No enviaremos tus datos personales"]) expect(detailHtml).toContain(text);
  for (const id of [expiredId, draftId, archivedId, randomUUID(), "not-a-uuid"]) {
    const response = await call(`/empleo/${id}`, participant.cookie);
    const inaccessibleHtml = await response.text();
    expect(inaccessibleHtml, `no debe mostrar controles de postulación para ${id}`).not.toContain("Postularme");
    expect(inaccessibleHtml).not.toContain("jobs.example.test/educadora");
  }
  expect(detailHtml).not.toContain("responsibleAdminId");
});

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("Chrome completa la gestión responsive de oferta, temas y axe", async () => {
  const admin = await account("admin", "Administración Empleo Chrome"), participant = await account("user", "Participante Empleo Chrome");
  const result = spawnSync(process.execPath, ["scripts/test-employment-browser.mjs"], {
    input: JSON.stringify({ base: origin, email: admin.email, password: admin.password, participantEmail: participant.email, participantPassword: participant.password }), encoding: "utf8", timeout: 120_000,
    env: { ...process.env, HECHOS_SCREENSHOTS_DIR: mkdtempSync(join(tmpdir(), "hechos-employment-shots-")) },
  });
  expect(result.status, result.stderr || result.stdout).toBe(0);
}, 120_000);

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("Chrome recorre Empleo participante, búsqueda, detalle y postulación externa", async () => {
  const admin = await account("admin", "Administrador catálogo ficticio"), participant = await account("user", "Participante catálogo ficticio");
  const offerId = randomUUID();
  await db.employmentOffer.create({ data: { ...input("Educadora visual Chrome"), id: offerId, mode: "REMOTE", schedule: "PART_TIME", status: "PUBLISHED", publishedAt: new Date(), responsibleAdminId: admin.id } });
  const result = spawnSync(process.execPath, ["scripts/test-employment-public-browser.mjs"], {
    input: JSON.stringify({ base: origin, email: participant.email, password: participant.password, offerId }), encoding: "utf8", timeout: 120_000,
    env: { ...process.env, HECHOS_SCREENSHOTS_DIR: mkdtempSync(join(tmpdir(), "hechos-employment-public-shots-")) },
  });
  expect(result.status, result.stderr || result.stdout).toBe(0);
}, 120_000);
