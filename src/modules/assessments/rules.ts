import { z } from "zod";

const option = z.strictObject({ id: z.uuid(), text: z.string().trim().min(1).max(1000), correct: z.boolean() });
const question = z.strictObject({
  id: z.uuid(), text: z.string().trim().min(1).max(5000),
  type: z.enum(["SINGLE", "MULTIPLE", "TRUE_FALSE", "OPEN"]),
  points: z.number().int().min(1).max(10000), required: z.boolean(),
  options: z.array(option).max(20),
}).superRefine((value, ctx) => {
  const ids = value.options.map(item => item.id);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "Las opciones deben ser distintas.", path: ["options"] });
  const correct = value.options.filter(item => item.correct).length;
  if (value.type === "OPEN" ? value.options.length !== 0 :
    value.type === "TRUE_FALSE" ? value.options.length !== 2 || correct !== 1 :
    value.options.length < 2 || (value.type === "SINGLE" ? correct !== 1 : correct < 1)) {
    ctx.addIssue({ code: "custom", message: "Revisa las opciones y respuestas correctas.", path: ["options"] });
  }
});

export const questionnaireDraft = z.strictObject({
  title: z.string().trim().min(1).max(160), instructions: z.string().trim().max(5000),
  passingPercent: z.number().int().min(0).max(100).default(80),
  maxAttempts: z.number().int().min(1).max(1000).nullable().default(null),
  questions: z.array(question).max(100),
}).superRefine((value, ctx) => {
  if (new Set(value.questions.map(item => item.id)).size !== value.questions.length) {
    ctx.addIssue({ code: "custom", message: "Las preguntas deben ser distintas.", path: ["questions"] });
  }
});
export const questionnaireVersion = questionnaireDraft.refine(value => value.questions.length > 0, { message: "Añade al menos una pregunta.", path: ["questions"] });

export type QuestionnaireVersion = z.infer<typeof questionnaireVersion>;
export type Answer = { questionId: string; optionIds?: string[]; text?: string };

/** Returns only participant-visible fields; correct options never leave the server. */
export function participantVersion(version: QuestionnaireVersion) {
  return { ...version, questions: version.questions.map(q => ({ ...q, options: q.options.map(({ id, text }) => ({ id, text })) })) };
}

/** Scores closed questions; callers must persist open answers for manual review. */
export function scoreAttempt(version: QuestionnaireVersion, answers: Answer[]) {
  const byQuestion = new Map(answers.map(answer => [answer.questionId, answer]));
  if (byQuestion.size !== answers.length || answers.some(answer => !version.questions.some(q => q.id === answer.questionId))) throw new Error("Respuestas inválidas.");
  let earned = 0;
  let pendingReview = false;
  for (const q of version.questions) {
    const answer = byQuestion.get(q.id);
    if (q.type === "OPEN") {
      if (answer?.optionIds !== undefined || (answer?.text !== undefined && (typeof answer.text !== "string" || answer.text.length > 10000))) throw new Error("Respuesta inválida.");
      if (q.required && !answer?.text?.trim()) throw new Error("Falta una respuesta obligatoria.");
      if (answer?.text?.trim()) pendingReview = true;
      continue;
    }
    if (answer?.text !== undefined || (answer?.optionIds !== undefined && !Array.isArray(answer.optionIds))) throw new Error("Respuesta inválida.");
    const chosen = answer?.optionIds ?? [];
    if (new Set(chosen).size !== chosen.length || chosen.some(id => !q.options.some(o => o.id === id)) || (q.type !== "MULTIPLE" && chosen.length > 1)) throw new Error("Opciones inválidas.");
    if (q.required && chosen.length === 0) throw new Error("Falta una respuesta obligatoria.");
    const correct = q.options.filter(o => o.correct).map(o => o.id);
    if (chosen.length === correct.length && correct.every(id => chosen.includes(id))) earned += q.points;
  }
  const maximum = version.questions.reduce((total, q) => total + q.points, 0);
  return { earned, maximum, pendingReview, percent: pendingReview ? null : earned * 100 / maximum,
    passed: pendingReview ? null : earned * 100 >= version.passingPercent * maximum };
}
