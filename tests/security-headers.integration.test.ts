import { expect, it } from "vitest";

const origin = process.env.BETTER_AUTH_URL!;

it("aplica cabeceras de seguridad a páginas y sondas sin bloquear los reproductores", async () => {
  for (const path of ["/login", "/api/health", "/api/ready", "/api/media/00000000-0000-4000-8000-000000000000"]) {
    const response = await fetch(origin + path);
    expect([200, 401]).toContain(response.status);
    expect(response.headers.get("x-powered-by")).toBeNull();
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(response.headers.get("permissions-policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(response.headers.get("content-security-policy")).toContain("form-action 'self'");
  }
  // frame-src no tiene restricción/default-src: los reproductores de YouTube y Vimeo mantienen su carga explícita bajo demanda.
  const policy = (await fetch(origin + "/login")).headers.get("content-security-policy") ?? "";
  expect(policy).not.toMatch(/(?:^|;\s*)(?:default-src|frame-src)\b/);
}, 10_000);
