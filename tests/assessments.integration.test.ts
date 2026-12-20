import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada de integración.");
const db = database(); const origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());
async function account(role: "admin" | "user") {
  const email = `${role}-${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Cuenta ficticia", email, password, role } });
  const response = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(response.status).toBe(200);
  return { id: user.id, cookie: response.headers.getSetCookie().map(c => c.split(";")[0]).join("; ") };
}
function call(path: string, cookie: string, method = "GET", body?: unknown) {
  return fetch(origin + path, { method, headers: { origin, cookie, ...(body === undefined ? {} : { "content-type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
const options = () => [{ id: randomUUID(), text: "Sí", correct: true }, { id: randomUUID(), text: "No", correct: false }];

it("persiste, versiona y protege cuestionarios administrativos", async () => {
  const admin = await account("admin"), member = await account("user");
  const courseId = randomUUID(), lessonId = randomUUID();
  await db.course.create({ data: { id: courseId, title: "Curso ficticio", slug: `evaluacion-${courseId}`, summary: "Resumen", description: "Descripción", objectives: [], status: "PUBLISHED", lessons: { create: { id: lessonId, title: "Lección", position: 1 } } } });
  const path = `/api/admin/evaluaciones/${courseId}/${lessonId}`;
  const initial = { title: "Evaluación persistente", instructions: "", questions: [] };
  expect((await call(path, "")).status).toBe(401);
  expect((await call(path, member.cookie, "POST", initial)).status).toBe(403);
  expect((await call(`/api/admin/evaluaciones/${randomUUID()}/${lessonId}`, admin.cookie, "POST", initial)).status).toBe(404);
  await db.user.update({ where: { id: admin.id }, data: { temporaryUntil: new Date(Date.now() + 300000) } });
  expect((await call(path, admin.cookie)).status).toBe(403);
  await db.user.update({ where: { id: admin.id }, data: { temporaryUntil: null, banned: true } });
  expect((await call(path, admin.cookie)).status).toBe(403);
  await db.user.update({ where: { id: admin.id }, data: { banned: false } });
  expect((await call(path, admin.cookie, "POST", initial)).status).toBe(200);
  expect((await call(path, admin.cookie, "POST", initial)).status).toBe(409);
  expect((await call(path + "/publish", admin.cookie, "POST")).status).toBe(400);
  const questions = ["SINGLE", "MULTIPLE", "TRUE_FALSE", "OPEN"].map(type => ({ id: randomUUID(), text: type, type, points: 4, required: true, options: type === "OPEN" ? [] : options() }));
  const input = { ...initial, questions, passingPercent: 75, maxAttempts: 3 };
  expect((await call(path + "/save", admin.cookie, "POST", input)).status).toBe(200);
  const reordered = { ...input, questions: [...questions].reverse() };
  expect((await call(path + "/save", admin.cookie, "POST", reordered)).status).toBe(200);
  expect((await call(path + "/save", admin.cookie, "POST", { ...input, passingPercent: 101 })).status).toBe(400);
  expect((await call(path + "/publish", admin.cookie, "POST")).status).toBe(200);
  const questionnaire = await db.questionnaire.findUniqueOrThrow({ where: { lessonId }, include: { versions: { include: { questions: true } } } });
  const version = questionnaire.versions[0];
  expect(version.status).toBe("PUBLISHED"); expect(version.passingPercent).toBe(75); expect(version.maxAttempts).toBe(3);
  expect(version.questions.sort((a, b) => a.position - b.position).map(q => q.logicalId)).toEqual(reordered.questions.map(q => q.id));
  await expect(db.assessmentVersion.update({ where: { id: version.id }, data: { title: "Alterada" } })).rejects.toThrow();
  await expect(db.assessmentQuestion.update({ where: { id: version.questions[0].id }, data: { text: "Alterada" } })).rejects.toThrow();
  const option = await db.assessmentOption.findFirstOrThrow({ where: { question: { versionId: version.id } } });
  await expect(db.assessmentOption.update({ where: { id: option.id }, data: { correct: false } })).rejects.toThrow();
  expect((await call(path + "/save", admin.cookie, "POST", input)).status).toBe(409);
  const attemptId = randomUUID();
  await db.assessmentAttempt.create({ data: { id: attemptId, versionId: version.id, userId: member.id } });
  const concurrent = await Promise.all([call(path + "/new-version", admin.cookie, "POST"), call(path + "/new-version", admin.cookie, "POST")]);
  expect(concurrent.map(response => response.status).sort()).toEqual([200, 409]);
  expect((await db.assessmentVersion.count({ where: { questionnaireId: questionnaire.id } }))).toBe(2);
  expect((await db.assessmentAttempt.findUniqueOrThrow({ where: { id: attemptId } })).versionId).toBe(version.id);
  expect(await db.auditLog.count({ where: { actorId: admin.id, event: { startsWith: "assessment." } } })).toBe(5);
  expect((await db.course.findUniqueOrThrow({ where: { id: courseId } })).status).toBe("PUBLISHED");
});
