import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada.");
const db = database(), origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());
async function account(role: "admin" | "user") {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "MVP ficticio", email, password, role } });
  const r = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(r.status).toBe(200); return { id: user.id, cookie: r.headers.getSetCookie().map(c => c.split(";")[0]).join("; ") };
}
function call(path: string, cookie: string, body?: unknown) {
  return fetch(origin + path, { method: body === undefined ? "GET" : "POST", headers: { origin, cookie, "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), redirect: "manual" });
}
it("guarda, previsualiza, publica, modifica y elimina enlaces HTTPS con autorización y auditoría", async () => {
  const admin = await account("admin"), user = await account("user");
  const input = { title: "Curso MVP ficticio", slug: `mvp-${randomUUID()}`, summary: "Resumen", description: "Descripción", objectives: [], categoryId: null, coverId: null };
  const create = await call("/api/admin/formacion/cursos", admin.cookie, input); expect(create.status).toBe(200); const course = await create.json();
  const base = `/api/admin/formacion/cursos/${course.id}`;
  expect((await call(base, admin.cookie, { ...input, title: "Curso MVP editado" })).status).toBe(200);
  const videoId = randomUUID();
  await db.mediaResource.create({ data: { id: videoId, title: "Externo ficticio", kind: "VIDEO", origin: "EXTERNAL", provider: "YOUTUBE", externalId: "dQw4w9WgXcQ", status: "READY" } });
  const lessonInput = { title: "Lección MVP", description: null, videoId, documentIds: [], externalQuestionnaireUrl: "https://questionnaire.example.test/uno", externalQuestionnaireLabel: "Mi cuestionario" };
  expect((await call(base + "/lecciones", user.cookie, lessonInput)).status).toBe(403);
  expect((await call(base + "/lecciones", "", lessonInput)).status).toBe(401);
  for (const url of ["javascript:alert(1)", "http://example.test", `https://${randomBytes(10).toString("hex")}:${randomBytes(10).toString("hex")}@example.test`, "https://example.test/<iframe>"]) {
    expect((await call(base + "/lecciones", admin.cookie, { ...lessonInput, externalQuestionnaireUrl: url })).status).toBe(400);
  }
  const created = await call(base + "/lecciones", admin.cookie, lessonInput); expect(created.status).toBe(200); const lesson = await created.json();
  const edit = base + "/lecciones/" + lesson.id;
  expect(await db.lesson.findUnique({ where: { id: lesson.id } })).toMatchObject({ externalQuestionnaireUrl: lessonInput.externalQuestionnaireUrl, externalQuestionnaireLabel: "Mi cuestionario" });
  expect(await (await call(`/admin/formacion/${course.id}`, admin.cookie)).text()).toContain("Mi cuestionario");
  expect((await call(base + "/publish", admin.cookie, {})).status).toBe(422);
  // Representa exclusivamente un curso histórico en esta base aislada.
  await db.course.update({ where: { id: course.id }, data: { status: "PUBLISHED", publishedAt: new Date() } });
  const page = await call(`/formacion/${course.slug}`, user.cookie); expect(page.status).toBe(200); const html = await page.text();
  expect(html).toContain("Cuestionario final"); expect(html).toContain(lessonInput.externalQuestionnaireUrl); expect(html).toContain('rel="noopener noreferrer"');
  expect((await call(`/formacion/${course.slug}`, "")).status).toBeGreaterThanOrEqual(300);
  expect((await call(`/api/formacion/${course.id}/${lesson.id}/progreso`, user.cookie)).status).toBe(200);
  expect((await call(base + "/draft", admin.cookie, {})).status).toBe(200);
  expect((await call(edit, admin.cookie, { ...lessonInput, externalQuestionnaireUrl: "https://questionnaire.example.test/dos" })).status).toBe(200);
  expect((await call(edit, admin.cookie, { ...lessonInput, externalQuestionnaireUrl: null, externalQuestionnaireLabel: null })).status).toBe(200);
  expect(await db.lesson.findUnique({ where: { id: lesson.id } })).toMatchObject({ externalQuestionnaireUrl: null, externalQuestionnaireLabel: null });
  expect((await call(edit, admin.cookie, { ...lessonInput, externalQuestionnaireLabel: null })).status).toBe(200);
  expect(await db.auditLog.count({ where: { actorId: admin.id, event: "training.lesson-updated" } })).toBe(3);
  expect(await db.assessmentVersion.count({ where: { questionnaire: { lessonId: lesson.id } } })).toBe(0);
}, 20000);

it("consulta historial propio paginado, conserva referencias antiguas y limita la continuación a cursos publicados", async () => {
  const user = await account("user"), other = await account("user");
  const courseId = randomUUID(), lessonId = randomUUID(), videoId = randomUUID();
  await db.mediaResource.create({ data: { id: videoId, title: "Vídeo histórico MVP", kind: "VIDEO", origin: "LOCAL", status: "READY", mime: "video/mp4", bytes: 1, width: 320, height: 180, durationMs: 10000 } });
  await db.course.create({ data: { id: courseId, title: "Historia propia MVP", slug: `historia-${courseId}`, summary: "Resumen", description: "Descripción", objectives: [], status: "PUBLISHED", lessons: { create: { id: lessonId, title: "Lección histórica", position: 1, videoId } } } });
  await db.lessonProgress.create({ data: { id: randomUUID(), userId: user.id, lessonId, contentRef: `video:${videoId}`, intervals: [{ start: 0, end: 5 }], durationMs: 10000, positionMs: 5000 } });
  expect((await call("/api/historial", "")).status).toBe(401);
  const history = await (await call("/api/historial", user.cookie)).json(); expect(history).toMatchObject({ total: 1, startedCourses: 1 });
  expect(history.entries[0]).toMatchObject({ percent: 50, positionMs: 5000, completed: false, current: true }); expect(history.entries[0].continueUrl).toContain(lessonId);
  expect((await (await call(`/api/historial?userId=${user.id}`, other.cookie)).json()).entries).toEqual([]);
  const html = await (await call("/historial", user.cookie)).text(); expect(html).toContain("Historia propia MVP"); expect(html).toContain("0:05");
  await db.course.update({ where: { id: courseId }, data: { status: "ARCHIVED" } });
  expect((await (await call("/api/historial", user.cookie)).json()).entries[0]).toMatchObject({ continueUrl: null, percent: 50, archived: true });
  await db.lesson.update({ where: { id: lessonId }, data: { videoId: null } });
  expect((await (await call("/api/historial", user.cookie)).json()).entries[0]).toMatchObject({ current: false, videoTitle: "Vídeo histórico MVP", percent: 50 });
  for (let i = 0; i < 21; i++) await db.lessonProgress.create({ data: { id: randomUUID(), userId: user.id, lessonId, contentRef: `document:fixture${i}`, intervals: [] } });
  expect((await (await call("/api/historial", user.cookie)).json()).entries).toHaveLength(20);
  expect((await (await call("/api/historial?pagina=2", user.cookie)).json()).entries).toHaveLength(2);
  expect((await call("/api/historial?pagina=-1", user.cookie)).status).toBe(400);
}, 20000);
