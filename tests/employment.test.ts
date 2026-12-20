import { describe, expect, it } from "vitest";
import { employmentAction, employmentOfferFilters, employmentOfferInput } from "../src/modules/employment/contracts";
import { madridToday, parseEmploymentCatalogParams } from "../src/modules/employment/public-contracts";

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

  it("normaliza filtros públicos y calcula el día de vigencia según Europe/Madrid", () => {
    expect(parseEmploymentCatalogParams({ q: "  educadora  ", modalidad: "REMOTE", jornada: "OTHER", pagina: "4" }))
      .toMatchObject({ q: "educadora", mode: "REMOTE", schedule: "OTHER", requested: 4 });
    expect(parseEmploymentCatalogParams({ modalidad: "invalid", orden: "x", pagina: "-1" }))
      .toMatchObject({ mode: "", sort: "recientes", requested: 1 });
    expect(madridToday(new Date("2026-12-18T23:30:00.000Z")).toISOString()).toBe("2026-12-19T00:00:00.000Z");
  });
});
