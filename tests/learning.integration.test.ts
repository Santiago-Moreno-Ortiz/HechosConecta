import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada de integración.");
const db = database(), origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());
async function accountDetail() {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  await engine(db).api.createUser({ body: { name: "Participante ficticio", email, password, role: "user" } });
  const response = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(response.status).toBe(200);
  return { cookie: response.headers.getSetCookie().map(c => c.split(";")[0]).join("; "), email, password };
}
async function account() { return (await accountDetail()).cookie; }
function call(path: string, cookie: string, method = "GET") { return fetch(origin + path, { method, headers: { origin, cookie } }); }
function playback(path: string, cookie: string, body: object) { return fetch(origin + path, { method: "PATCH", headers: { origin, cookie, "content-type": "application/json" }, body: JSON.stringify(body) }); }

it("confirma documentos individualmente, conserva referencias y bloquea cursos no publicados", async () => {
  const first = await account(), second = await account();
  const courseId = randomUUID(), lessonId = randomUUID(), documentId = randomUUID();
  await db.mediaResource.create({ data: { id: documentId, title: "Documento ficticio", kind: "PDF", origin: "LOCAL", mime: "application/pdf", bytes: 1, previewBytes: 1, pages: 1, status: "READY" } });
  await db.course.create({ data: { id: courseId, slug: `lectura-${courseId}`, title: "Curso ficticio", summary: "Resumen", description: "Descripción", objectives: [], status: "PUBLISHED",
    lessons: { create: { id: lessonId, title: "Lección", position: 1, documents: { create: { mediaId: documentId } }, questionnaire: { create: { id: randomUUID(), versions: { create: { id: randomUUID(), number: 1, status: "PUBLISHED", publishedAt: new Date(), title: "Evaluación", instructions: "" } } } } } } } });
  const path = `/api/formacion/${courseId}/${lessonId}/progreso`;
  expect((await call(path, "")).status).toBe(401);
  expect(await (await call(path, first)).json()).toMatchObject({ completed: false, assessment: "LOCKED", contentType: "DOCUMENT" });
  expect(await (await call(path, first, "POST")).json()).toMatchObject({ completed: true, assessment: "AVAILABLE" });
  expect(await (await call(path, second)).json()).toMatchObject({ completed: false, assessment: "LOCKED" });
  expect((await call(path, first, "POST")).status).toBe(200);
  expect(await db.lessonProgress.count({ where: { lessonId } })).toBe(1);
  const newDoc = randomUUID();
  await db.mediaResource.create({ data: { id: newDoc, title: "Segundo documento", kind: "PDF", origin: "LOCAL", mime: "application/pdf", bytes: 1, previewBytes: 1, pages: 1, status: "READY" } });
  await db.lessonDocument.create({ data: { lessonId, mediaId: newDoc } });
  expect(await (await call(path, first)).json()).toMatchObject({ completed: false, assessment: "LOCKED" });
  expect(await db.lessonProgress.count({ where: { lessonId } })).toBe(1);
  await db.course.update({ where: { id: courseId }, data: { status: "ARCHIVED", archivedAt: new Date() } });
  expect((await call(path, first)).status).toBe(404);
  expect((await call(path, first, "POST")).status).toBe(404);
  expect(await db.lessonProgress.count({ where: { lessonId } })).toBe(1);
  const videoId = randomUUID(), otherCourse = randomUUID(), videoLesson = randomUUID();
  await db.mediaResource.create({ data: { id: videoId, title: "Vídeo externo", kind: "VIDEO", origin: "EXTERNAL", provider: "YOUTUBE", externalId: "abc12345678", status: "READY" } });
  await db.course.create({ data: { id: otherCourse, slug: `video-${otherCourse}`, title: "Curso de vídeo", summary: "Resumen", description: "Descripción", objectives: [], status: "PUBLISHED", lessons: { create: { id: videoLesson, title: "Vídeo", position: 1, videoId, questionnaire: { create: { id: randomUUID(), versions: { create: { id: randomUUID(), number: 1, status: "PUBLISHED", publishedAt: new Date(), title: "Evaluación", instructions: "" } } } } } } } });
  const videoPath = `/api/formacion/${otherCourse}/${videoLesson}/progreso`;
  expect(await (await call(videoPath, first)).json()).toMatchObject({ contentType: "EXTERNAL_VIDEO", completed: false });
  expect((await call(videoPath, first, "POST")).status).toBe(409);
  expect((await playback(videoPath, first, { videoId, position: 0, reportedDuration: 6, intervals: [] })).status).toBe(200);
  await db.lessonProgress.updateMany({ where: { lessonId: videoLesson }, data: { updatedAt: new Date(Date.now() - 5000) } });
  expect((await playback(videoPath, first, { videoId, position: 6, reportedDuration: 6, intervals: [{ start: 0, end: 6 }] })).status).toBe(200);
  expect(await (await call(videoPath, first)).json()).toMatchObject({ percent: 100, completed: false, assessment: "LOCKED" });
  expect((await playback(videoPath, first, { videoId, position: 0, reportedDuration: 100, intervals: [] })).status).toBe(409);
  const replacement = randomUUID();
  await db.mediaResource.create({ data: { id: replacement, title: "Vimeo ficticio", kind: "VIDEO", origin: "EXTERNAL", provider: "VIMEO", externalId: "12345678", status: "READY" } });
  await db.lesson.update({ where: { id: videoLesson }, data: { videoId: replacement } });
  expect((await playback(videoPath, first, { videoId, position: 0, reportedDuration: 6, intervals: [] })).status).toBe(409);
  expect(await (await call(videoPath, first)).json()).toMatchObject({ percent: 0, assessment: "LOCKED" });
  expect((await playback(videoPath, first, { videoId: replacement, position: 0, reportedDuration: 6, intervals: [] })).status).toBe(200);
});

it("conserva fragmentos distintos de peticiones concurrentes mediante reintento", async () => {
  const cookie = await account(), videoId = randomUUID(), lessonId = randomUUID(), courseId = randomUUID();
  await db.mediaResource.create({ data: { id: videoId, title: "Vídeo de concurrencia", kind: "VIDEO", origin: "LOCAL", mime: "video/mp4", bytes: 1, durationMs: 6000, width: 320, height: 180, status: "READY" } });
  await db.course.create({ data: { id: courseId, slug: `concurrencia-${courseId}`, title: "Curso", summary: "Resumen", description: "Descripción", objectives: [], status: "PUBLISHED", lessons: { create: { id: lessonId, title: "Vídeo", position: 1, videoId } } } });
  const path = `/api/formacion/${courseId}/${lessonId}/progreso`;
  expect((await playback(path, cookie, { videoId, position: 0, intervals: [] })).status).toBe(200);
  await db.lessonProgress.updateMany({ where: { lessonId }, data: { updatedAt: new Date(Date.now() - 5000) } });
  const bodies = [{ videoId, position: 1, intervals: [{ start: 0, end: 1 }] }, { videoId, position: 3, intervals: [{ start: 2, end: 3 }] }];
  const results = await Promise.all(bodies.map(body => playback(path, cookie, body)));
  expect(results.some(result => result.status === 200)).toBe(true);
  for (let index = 0; index < results.length; index++) {
    if (results[index].status === 409) {
      await new Promise(resolve => setTimeout(resolve, 600));
      expect((await playback(path, cookie, bodies[index])).status).toBe(200);
    } else expect(results[index].status).toBe(200);
  }
  expect((await (await call(path, cookie)).json()).percent).toBeCloseTo(100 / 3, 5);
});

it("fusiona cobertura de vídeo local por usuario, valida cambios y conserva el historial", async () => {
  const firstAccount = await accountDetail(), first = firstAccount.cookie, second = await account();
  const videoId = randomUUID(), lessonId = randomUUID(), courseId = randomUUID();
  await db.mediaResource.create({ data: { id: videoId, title: "Vídeo ficticio", kind: "VIDEO", origin: "LOCAL", mime: "video/mp4", bytes: 1, durationMs: 6000, width: 320, height: 180, status: "READY" } });
  await db.course.create({ data: { id: courseId, slug: `local-${courseId}`, title: "Curso", summary: "Resumen", description: "Descripción", objectives: [], status: "PUBLISHED", lessons: { create: { id: lessonId, title: "Vídeo", position: 1, videoId, questionnaire: { create: { id: randomUUID(), versions: { create: { id: randomUUID(), number: 1, status: "PUBLISHED", publishedAt: new Date(), title: "Evaluación", instructions: "" } } } } } } } });
  const path = `/api/formacion/${courseId}/${lessonId}/progreso`;
  const start = { videoId, position: 0, intervals: [] };
  expect((await playback(path, "", start)).status).toBe(401);
  expect((await playback(path, first, start)).status).toBe(200);
  expect((await playback(path, second, start)).status).toBe(200);
  expect((await playback(path, first, { ...start, userId: "otra-persona" })).status).toBe(400);
  expect((await playback(path, first, { videoId, position: 6, intervals: [{ start: 0, end: 6 }] })).status).toBe(409);
  expect((await playback(path, first, { videoId, position: 6, intervals: [{ start: -1, end: 6 }] })).status).toBe(400);
  await db.lessonProgress.updateMany({ where: { lessonId }, data: { updatedAt: new Date(Date.now() - 5000) } });
  const writes = await Promise.all([playback(path, first, { videoId, position: 3, intervals: [{ start: 0, end: 3 }] }), playback(path, first, { videoId, position: 3, intervals: [{ start: 0, end: 3 }] })]);
  expect(writes.map(result => result.status)).toEqual([200, 200]);
  expect(await (await call(path, first)).json()).toMatchObject({ percent: 50, completed: false, assessment: "LOCKED" });
  expect(await (await call(path, second)).json()).toMatchObject({ percent: 0, completed: false });
  await db.lessonProgress.updateMany({ where: { lessonId }, data: { updatedAt: new Date(Date.now() - 5000) } });
  expect((await playback(path, first, { videoId, position: 6, intervals: [{ start: 3, end: 6 }] })).status).toBe(200);
  expect(await (await call(path, first)).json()).toMatchObject({ percent: 100, completed: true, assessment: "AVAILABLE" });
  expect((await fetch(origin + "/api/auth/sign-out", { method: "POST", headers: { origin, cookie: first, "content-type": "application/json" }, body: "{}" })).status).toBe(200);
  expect((await call(path, first)).status).toBe(401);
  const relogin = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email: firstAccount.email, password: firstAccount.password }) });
  expect(relogin.status).toBe(200);
  const renewed = relogin.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
  expect(await (await call(path, renewed)).json()).toMatchObject({ percent: 100, completed: true });
  const replacement = randomUUID();
  await db.mediaResource.create({ data: { id: replacement, title: "Otro vídeo", kind: "VIDEO", origin: "LOCAL", mime: "video/mp4", bytes: 1, durationMs: 6000, width: 320, height: 180, status: "READY" } });
  await db.lesson.update({ where: { id: lessonId }, data: { videoId: replacement } });
  expect(await (await call(path, renewed)).json()).toMatchObject({ percent: 0, completed: false, assessment: "LOCKED" });
  expect((await playback(path, renewed, start)).status).toBe(409);
  await db.course.update({ where: { id: courseId }, data: { status: "ARCHIVED", archivedAt: new Date() } });
  expect((await playback(path, renewed, start)).status).toBe(404);
  expect(await db.lessonProgress.count({ where: { lessonId } })).toBe(2);
});
