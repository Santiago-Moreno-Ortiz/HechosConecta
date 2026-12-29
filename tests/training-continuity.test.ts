import { describe, expect, it } from "vitest";
import { classifyContinuity, hasBlockedExternal } from "../src/modules/training/continuity";

describe("continuidad con reproductores externos bloqueados", () => {
  it("distingue ausencia de material y documentos cuya equivalencia no está verificada", () => {
    const video = { origin: "EXTERNAL", provider: "YOUTUBE" } as const;
    expect(classifyContinuity({ video, documents: [] })).toBe("EXTERNAL_WITHOUT_ALTERNATIVE");
    expect(classifyContinuity({ video, documents: [{}] })).toBe("EXTERNAL_WITH_UNVERIFIED_DOCUMENTS");
    expect(hasBlockedExternal({ video, documents: [{}] })).toBe(true);
  });
  it("no considera el vídeo local ni una lección documental como dependencia externa", () => {
    expect(hasBlockedExternal({ video: { origin: "LOCAL", provider: null }, documents: [] })).toBe(false);
    expect(hasBlockedExternal({ video: null, documents: [{}] })).toBe(false);
  });
});
