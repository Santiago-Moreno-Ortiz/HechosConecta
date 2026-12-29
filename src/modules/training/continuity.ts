/** Clasificación técnica: un documento asociado no acredita equivalencia docente. */
export type ContinuityInput = { video: { origin: "LOCAL" | "EXTERNAL"; provider: "YOUTUBE" | "VIMEO" | null } | null; documents: readonly unknown[] };
export type ContinuityStatus = "NO_EXTERNAL_DEPENDENCY" | "EXTERNAL_WITH_UNVERIFIED_DOCUMENTS" | "EXTERNAL_WITHOUT_ALTERNATIVE";
export function classifyContinuity(lesson: ContinuityInput): ContinuityStatus {
  if (lesson.video?.origin !== "EXTERNAL") return "NO_EXTERNAL_DEPENDENCY";
  return lesson.documents.length ? "EXTERNAL_WITH_UNVERIFIED_DOCUMENTS" : "EXTERNAL_WITHOUT_ALTERNATIVE";
}
export function hasBlockedExternal(lesson: ContinuityInput) { return classifyContinuity(lesson) !== "NO_EXTERNAL_DEPENDENCY"; }
