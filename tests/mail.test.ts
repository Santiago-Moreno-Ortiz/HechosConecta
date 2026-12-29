import { afterEach, describe, expect, it, vi } from "vitest";
import { resetMailer } from "../src/modules/auth/mail";

const mocks = vi.hoisted(() => ({ createTransport: vi.fn(() => ({ verify: vi.fn(), sendMail: vi.fn() })) }));
vi.mock("nodemailer", () => ({ default: { createTransport: mocks.createTransport } }));
vi.mock("../src/modules/auth/config", () => ({ settings: () => ({ origin: "http://127.0.0.1:3000", local: true }) }));

afterEach(() => { vi.unstubAllEnvs(); mocks.createTransport.mockClear(); });

describe("aislamiento del correo de prueba", () => {
  function configure(host: string, testMode?: string) {
    vi.stubEnv("SMTP_HOST", host);
    vi.stubEnv("SMTP_PORT", "1025");
    vi.stubEnv("SMTP_FROM", "pruebas@hechos.test");
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASSWORD", "");
    vi.stubEnv("HECHOS_TEST_MAILPIT", testMode);
  }
  it("permite el buzón aislado solo con el marcador de pruebas", () => {
    configure("127.0.0.2", "1");
    resetMailer();
    expect(mocks.createTransport).toHaveBeenCalledWith(expect.objectContaining({ host: "127.0.0.2", requireTLS: false }));
  });
  it("rechaza el buzón aislado sin marcador y sin credenciales", () => {
    configure("127.0.0.2");
    expect(() => resetMailer()).toThrow("Falta configurar SMTP.");
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });
  it("conserva la captura local existente", () => {
    configure("127.0.0.1");
    resetMailer();
    expect(mocks.createTransport).toHaveBeenCalledWith(expect.objectContaining({ host: "127.0.0.1", requireTLS: false }));
  });
});
