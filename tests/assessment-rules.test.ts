import { describe, expect, it } from "vitest";
import { participantVersion, questionnaireVersion, scoreAttempt } from "../src/modules/assessments/rules";
import { playbackCoverage } from "../src/modules/learning/progress";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const base = {
  title: "Evaluación", instructions: "", questions: [
    { id: id(1), text: "Una", type: "SINGLE", points: 2, required: true, options: [{ id: id(11), text: "Sí", correct: true }, { id: id(12), text: "No", correct: false }] },
    { id: id(2), text: "Varias", type: "MULTIPLE", points: 3, required: true, options: [{ id: id(21), text: "A", correct: true }, { id: id(22), text: "B", correct: true }, { id: id(23), text: "C", correct: false }] },
    { id: id(3), text: "Cierto", type: "TRUE_FALSE", points: 1, required: true, options: [{ id: id(31), text: "Verdadero", correct: true }, { id: id(32), text: "Falso", correct: false }] },
  ],
};
const answers = [{ questionId: id(1), optionIds: [id(11)] }, { questionId: id(2), optionIds: [id(21), id(22)] }, { questionId: id(3), optionIds: [id(31)] }];

describe("reglas de cuestionarios", () => {
  it("valida tipos y aplica valores predeterminados", () => {
    const version = questionnaireVersion.parse(base);
    expect(version.passingPercent).toBe(80);
    expect(version.maxAttempts).toBeNull();
    expect(questionnaireVersion.safeParse({ ...base, questions: [{ ...base.questions[0], options: [] }] }).success).toBe(false);
  });
  it("no muestra claves correctas y califica el conjunto exacto", () => {
    const version = questionnaireVersion.parse(base);
    expect(JSON.stringify(participantVersion(version))).not.toContain("correct");
    expect(scoreAttempt(version, answers)).toMatchObject({ earned: 6, maximum: 6, passed: true });
    expect(scoreAttempt(version, [answers[0], { questionId: id(2), optionIds: [id(21)] }, answers[2]])).toMatchObject({ earned: 3, passed: false });
  });
  it("rechaza respuestas ajenas, duplicadas y ausencias obligatorias", () => {
    const version = questionnaireVersion.parse(base);
    expect(() => scoreAttempt(version, [...answers, answers[0]])).toThrow();
    expect(() => scoreAttempt(version, [{ questionId: id(99), optionIds: [] }])).toThrow();
    expect(() => scoreAttempt(version, [])).toThrow();
    expect(() => scoreAttempt(version, [{ questionId: id(1), optionIds: [id(21)] }])).toThrow();
  });
  it("deja pendiente la respuesta abierta contestada", () => {
    const version = questionnaireVersion.parse({ ...base, questions: [...base.questions, { id: id(4), text: "Explica", type: "OPEN", points: 4, required: true, options: [] }] });
    expect(scoreAttempt(version, [...answers, { questionId: id(4), text: "Respuesta" }])).toMatchObject({ earned: 6, maximum: 10, pendingReview: true, percent: null, passed: null });
  });
});

describe("cobertura de reproducción", () => {
  it("fusiona solapamientos y evita contar duplicados", () => {
    expect(playbackCoverage([{ start: 0, end: 50 }, { start: 20, end: 70 }, { start: 0, end: 50 }], 100)).toMatchObject({ covered: 70, complete: false });
  });
  it("exige cobertura suficiente y el tramo final", () => {
    expect(playbackCoverage([{ start: 0, end: 95 }], 100).complete).toBe(false);
    expect(playbackCoverage([{ start: 0, end: 95 }, { start: 99, end: 100 }], 100).complete).toBe(true);
    expect(playbackCoverage([{ start: 99, end: 100 }], 100).complete).toBe(false);
    expect(() => playbackCoverage([{ start: 1, end: 101 }], 100)).toThrow();
  });
});
