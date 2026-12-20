import { describe, expect, it } from "vitest";
import { employmentAction, employmentOfferFilters, employmentOfferInput } from "../src/modules/employment/contracts";

const valid = {
  title: "Orientador comunitario", organization: "Asociación de prueba", location: "Burgos",
  mode: "HYBRID", schedule: "FULL_TIME", contractType: null,
  description: "Acompañamiento y orientación.", requirements: "Experiencia de atención.", benefits: null,
  applicationUrl: "https://jobs.example.test/apply", deadline: null,
};

describe("contrato de ofertas laborales", () => {
  it("acepta una oferta con solo los campos obligatorios y normaliza espacios", () => {
    expect(employmentOfferInput.parse({ ...valid, title: "  Orientador comunitario  " })).toMatchObject({
      title: "Orientador comunitario", contractType: null, benefits: null, deadline: null,
    });
  });

  it.each([
    "http://jobs.example.test", "javascript:alert(1)", "data:text/html,x",
    "https://person:secret@jobs.example.test", "https://jobs.example.test/<iframe>",
    "https://jobs.example.test/a\\b", "https://jobs.example.test/a b",
  ])("rechaza el enlace inseguro %s", applicationUrl => {
    expect(employmentOfferInput.safeParse({ ...valid, applicationUrl }).success).toBe(false);
  });

  it("rechaza fechas inexistentes, enum inválido y claves inesperadas", () => {
    expect(employmentOfferInput.safeParse({ ...valid, deadline: "2026-02-30" }).success).toBe(false);
    expect(employmentOfferInput.safeParse({ ...valid, mode: "REMOTEISH" }).success).toBe(false);
    expect(employmentOfferInput.safeParse({ ...valid, status: "PUBLISHED" }).success).toBe(false);
  });

  it("valida los filtros y limita las acciones de estado", () => {
    expect(employmentOfferFilters.parse({ page: "2", size: "50", q: "orientación" })).toMatchObject({ page: 2, size: 50 });
    expect(employmentOfferFilters.safeParse({ page: "0" }).success).toBe(false);
    expect(employmentAction.safeParse("publish").success).toBe(true);
    expect(employmentAction.safeParse("delete").success).toBe(false);
  });
});
