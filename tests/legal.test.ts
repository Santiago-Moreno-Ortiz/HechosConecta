import { describe, expect, it } from "vitest";
import { legalCreate, legalEdit, legalTransition } from "../src/modules/legal/contracts";
import { templates } from "../src/modules/legal/templates";

describe("documentos legales", () => {
  it("valida campos y rechaza privilegios o tamaños no permitidos", () => {
    const input = { type: "NOTICE", title: "Aviso", content: "Texto", sources: "Fuente", legalNotes: "Pendiente" };
    expect(legalCreate.safeParse(input).success).toBe(true);
    expect(legalCreate.safeParse({ ...input, status: "PUBLISHED" }).success).toBe(false);
    expect(legalCreate.safeParse({ ...input, content: "x".repeat(40001) }).success).toBe(false);
    expect(legalEdit.safeParse({ title: "Aviso", content: "Texto", sources: "Fuente", legalNotes: "Pendiente", expectedVersion: 0, expectedStatus: "DRAFT" }).success).toBe(false);
    expect(legalTransition.safeParse({ expectedVersion: 1, expectedStatus: "DRAFT", action: "other" }).success).toBe(false);
  });
  it("identifica todas las plantillas como borradores pendientes", () => {
    expect(Object.values(templates)).toHaveLength(6);
    for (const text of Object.values(templates)) expect(text).toContain("BORRADOR INTERNO");
  });
});
