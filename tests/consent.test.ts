import { afterEach, describe, expect, it, vi } from "vitest";
import { choiceInput } from "../src/modules/consent/contracts";
import { consentTestFixtureAvailable } from "../src/modules/consent/service";

afterEach(() => vi.unstubAllEnvs());

describe("contrato de consentimiento", () => {
  const valid = { purposeId: "prueba", action: "GRANT", expectedRevision: 0, noticeVersion: 1 };
  it("acepta una acción específica y una versión explícita", () => {
    expect(choiceInput.safeParse(valid).success).toBe(true);
    expect(choiceInput.safeParse({ ...valid, action: "WITHDRAW" }).success).toBe(true);
  });
  it("rechaza identidades ajenas, versiones inválidas y acciones ambiguas", () => {
    expect(choiceInput.safeParse({ ...valid, userId: "otra-persona" }).success).toBe(false);
    expect(choiceInput.safeParse({ ...valid, expectedRevision: -1 }).success).toBe(false);
    expect(choiceInput.safeParse({ ...valid, noticeVersion: 0 }).success).toBe(false);
    expect(choiceInput.safeParse({ ...valid, action: "ACCEPT_ALL" }).success).toBe(false);
  });
  it("no permite la finalidad de prueba en una base habitual aunque se configure la bandera", () => {
    vi.stubEnv("HECHOS_CONSENT_TEST", "1");
    vi.stubEnv("AUTH_TEST_DB", "hechos_test_0123456789abcdef");
    vi.stubEnv("DATABASE_URL", "postgresql://127.0.0.1:5433/hechos_conecta");
    expect(consentTestFixtureAvailable()).toBe(false);
  });
  it("mantiene desactivada la finalidad ficticia sin la bandera explícita", () => {
    vi.stubEnv("HECHOS_CONSENT_TEST", "0");
    vi.stubEnv("AUTH_TEST_DB", "hechos_test_0123456789abcdef");
    vi.stubEnv("DATABASE_URL", "postgresql://127.0.0.1:55432/hechos_test_0123456789abcdef");
    expect(consentTestFixtureAvailable()).toBe(false);
  });
});
