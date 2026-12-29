import { z } from "zod";
export const legalTypes = ["NOTICE", "PRIVACY", "COOKIES", "TERMS", "INTELLECTUAL_PROPERTY", "ACCESSIBILITY"] as const;
export const legalType = z.enum(legalTypes);
export const legalId = z.uuid();
export const legalInput = z.strictObject({
  title: z.string().trim().min(1).max(180),
  content: z.string().trim().min(1).max(40000),
  sources: z.string().trim().max(4000),
  legalNotes: z.string().trim().max(4000),
});
export const legalCreate = legalInput.extend({ type: legalType });
export const legalStatus = z.enum(["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED", "ARCHIVED"]);
export const legalEdit = legalInput.extend({ expectedVersion: z.number().int().positive(), expectedStatus: legalStatus });
export const legalTransition = z.strictObject({ expectedVersion: z.number().int().positive(), expectedStatus: legalStatus, action: z.enum(["review", "reviewed", "return", "approve", "authorize", "publish", "withdraw", "archive"]) });
export const labels: Record<(typeof legalTypes)[number], string> = {
  NOTICE: "Aviso legal", PRIVACY: "Política de privacidad", COOKIES: "Política de cookies", TERMS: "Condiciones de uso",
  INTELLECTUAL_PROPERTY: "Propiedad intelectual", ACCESSIBILITY: "Accesibilidad",
};
