import { describe, expect, it } from "vitest";
import { externalMediaPrivacyState } from "../src/modules/media/external-privacy";

describe("reproductores externos sin información jurídica aprobada", () => {
  it("mantiene ambos proveedores en espera sin activar conexiones", () => {
    expect(externalMediaPrivacyState("YOUTUBE", "DemoAbc1_2-")).toBe("INFORMACION_PENDIENTE");
    expect(externalMediaPrivacyState("VIMEO", "12345678")).toBe("INFORMACION_PENDIENTE");
  });
  it("bloquea datos incompletos o inválidos", () => {
    expect(externalMediaPrivacyState(null, null)).toBe("BLOQUEADO");
    expect(externalMediaPrivacyState("VIMEO", "../otro")).toBe("BLOQUEADO");
  });
});
