import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
import { madridToday } from "../src/modules/employment/public-contracts";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada.");
const db = database(), origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());

async function account(role: "admin" | "user", displayName: string) {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: displayName, email, password, role } });
  const response = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(response.status).toBe(200);
  return { user, email, password, cookie: response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ") };
}
const get = (path: string, cookie?: string) => fetch(origin + path, { headers: cookie ? { cookie } : {}, redirect: "manual" });

it("filtra y pagina cuatro informes reales; exporta CSV seguro y audita sin datos exportados", async () => {
  const admin = await account("admin", "Administrador informes prueba");
  const participant = await account("user", "Participante informes prueba");
  const specialName = '=1+1;"valor"\nsegunda línea';
  const userIds = Array.from({ length: 27 }, () => randomUUID());
  await db.user.createMany({ data: userIds.map((id, index) => ({ id, name: index === 0 ? specialName : `Informe usuario ${index}`, email: `report-${index}-${id}@example.test`, role: "user", banned: index === 0 })) });

  const categoryId = randomUUID();
  await db.courseCategory.create({ data: { id: categoryId, name: "Categoría de informes", normalizedName: `categoría-informes-${randomUUID()}`, slug: `categoria-informes-${randomUUID()}` } });
  const publishedId = randomUUID(), completedLessonId = randomUUID();
  await db.course.create({ data: { id: publishedId, slug: `report-published-${randomUUID()}`, title: "Report curso publicado", summary: "Prueba de informes", description: "Fixture", objectives: [], status: "PUBLISHED", categoryId, actorId: admin.user.id, lessons: { create: [{ id: completedLessonId, title: "Lección completada", position: 1 }, { id: randomUUID(), title: "Lección pendiente", position: 2 }] } } });
  await db.course.create({ data: { id: randomUUID(), slug: `report-draft-${randomUUID()}`, title: "Report curso borrador", summary: "Prueba", description: "Fixture", objectives: [], status: "DRAFT", categoryId, actorId: admin.user.id } });
  await db.lessonProgress.create({ data: { id: randomUUID(), userId: participant.user.id, lessonId: completedLessonId, contentRef: `video:${randomUUID()}`, positionMs: 0, intervals: [], completedAt: new Date() } });

  await db.mediaResource.createMany({ data: [
    { id: randomUUID(), title: "Report vídeo disponible", kind: "VIDEO", origin: "LOCAL", status: "READY", mime: "video/mp4", bytes: 4321, durationMs: 1000, width: 640, height: 360 },
    { id: randomUUID(), title: "Report imagen archivada", kind: "IMAGE", origin: "LOCAL", status: "ARCHIVED", mime: "image/webp", bytes: 123, width: 400, height: 300, archivedAt: new Date() },
  ] });

  const today = madridToday(), yesterday = new Date(today.getTime() - 86_400_000), now = new Date();
  const offer = (title: string, status: "DRAFT" | "PUBLISHED" | "ARCHIVED", deadline: Date | null) => ({ id: randomUUID(), title, organization: "Empresa informes", location: "Burgos", mode: "HYBRID" as const, schedule: "FULL_TIME" as const, description: "Fixture", requirements: "Fixture", applicationUrl: "https://jobs.example.test/informes", status, deadline, publishedAt: status === "PUBLISHED" ? now : null, responsibleAdminId: admin.user.id });
  await db.employmentOffer.createMany({ data: [offer("Report oferta vigente", "PUBLISHED", today), offer("Report oferta vencida", "PUBLISHED", yesterday), offer("Report oferta borrador", "DRAFT", null)] });

  expect((await get("/api/admin/informes?type=users&format=csv")).status).toBe(401);
  expect((await get("/api/admin/informes?type=users&format=csv", participant.cookie)).status).toBe(403);
  expect((await get("/api/admin/informes?type=users&role=root&format=csv", admin.cookie)).status).toBe(400);
  expect((await get("/api/admin/informes?type=users&from=2026-10-01&to=2026-09-01&format=csv", admin.cookie)).status).toBe(400);

  const disabledResponse = await get("/api/admin/informes?type=users&role=user&state=disabled&format=csv", admin.cookie);
  expect(disabledResponse.status).toBe(200);
  expect(disabledResponse.headers.get("content-disposition")).toContain("informe-usuarios.csv");
  const disabledCsv = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await disabledResponse.arrayBuffer());
  expect(disabledCsv.startsWith("\uFEFF\"Identificador\";\"Nombre\";\"Correo\";\"Rol\";\"Estado\";")).toBe(true);
  expect(disabledCsv).toContain(`"'=1+1;""valor""\nsegunda línea"`);
  expect(disabledCsv).not.toContain("temporaryUntil");
  expect(disabledCsv).not.toContain("token");
  const todayUtc = new Date().toISOString().slice(0, 10);
  const datedUsers = await (await get(`/api/admin/informes?type=users&role=user&from=${todayUtc}&to=${todayUtc}&format=csv`, admin.cookie)).text();
  expect(datedUsers).toContain("report-26-");

  const paged = await (await get("/admin/informes?type=users&q=report-&page=1", admin.cookie)).text();
  expect(paged).toContain("27 resultados");
  expect(paged.replace(/<!--.*?-->/gs, "").replace(/<[^>]+>/g, " ")).toContain("Página 1 de 2");
  const secondPage = await (await get("/admin/informes?type=users&q=report-&page=2", admin.cookie)).text();
  expect(secondPage.replace(/<!--.*?-->/gs, "").replace(/<[^>]+>/g, " ")).toContain("Página 2 de 2");
  const allUsersCsv = await (await get("/api/admin/informes?type=users&q=report-&format=csv", admin.cookie)).text();
  expect(allUsersCsv).toContain("report-26-");
  expect(allUsersCsv).not.toContain(admin.email);

  const trainingCsv = await (await get("/api/admin/informes?type=training&q=Report+curso+publicado&status=PUBLISHED&format=csv", admin.cookie)).text();
  expect(trainingCsv).toContain("\"Curso\";\"Categoría\";\"Estado\";\"Lecciones\";\"Participantes con progreso\";\"Lecciones finalizadas\"");
  expect(trainingCsv).toContain("\"Report curso publicado\";\"Categoría de informes\";\"Publicada\";\"2\";\"1\";\"1\"");
  expect(trainingCsv).not.toContain("aprobación");
  const mediaCsv = await (await get("/api/admin/informes?type=media&q=Report+vídeo&kind=VIDEO&status=READY&format=csv", admin.cookie)).text();
  expect(mediaCsv).toContain("Report vídeo disponible");
  expect(mediaCsv).toContain("4321");
  expect(mediaCsv).not.toContain("media/");
  const datedMedia = await (await get(`/api/admin/informes?type=media&from=${todayUtc}&to=${todayUtc}&format=csv`, admin.cookie)).text();
  expect(datedMedia).toContain("Report vídeo disponible");
  const employmentCsv = await (await get("/api/admin/informes?type=employment&q=Report+oferta&status=PUBLISHED&vigency=current&format=csv", admin.cookie)).text();
  expect(employmentCsv).toContain("Report oferta vigente");
  expect(employmentCsv).not.toContain("Report oferta vencida");
  expect(employmentCsv).toContain("Vigente");
  expect(employmentCsv).toContain(now.toISOString());
  expect(employmentCsv).toContain(today.toISOString().slice(0, 10));
  const emptyResponse = await get("/api/admin/informes?type=users&q=no-coincide-91f82&format=csv", admin.cookie);
  const emptyCsv = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await emptyResponse.arrayBuffer());
  expect(emptyCsv).toBe("\uFEFF\"Identificador\";\"Nombre\";\"Correo\";\"Rol\";\"Estado\";\"Fecha de registro (UTC)\"\r\n");

  const audits = await db.auditLog.findMany({ where: { event: "reports.exported", actorId: admin.user.id }, select: { metadata: true } });
  expect(audits.length).toBe(8);
  expect(JSON.stringify(audits)).not.toContain("@example.test");
  expect(JSON.stringify(audits)).not.toContain(specialName);
}, 30_000);

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("Chrome descarga un CSV y recorre informes en claro/oscuro y móvil/escritorio", async () => {
  const admin = await account("admin", "Administrador informes prueba");
  const result = spawnSync(process.execPath, ["scripts/test-admin-reports-browser.mjs"], { input: JSON.stringify({ base: origin, email: admin.email, password: admin.password, name: "Administrador informes prueba" }), encoding: "utf8", timeout: 120_000, env: { ...process.env, HECHOS_SCREENSHOTS_DIR: mkdtempSync(join(tmpdir(), "hechos-reports-shots-")) } });
  expect(result.status, result.stderr || result.stdout).toBe(0);
}, 120_000);
