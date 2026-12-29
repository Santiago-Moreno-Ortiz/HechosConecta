import { describe, expect, it } from "vitest";
import { isAuthorizationEffective, type InstitutionalAuthorization } from "../src/modules/legal/authorization-policy";

const now = new Date("2026-12-24T12:00:00Z");
const grant: InstitutionalAuthorization = {
  subjectId: "persona", verifiedById: "verificador", entity: "ASOCIACIÓN HECHOS",
  permission: "APPROVE", evidenceReference: "referencia de prueba",
  designatedAt: new Date("2026-12-01T00:00:00Z"), verifiedAt: new Date("2026-12-02T00:00:00Z"),
  validUntil: null, revokedAt: null,
};
const effective = (value: InstitutionalAuthorization, subject = "persona") => isAuthorizationEffective(value, subject, "APPROVE", now);

describe("reglas preliminares de autorización institucional", () => {
  it("exige identidad, alcance y evidencia de una designación verificada", () => {
    expect(effective(grant)).toBe(true);
    expect(effective(grant, "otra-persona")).toBe(false);
    expect(effective({ ...grant, permission: "PUBLISH" })).toBe(false);
    expect(effective({ ...grant, evidenceReference: "  " })).toBe(false);
    expect(effective({ ...grant, entity: "otra entidad" })).toBe(false);
    expect(effective({ ...grant, verifiedById: grant.subjectId })).toBe(false);
  });
  it("rechaza revocación, vencimiento y fechas inválidas o futuras", () => {
    expect(effective({ ...grant, revokedAt: now })).toBe(false);
    expect(effective({ ...grant, validUntil: now })).toBe(false);
    expect(effective({ ...grant, verifiedAt: new Date("2027-01-01") })).toBe(false);
    expect(effective({ ...grant, designatedAt: new Date("invalid") })).toBe(false);
    expect(effective({ ...grant, validUntil: new Date("invalid") })).toBe(false);
    expect(effective({ ...grant, verifiedAt: new Date("2026-11-01") })).toBe(false);
  });
});
