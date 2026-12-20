import { randomUUID } from "node:crypto";
import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { AccessError } from "@/modules/auth/policy";
import { questionnaireDraft, questionnaireVersion } from "./rules";

const include = { versions: { orderBy: { number: "desc" as const }, include: { questions: { orderBy: { position: "asc" as const }, include: { options: { orderBy: { position: "asc" as const } } } } } } };
type Tx = Parameters<Parameters<ReturnType<typeof database>["$transaction"]>[0]>[0];

async function lock(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "Questionnaire" WHERE id = ${id}::uuid FOR UPDATE`;
  const row = await tx.questionnaire.findUnique({ where: { id }, include });
  if (!row) throw new AccessError(404, "Evaluación no disponible.");
  return row;
}
async function audit(tx: Tx, actorId: string, action: string, id: string) {
  await tx.auditLog.create({ data: { actorId, event: `assessment.${action}`, result: "ok", metadata: { resourceId: id } } });
}
function definition(version: Awaited<ReturnType<typeof lock>>["versions"][number]) {
  return { title: version.title, instructions: version.instructions, passingPercent: version.passingPercent, maxAttempts: version.maxAttempts,
    questions: version.questions.map(q => ({ id: q.logicalId, text: q.text, type: q.type, points: q.points, required: q.required,
      options: q.options.map(o => ({ id: o.logicalId, text: o.text, correct: o.correct })) })) };
}
async function writeQuestions(tx: Tx, versionId: string, input: ReturnType<typeof questionnaireDraft.parse>) {
  for (const [position, q] of input.questions.entries()) {
    const questionId = randomUUID();
    await tx.assessmentQuestion.create({ data: { id: questionId, logicalId: q.id, versionId, position, text: q.text, type: q.type, points: q.points, required: q.required,
      options: { create: q.options.map((o, index) => ({ id: randomUUID(), logicalId: o.id, position: index, text: o.text, correct: o.correct })) } } });
  }
}
export async function readQuestionnaire(headers: Headers, courseId: string, lessonId: string) {
  const db = database(); await requireAdmin(headers, db);
  const lesson = await db.lesson.findFirst({ where: { id: lessonId, courseId }, select: { questionnaire: { include } } });
  if (!lesson) throw new AccessError(404, "Lección no disponible.");
  return lesson.questionnaire;
}
export async function createQuestionnaire(headers: Headers, courseId: string, lessonId: string, input: unknown) {
  const data = questionnaireDraft.parse(input);
  return database().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    await tx.$queryRaw`SELECT id FROM "Lesson" WHERE id = ${lessonId}::uuid FOR UPDATE`;
    if (!await tx.lesson.findFirst({ where: { id: lessonId, courseId } })) throw new AccessError(404, "Lección no disponible.");
    if (await tx.questionnaire.findUnique({ where: { lessonId } })) throw new AccessError(409, "La lección ya tiene una evaluación.");
    const id = randomUUID(), versionId = randomUUID();
    await tx.questionnaire.create({ data: { id, lessonId, versions: { create: { id: versionId, number: 1, title: data.title, instructions: data.instructions, passingPercent: data.passingPercent, maxAttempts: data.maxAttempts } } } });
    await writeQuestions(tx, versionId, data); await audit(tx, actor.id, "created", id);
    return tx.questionnaire.findUniqueOrThrow({ where: { id }, include });
  });
}
export async function changeQuestionnaire(headers: Headers, courseId: string, lessonId: string, action: "save" | "publish" | "new-version", input?: unknown) {
  const data = action === "save" ? questionnaireDraft.parse(input) : null;
  return database().$transaction(async tx => {
    const actor = await requireAdmin(headers, tx, true);
    const existing = await tx.questionnaire.findFirst({ where: { lessonId, lesson: { courseId } }, select: { id: true } });
    if (!existing) throw new AccessError(404, "Evaluación no disponible.");
    const row = await lock(tx, existing.id);
    const draft = row.versions.find(v => v.status === "DRAFT");
    if (action === "new-version") {
      if (draft) throw new AccessError(409, "Ya existe un borrador.");
      const previous = row.versions.find(v => v.status === "PUBLISHED");
      if (!previous) throw new AccessError(409, "No hay una versión publicada.");
      const copy = questionnaireDraft.parse(definition(previous));
      const versionId = randomUUID();
      await tx.assessmentVersion.create({ data: { id: versionId, questionnaireId: row.id, number: previous.number + 1, title: copy.title, instructions: copy.instructions, passingPercent: copy.passingPercent, maxAttempts: copy.maxAttempts } });
      await writeQuestions(tx, versionId, copy);
    } else {
      if (!draft) throw new AccessError(409, "No hay un borrador editable.");
      if (action === "save" && data) {
        await tx.assessmentOption.deleteMany({ where: { question: { versionId: draft.id } } });
        await tx.assessmentQuestion.deleteMany({ where: { versionId: draft.id } });
        await tx.assessmentVersion.update({ where: { id: draft.id }, data: { title: data.title, instructions: data.instructions, passingPercent: data.passingPercent, maxAttempts: data.maxAttempts } });
        await writeQuestions(tx, draft.id, data);
      } else {
        questionnaireVersion.parse(definition(draft));
        await tx.assessmentVersion.update({ where: { id: draft.id }, data: { status: "PUBLISHED", publishedAt: new Date() } });
      }
    }
    await audit(tx, actor.id, action, row.id);
    return tx.questionnaire.findUniqueOrThrow({ where: { id: row.id }, include });
  });
}
