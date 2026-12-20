import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada.");
const db = database(), origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());
async function account(role: "admin" | "user" = "user") {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Intentos ficticios", email, password, role } });
  async function login() {
    const r = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
    expect(r.status).toBe(200); return r.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
  }
  return { id: user.id, cookie: await login(), login };
}
function call(path: string, cookie: string, method = "GET", body?: unknown) {
  return fetch(origin + path, { method, headers: { origin, cookie, "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
async function fixture(open = false, maxAttempts: number | null = 2) {
  const admin = await account("admin"), user = await account(), other = await account();
  const courseId = randomUUID(), lessonId = randomUUID(), mediaId = randomUUID();
  await db.mediaResource.create({ data: { id: mediaId, title: "Documento ficticio", kind: "PDF", origin: "LOCAL", mime: "application/pdf", bytes: 1, previewBytes: 1, pages: 1, status: "READY" } });
  await db.course.create({ data: { id: courseId, title: "Intentos ficticios", slug: `intentos-${courseId}`, summary: "Resumen", description: "Descripción", objectives: [], status: "PUBLISHED", lessons: { create: { id: lessonId, title: "Lección", position: 1, documents: { create: { mediaId } } } } } });
  const types = open ? ["SINGLE", "MULTIPLE", "TRUE_FALSE", "OPEN"] : ["SINGLE", "MULTIPLE", "TRUE_FALSE"];
  const definition = { title: "Prueba de intentos", instructions: "Responde", passingPercent: 80, maxAttempts,
    questions: types.map(type => ({ id: randomUUID(), text: type, type, points: 4, required: true,
      options: type === "OPEN" ? [] : [true, false, ...(type === "MULTIPLE" ? [true] : [])].map(correct => ({ id: randomUUID(), text: "Opción", correct })) })) };
  const adminPath = `/api/admin/evaluaciones/${courseId}/${lessonId}`, base = `/api/formacion/${courseId}/${lessonId}`;
  expect((await call(adminPath, admin.cookie, "POST", definition)).status).toBe(200);
  expect((await call(adminPath + "/publish", admin.cookie, "POST")).status).toBe(200);
  const version = await db.assessmentVersion.findFirstOrThrow({ where: { questionnaire: { lessonId }, status: "PUBLISHED" }, include: { questions: { include: { options: true } } } });
  const answers = version.questions.map(q => q.type === "OPEN" ? { questionId: q.id, text: "Respuesta ficticia" } : { questionId: q.id, optionIds: q.options.filter(o => o.correct).map(o => o.id) });
  const path = base + "/intentos";
  async function unlock(cookie = user.cookie) { expect((await call(base + "/progreso", cookie, "POST")).status).toBe(200); }
  async function start() { const id = randomUUID(); expect((await call(path, user.cookie, "POST", { requestId: id })).status).toBe(200); return id; }
  return { admin, user, other, courseId, lessonId, definition, adminPath, base, path, version, answers, unlock, start };
}

it("bloquea contenido pendiente, sesiones inválidas, cuentas inactivas, contraseña temporal y orígenes ajenos", async () => {
  const f = await fixture(); const input = { requestId: randomUUID() };
  expect((await call(f.path, "", "POST", input)).status).toBe(401);
  expect((await call(f.path, f.user.cookie, "POST", input)).status).toBe(403);
  await f.unlock();
  for (const data of [{ banned: true }, { banned: false, temporaryUntil: new Date(Date.now() + 60000) }]) {
    await db.user.update({ where: { id: f.user.id }, data });
    expect((await call(f.path, f.user.cookie, "POST", input)).status).toBe(403);
  }
  await db.user.update({ where: { id: f.user.id }, data: { temporaryUntil: null } });
  expect((await fetch(origin + f.path, { method: "POST", headers: { cookie: f.user.cookie, origin: "https://example.test", "content-type": "application/json" }, body: JSON.stringify(input) })).status).toBe(403);
  expect((await call(f.path.replace(f.courseId, randomUUID()), f.user.cookie, "POST", input)).status).toBe(404);
}, 15000);

it("inicia de forma idempotente y concurrente; guarda y recupera respuestas tras una sesión nueva sin filtrar claves", async () => {
  const f = await fixture(); await f.unlock(); const id = randomUUID();
  const replies = await Promise.all([call(f.path, f.user.cookie, "POST", { requestId: id }), call(f.path, f.user.cookie, "POST", { requestId: id })]);
  for (const r of replies) {
    expect(r.status).toBe(200); const data = await r.json(); expect(data.id).toBe(id);
    expect(JSON.stringify(data)).not.toMatch(/correct|passingPercent|logicalId|userId/);
  }
  expect((await call(f.path, f.user.cookie, "POST", { requestId: randomUUID() })).status).toBe(409);
  expect(await db.assessmentAttempt.count({ where: { userId: f.user.id } })).toBe(1);
  const path = f.path + "/" + id;
  const saves = await Promise.all(f.answers.map(answer => call(path, f.user.cookie, "PATCH", { answers: [answer] })));
  expect(saves.map(r => r.status)).toEqual([200, 200, 200]);
  expect((await call("/api/auth/sign-out", f.user.cookie, "POST", {})).status).toBe(200);
  f.user.cookie = await f.user.login();
  const recovered = await (await call(path, f.user.cookie)).json(); expect(recovered.answers).toEqual(expect.arrayContaining(f.answers));
  expect((await (await call(f.path, f.user.cookie)).json()).map((a: { id: string }) => a.id)).toEqual([id]);
  expect((await call(path, f.other.cookie)).status).toBe(404);
  expect((await call(path, f.other.cookie, "PATCH", { answers: f.answers })).status).toBe(404);
  expect((await call(path + "/entregar", f.other.cookie, "POST", {})).status).toBe(404);
  expect(await (await call(f.path, f.other.cookie)).json()).toEqual([]);
}, 15000);

it("rechaza preguntas/opciones ajenas, formatos, duplicados, puntuaciones y entregas incompletas", async () => {
  const f = await fixture(true); await f.unlock(); const id = await f.start(), path = f.path + "/" + id;
  const q = f.version.questions.find(q => q.type === "SINGLE")!;
  const another = f.version.questions.find(q => q.type === "TRUE_FALSE")!;
  for (const answers of [
    [{ questionId: randomUUID(), optionIds: [] }], [{ questionId: q.id, optionIds: [another.options[0].id] }],
    [{ questionId: q.id, optionIds: [q.options[0].id, q.options[0].id] }],
    [f.answers[0], f.answers[0]], [{ questionId: q.id, text: "Tipo inválido" }],
    [{ questionId: q.id, optionIds: q.options.map(o => o.id) }],
    [{ questionId: f.version.questions.find(q => q.type === "OPEN")!.id, text: "x".repeat(10001) }],
  ]) expect((await call(path, f.user.cookie, "PATCH", { answers })).status).toBe(400);
  expect((await call(path, f.user.cookie, "PATCH", { answers: [], earnedPoints: 999 })).status).toBe(400);
  expect((await call(path + "/entregar", f.user.cookie, "POST", { percent: 100 })).status).toBe(400);
  expect((await call(path + "/entregar", f.user.cookie, "POST", {})).status).toBe(400);
  expect(await db.assessmentAnswer.count({ where: { attemptId: id } })).toBe(0);
}, 15000);

it("califica los tres tipos cerrados, conserva resultados y no duplica entregas simultáneas", async () => {
  const f = await fixture(); await f.unlock(); const id = await f.start(), path = f.path + "/" + id;
  expect((await call(path, f.user.cookie, "PATCH", { answers: f.answers })).status).toBe(200);
  const replies = await Promise.all([call(path + "/entregar", f.user.cookie, "POST", {}), call(path + "/entregar", f.user.cookie, "POST", {})]);
  const first = await replies[0].json(); expect(first).toMatchObject({ status: "PASSED", earnedPoints: 12, maximumPoints: 12, percent: 100 });
  expect(await replies[1].json()).toEqual(first);
  expect((await db.assessmentAnswer.findMany({ where: { attemptId: id } })).map(a => a.points)).toEqual([4, 4, 4]);
  expect((await call(path, f.user.cookie, "PATCH", { answers: [] })).status).toBe(409);
  expect((await (await call(f.path, f.user.cookie, "POST", { requestId: id })).json()).id).toBe(id);
  expect((await call(f.adminPath + "/new-version", f.admin.cookie, "POST")).status).toBe(200);
  expect((await call(f.adminPath + "/save", f.admin.cookie, "POST", { ...f.definition, passingPercent: 100, maxAttempts: 1 })).status).toBe(200);
  expect((await call(f.adminPath + "/publish", f.admin.cookie, "POST")).status).toBe(200);
  expect(await (await call(path, f.user.cookie)).json()).toEqual(first);
  expect((await call(f.path, f.user.cookie, "POST", { requestId: randomUUID() })).status).toBe(409);
  await db.course.update({ where: { id: f.courseId }, data: { status: "ARCHIVED", archivedAt: new Date() } });
  expect(await (await call(path, f.user.cookie)).json()).toEqual(first);
  expect((await call(f.path, f.user.cookie, "POST", { requestId: randomUUID() })).status).toBe(404);
  expect((await call(path + "/entregar", f.user.cookie, "POST", {})).status).toBe(404);
}, 15000);

it("aplica coincidencia exacta, porcentaje y umbral de la versión original aunque se publique otra", async () => {
  const f = await fixture(); await f.unlock(); const id = await f.start(), path = f.path + "/" + id;
  expect((await call(f.adminPath + "/new-version", f.admin.cookie, "POST")).status).toBe(200);
  expect((await call(f.adminPath + "/save", f.admin.cookie, "POST", { ...f.definition, passingPercent: 50 })).status).toBe(200);
  expect((await call(f.adminPath + "/publish", f.admin.cookie, "POST")).status).toBe(200);
  const multiple = f.version.questions.find(q => q.type === "MULTIPLE")!;
  const answers = f.answers.map(a => a.questionId === multiple.id ? { ...a, optionIds: a.optionIds!.slice(0, 1) } : a);
  expect((await call(path, f.user.cookie, "PATCH", { answers })).status).toBe(200);
  const result = await (await call(path + "/entregar", f.user.cookie, "POST", {})).json();
  expect(result).toMatchObject({ status: "FAILED", earnedPoints: 8, maximumPoints: 12, versionId: f.version.id });
  expect(result.percent).toBeCloseTo(66.6666667);
  const next = await f.start(); expect((await (await call(f.path + "/" + next, f.user.cookie)).json()).versionId).not.toBe(f.version.id);
  expect((await call(f.path + "/" + next, f.user.cookie, "PATCH", { answers: f.answers })).status).toBe(400);
  const latest = await db.assessmentVersion.findFirstOrThrow({ where: { questionnaireId: f.version.questionnaireId, number: 2 }, include: { questions: { include: { options: true } } } });
  const nextAnswers = latest.questions.map(q => ({ questionId: q.id, optionIds: q.options.filter(o => o.correct).map(o => o.id).slice(0, q.type === "MULTIPLE" ? 1 : 20) }));
  expect((await call(f.path + "/" + next, f.user.cookie, "PATCH", { answers: nextAnswers })).status).toBe(200);
  expect(await (await call(f.path + "/" + next + "/entregar", f.user.cookie, "POST", {})).json()).toMatchObject({ status: "PASSED", earnedPoints: 8, maximumPoints: 12 });
  expect((await call(f.path, f.user.cookie, "POST", { requestId: randomUUID() })).status).toBe(409);
}, 15000);

it("persiste abiertas y deja pendiente de revisión sin porcentaje ni aprobación", async () => {
  const f = await fixture(true, null); await f.unlock(); const id = await f.start(), path = f.path + "/" + id;
  expect((await call(path, f.user.cookie, "PATCH", { answers: f.answers })).status).toBe(200);
  const result = await (await call(path + "/entregar", f.user.cookie, "POST", {})).json();
  expect(result).toMatchObject({ status: "PENDING_REVIEW", earnedPoints: 12, maximumPoints: 16, percent: null });
  expect(await db.assessmentAnswer.findFirst({ where: { attemptId: id, question: { type: "OPEN" } } })).toMatchObject({ text: "Respuesta ficticia", points: null });
  expect(await f.start()).not.toBe(id);
}, 15000);

it("bloquea proveedores externos, recursos sustituidos y cursos archivados incluso con intento activo", async () => {
  const f = await fixture(); await f.unlock(); const id = await f.start(), path = f.path + "/" + id;
  for (const status of ["DRAFT", "ARCHIVED"] as const) {
    await db.course.update({ where: { id: f.courseId }, data: { status, archivedAt: status === "ARCHIVED" ? new Date() : null } });
    expect((await call(path, f.user.cookie, "PATCH", { answers: f.answers })).status).toBe(404);
    expect((await call(path + "/entregar", f.user.cookie, "POST", {})).status).toBe(404);
  }
  await db.course.update({ where: { id: f.courseId }, data: { status: "PUBLISHED", archivedAt: null } });
  const videoId = randomUUID();
  await db.mediaResource.create({ data: { id: videoId, title: "Proveedor ficticio", kind: "VIDEO", origin: "EXTERNAL", provider: "VIMEO", externalId: "123456", status: "READY" } });
  await db.lesson.update({ where: { id: f.lessonId }, data: { videoId } });
  await db.lessonProgress.create({ data: { id: randomUUID(), userId: f.user.id, lessonId: f.lessonId, contentRef: `video:${videoId}`, intervals: [{ start: 0, end: 10 }], durationMs: 10000, completedAt: new Date() } });
  expect((await call(f.path, f.user.cookie, "POST", { requestId: randomUUID() })).status).toBe(403);
  expect((await call(path + "/entregar", f.user.cookie, "POST", {})).status).toBe(403);
  await db.mediaResource.update({ where: { id: videoId }, data: { origin: "LOCAL", provider: null, externalId: null, mime: "video/mp4", bytes: 1, width: 320, height: 180, durationMs: 10000 } });
  const replaced = randomUUID();
  await db.mediaResource.create({ data: { id: replaced, title: "Sustituto", kind: "VIDEO", origin: "LOCAL", mime: "video/mp4", bytes: 1, width: 320, height: 180, durationMs: 10000, status: "READY" } });
  await db.lesson.update({ where: { id: f.lessonId }, data: { videoId: replaced } });
  expect((await call(path + "/entregar", f.user.cookie, "POST", {})).status).toBe(403);
}, 15000);
