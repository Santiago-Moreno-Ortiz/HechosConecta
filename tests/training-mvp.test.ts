import { expect, it } from "vitest";
import { externalQuestionnaireUrl, lessonInput } from "../src/modules/training/contracts";
it.each(["javascript:alert(1)", "data:text/html,x", "http://example.test", "//example.test", "https://user:secret@example.test", "https://example.test/\\evil", "https://example.test/<iframe>", "https://example.test/a\nb", "https://"])("rechaza enlace externo inválido: %s", url => {
  expect(externalQuestionnaireUrl.safeParse(url).success).toBe(false);
});
it("permite HTTPS, etiqueta opcional y eliminación sin afectar lecciones anteriores", () => {
  const old = { title: "Lección", description: null, videoId: null, documentIds: [] };
  expect(lessonInput.parse(old).externalQuestionnaireUrl).toBeUndefined();
  expect(lessonInput.parse({ ...old, externalQuestionnaireUrl: " https://example.test/form?a=1#inicio ", externalQuestionnaireLabel: "Responder" }).externalQuestionnaireUrl).toBe("https://example.test/form?a=1#inicio");
  expect(lessonInput.parse({ ...old, externalQuestionnaireUrl: null }).externalQuestionnaireUrl).toBeNull();
  expect(lessonInput.safeParse({ ...old, externalQuestionnaireLabel: "x".repeat(81) }).success).toBe(false);
});
