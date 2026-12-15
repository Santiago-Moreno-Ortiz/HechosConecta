import { expect, it } from "vitest";
import { GET } from "../src/app/api/health/route";
import { isReady } from "../src/modules/health/readiness";

it("confirma que el proceso está vivo", async () => {
  const response = GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

it("está listo cuando la consulta termina", async () => {
  expect(await isReady(async () => {})).toBe(true);
});

it("absorbe el error de conexión", async () => {
  expect(await isReady(async () => { throw new Error("fallo simulado"); })).toBe(false);
});
