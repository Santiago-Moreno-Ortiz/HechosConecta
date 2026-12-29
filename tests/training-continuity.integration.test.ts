import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
const name = process.env.AUTH_TEST_DB ?? "", url = new URL(process.env.DATABASE_URL ?? "");
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || url.pathname !== "/" + name || url.hostname !== "127.0.0.1" || url.port !== "55432") throw new Error("Se requiere PostgreSQL aislado.");
const db = database(), origin = process.env.BETTER_AUTH_URL!, base = "/api/admin/formacion";
afterAll(() => db.$disconnect());
async function account(role: "admin" | "user") {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Cuenta ficticia", email, password, role } });
  const response = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json", connection: "close" }, body: JSON.stringify({ email, password }) });
  expect(response.status).toBe(200);
  return { id: user.id, cookie: response.headers.getSetCookie().map(v => v.split(";")[0]).join("; ") };
}
function call(path: string, cookie: string, input?: unknown) {
  return fetch(origin + base + path, { method: input === undefined ? "GET" : "POST", headers: { cookie, origin, "content-type": "application/json", connection: "close" }, ...(input === undefined ? {} : { body: JSON.stringify(input) }) });
}
it("identifica dependencias y bloquea nuevas publicaciones sin alterar cursos o progreso previos", async () => {
  const admin = await account("admin"), participant = await account("user");
  const videoId = randomUUID(), pdfId = randomUUID(), localId = randomUUID();
  await db.mediaResource.create({ data: { id: videoId, title: "Proveedor ficticio", kind: "VIDEO", origin: "EXTERNAL", provider: "YOUTUBE", externalId: "DemoAbc1_2-", status: "READY" } });
  await db.mediaResource.create({ data: { id: pdfId, title: "PDF no verificado", kind: "PDF", origin: "LOCAL", status: "READY", mime: "application/pdf", bytes: 1, previewBytes: 1, pages: 1 } });
  await db.mediaResource.create({ data: { id: localId, title: "Vídeo local ficticio", kind: "VIDEO", origin: "LOCAL", status: "READY", mime: "video/mp4", bytes: 1, width: 320, height: 180, durationMs: 6000 } });
  const draft = randomUUID(), historical = randomUUID(), draftLesson = randomUUID(), oldLesson = randomUUID(), localCourse = randomUUID();
  await db.course.create({ data: { id: draft, title: "Curso externo ficticio", slug: `ext-${draft}`, summary: "Resumen", description: "Descripción", objectives: [], lessons: { create: { id: draftLesson, title: "Con PDF", position: 1, videoId, documents: { create: { mediaId: pdfId } } } } } });
  await db.course.create({ data: { id: historical, title: "Curso anterior ficticio", slug: `old-${historical}`, summary: "Resumen", description: "Descripción", objectives: [], status: "PUBLISHED", lessons: { create: { id: oldLesson, title: "Sin alternativa", position: 1, videoId } } } });
  await db.course.create({ data: { id: localCourse, title: "Curso local ficticio", slug: `local-${localCourse}`, summary: "Resumen", description: "Descripción", objectives: [], lessons: { create: { id: randomUUID(), title: "Local", position: 1, videoId: localId } } } });
  await db.lessonProgress.create({ data: { id: randomUUID(), userId: participant.id, lessonId: oldLesson, contentRef: `video:${videoId}`, durationMs: 6000, positionMs: 3000, intervals: [{ start: 0, end: 3 }] } });
  expect((await call("/continuidad", "")).status).toBe(401);
  expect((await call("/continuidad", participant.cookie)).status).toBe(403);
  const report = await (await call("/continuidad", admin.cookie)).json();
  expect(report.lessons).toEqual(expect.arrayContaining([
    expect.objectContaining({ courseId: draft, lessonId: draftLesson, classification: "EXTERNAL_WITH_UNVERIFIED_DOCUMENTS", documentCount: 1 }),
    expect.objectContaining({ courseId: historical, lessonId: oldLesson, classification: "EXTERNAL_WITHOUT_ALTERNATIVE", courseStatus: "PUBLISHED" }),
  ]));
  expect(JSON.stringify(report)).not.toContain("Cuenta ficticia");
  expect((await call(`/cursos/${draft}/publish`, admin.cookie, {})).status).toBe(422);
  expect((await db.course.findUniqueOrThrow({ where: { id: draft } })).status).toBe("DRAFT");
  expect((await db.course.findUniqueOrThrow({ where: { id: historical } })).status).toBe("PUBLISHED");
  expect((await db.lessonProgress.findFirstOrThrow({ where: { lessonId: oldLesson } })).positionMs).toBe(3000);
  expect((await call(`/cursos/${localCourse}/publish`, admin.cookie, {})).status).toBe(200);
  const page = await fetch(origin + `/formacion/old-${historical}`, { headers: { cookie: participant.cookie, connection: "close" } });
  expect(page.status).toBe(200);
  expect(await page.text()).toContain("Sin alternativa");
  const progress = await fetch(origin + `/api/formacion/${historical}/${oldLesson}/progreso`, { headers: { cookie: participant.cookie, connection: "close" } });
  expect(await progress.json()).toMatchObject({ contentType: "EXTERNAL_VIDEO", completed: false });
}, 30000);
