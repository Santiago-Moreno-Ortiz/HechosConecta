import { randomUUID } from "node:crypto";
import { z } from "zod";
import { database } from "@/lib/database";
import { requirePasswordChanged } from "@/modules/auth/access";
import { AccessError } from "@/modules/auth/policy";
import { lockMedia } from "@/modules/media/library";
import { requireLessonAssessmentAccess } from "@/modules/learning/eligibility";
import { questionnaireVersion, scoreAttempt, type Answer } from "./rules";

type Tx = Parameters<Parameters<ReturnType<typeof database>["$transaction"]>[0]>[0];
export const startInput = z.strictObject({ requestId: z.uuid() });
export const answersInput = z.strictObject({ answers: z.array(z.strictObject({ questionId: z.uuid(), optionIds: z.array(z.uuid()).max(20).optional(), text: z.string().max(10000).optional() })).max(100) });
const missing = () => new AccessError(404, "Intento no disponible.");

async function load(tx: Tx, id: string, userId: string, courseId: string, lessonId: string) {
  const attempt = await tx.assessmentAttempt.findFirst({ where: { id, userId, version: { questionnaire: { lessonId, lesson: { courseId } } } } });
  if (!attempt) throw missing();
  const version = await tx.assessmentVersion.findUniqueOrThrow({ where: { id: attempt.versionId } });
  const questions = await tx.assessmentQuestion.findMany({ where: { versionId: version.id }, orderBy: { position: "asc" } });
  const options = await tx.assessmentOption.findMany({ where: { questionId: { in: questions.map(q => q.id) } }, orderBy: { position: "asc" } });
  const definition = questionnaireVersion.parse({ title: version.title, instructions: version.instructions, passingPercent: version.passingPercent, maxAttempts: version.maxAttempts,
    questions: questions.map(q => ({ id: q.id, text: q.text, type: q.type, points: q.points, required: q.required,
      options: options.filter(o => o.questionId === q.id).map(o => ({ id: o.id, text: o.text, correct: o.correct })) })) });
  const stored = await tx.assessmentAnswer.findMany({ where: { attemptId: id } });
  const answers: Answer[] = stored.map(a => definition.questions.find(q => q.id === a.questionId)?.type === "OPEN"
    ? { questionId: a.questionId, text: a.text ?? "" } : { questionId: a.questionId, optionIds: a.optionIds });
  return { attempt, definition, answers };
}
function visible(row: Awaited<ReturnType<typeof load>>) {
  const { attempt: a, definition: d } = row;
  // Explicit allowlist: neither correct options nor private grading rules are serialized.
  return { id: a.id, versionId: a.versionId, status: a.status, startedAt: a.startedAt, submittedAt: a.submittedAt,
    earnedPoints: a.earnedPoints, maximumPoints: a.maximumPoints, percent: a.percent,
    title: d.title, instructions: d.instructions,
    questions: d.questions.map(q => ({ id: q.id, text: q.text, type: q.type, required: q.required, options: q.options.map(o => ({ id: o.id, text: o.text })) })), answers: row.answers };
}

export async function startAttempt(headers: Headers, courseId: string, lessonId: string, input: unknown) {
  const { requestId } = startInput.parse(input);
  return database().$transaction(async tx => {
    const user = await requirePasswordChanged(headers, tx, true);
    await lockMedia(tx);
    await requireLessonAssessmentAccess(tx, courseId, lessonId, user.id);
    const questionnaire = await tx.questionnaire.findUniqueOrThrow({ where: { lessonId } });
    await tx.$queryRaw`SELECT id FROM "Questionnaire" WHERE id = ${questionnaire.id}::uuid FOR UPDATE`;
    const repeated = await tx.assessmentAttempt.findUnique({ where: { id: requestId } });
    if (repeated) return visible(await load(tx, repeated.id, user.id, courseId, lessonId));
    const active = await tx.assessmentAttempt.findFirst({ where: { userId: user.id, status: "IN_PROGRESS", version: { questionnaireId: questionnaire.id } }, orderBy: { startedAt: "asc" } });
    if (active) throw new AccessError(409, "Ya existe un intento en curso. Recupéralo desde la lista de intentos.");
    const version = await tx.assessmentVersion.findFirstOrThrow({ where: { questionnaireId: questionnaire.id, status: "PUBLISHED" }, orderBy: { number: "desc" } });
    const used = await tx.assessmentAttempt.count({ where: { userId: user.id, version: { questionnaireId: questionnaire.id } } });
    if (version.maxAttempts !== null && used >= version.maxAttempts) throw new AccessError(409, "Has agotado los intentos disponibles.");
    await tx.assessmentAttempt.create({ data: { id: requestId, userId: user.id, versionId: version.id } });
    return visible(await load(tx, requestId, user.id, courseId, lessonId));
  });
}

export async function attemptOperation(headers: Headers, courseId: string, lessonId: string, id: string, operation: "read" | "save" | "submit", input?: unknown) {
  const data = operation === "save" ? answersInput.parse(input) : null;
  return database().$transaction(async tx => {
    const user = await requirePasswordChanged(headers, tx, true);
    await lockMedia(tx);
    const row = await load(tx, id, user.id, courseId, lessonId);
    if (operation === "read" && row.attempt.status !== "IN_PROGRESS") return visible(row);
    await requireLessonAssessmentAccess(tx, courseId, lessonId, user.id);
    if (operation === "read") return visible(row);
    if (row.attempt.status !== "IN_PROGRESS") {
      if (operation === "submit") return visible(row);
      throw new AccessError(409, "El intento ya está entregado.");
    }
    if (data) {
      // Reuse business validation with required flags relaxed only for draft saves.
      try { scoreAttempt({ ...row.definition, questions: row.definition.questions.map(q => ({ ...q, required: false })) }, data.answers); }
      catch { throw new AccessError(400, "Revisa las preguntas, opciones y respuestas."); }
      for (const answer of data.answers) {
        const values = { optionIds: answer.optionIds ?? [], text: answer.text ?? null };
        await tx.assessmentAnswer.upsert({ where: { attemptId_questionId: { attemptId: id, questionId: answer.questionId } },
          create: { id: randomUUID(), attemptId: id, questionId: answer.questionId, ...values }, update: values });
      }
    } else {
      let score;
      try { score = scoreAttempt(row.definition, row.answers); }
      catch { throw new AccessError(400, "Responde todas las preguntas obligatorias antes de entregar."); }
      for (const q of row.definition.questions) {
        const answer = row.answers.find(a => a.questionId === q.id);
        const points = q.type === "OPEN" && answer?.text?.trim() ? null : scoreAttempt({ ...row.definition, questions: [q] }, answer ? [answer] : []).earned;
        await tx.assessmentAnswer.upsert({ where: { attemptId_questionId: { attemptId: id, questionId: q.id } },
          create: { id: randomUUID(), attemptId: id, questionId: q.id, optionIds: [], points }, update: { points } });
      }
      await tx.assessmentAttempt.update({ where: { id }, data: { submittedAt: new Date(), earnedPoints: score.earned, maximumPoints: score.maximum,
        percent: score.percent, status: score.pendingReview ? "PENDING_REVIEW" : score.passed ? "PASSED" : "FAILED" } });
    }
    return visible(await load(tx, id, user.id, courseId, lessonId));
  });
}

export async function listAttempts(headers: Headers, courseId: string, lessonId: string, page: number) {
  const db = database(), user = await requirePasswordChanged(headers, db);
  return db.assessmentAttempt.findMany({ where: { userId: user.id, version: { questionnaire: { lessonId, lesson: { courseId } } } },
    orderBy: [{ startedAt: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 20,
    select: { id: true, versionId: true, status: true, startedAt: true, submittedAt: true, earnedPoints: true, maximumPoints: true, percent: true } });
}
