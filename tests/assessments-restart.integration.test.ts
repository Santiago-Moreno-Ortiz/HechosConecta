import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada de integración.");
const db = database();
afterAll(() => db.$disconnect());
it("conserva versiones publicadas y borradores tras reiniciar", async () => {
  const result = await db.questionnaire.findFirstOrThrow({ where: { lesson: { course: { slug: { startsWith: "evaluacion-" } } } }, include: { versions: { orderBy: { number: "asc" }, include: { questions: true } } } });
  expect(result.versions.map(v => v.status)).toEqual(["PUBLISHED", "DRAFT"]);
  expect(result.versions.map(v => v.questions.length)).toEqual([4, 4]);
  expect(result.versions[0].title).toBe("Evaluación persistente");
});

it("conserva el progreso histórico del vídeo tras reiniciar", async () => {
  const progress = await db.lessonProgress.findFirstOrThrow({ where: { lesson: { course: { slug: { startsWith: "local-" } } }, completedAt: { not: null } } });
  expect(progress.durationMs).toBe(6000);
  expect(progress.intervals).toEqual([{ start: 0, end: 6 }]);
});

it("conserva calificaciones y respuestas de intentos entregados tras reiniciar", async () => {
  const attempt = await db.assessmentAttempt.findFirstOrThrow({ where: { status: "PASSED", earnedPoints: 12, user: { name: "Intentos ficticios" } }, include: { answers: true } });
  expect(attempt.earnedPoints).toBe(12);
  expect(attempt.maximumPoints).toBe(12);
  expect(attempt.percent).toBe(100);
  expect(attempt.submittedAt).not.toBeNull();
  expect(attempt.answers).toHaveLength(3);
  expect(attempt.answers.every(a => a.points === 4 && a.optionIds.length > 0)).toBe(true);
});

it("conserva el enlace externo MVP y el historial individual después de reiniciar", async () => {
  const lesson = await db.lesson.findFirstOrThrow({ where: { course: { slug: { startsWith: "mvp-" } } } });
  expect(lesson.externalQuestionnaireUrl).toBe("https://questionnaire.example.test/uno");
  expect(lesson.externalQuestionnaireLabel).toBeNull();
  const progress = await db.lessonProgress.findFirstOrThrow({ where: { lesson: { course: { title: "Historia propia MVP" } }, contentRef: { startsWith: "video:" } } });
  expect(progress.positionMs).toBe(5000);
  expect(progress.intervals).toEqual([{ start: 0, end: 5 }]);
});
