import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { expect, it } from "vitest";
import { sanitizeImage, readImage } from "../src/modules/settings/assets";
import { colorIssues, contrast, defaultInstitution, institutionSchema, palette } from "../src/modules/settings/institution";
import { localStorage } from "../src/modules/settings/storage";

it("normaliza los tres colores, rechaza claves ajenas y valida enlaces web", () => {
  expect(institutionSchema.parse({ ...defaultInstitution, primaryColor: "#142D40" }).primaryColor).toBe("#142d40");
  for (const officialUrl of ["javascript:alert(1)", "data:text/html,x", "https://persona:clave@example.test", "//example.test"]) {
    expect(institutionSchema.safeParse({ ...defaultInstitution, officialUrl }).success).toBe(false);
  }
  expect(institutionSchema.safeParse({ ...defaultInstitution, version: 2 }).success).toBe(false);
  expect(institutionSchema.safeParse({ ...defaultInstitution, accentColor: "red; display:none" }).success).toBe(false);
});

it("valida contraste en fondos claros y oscuros y calcula el color de texto del fondo", () => {
  expect(colorIssues(defaultInstitution)).toEqual([]);
  expect(colorIssues({ ...defaultInstitution, secondaryColor: "#fefefe" }).map(issue => issue.field)).toContain("secondaryColor");
  expect(defaultInstitution).toMatchObject({ primaryColor: "#69b2e6", secondaryColor: "#17628f", accentColor: "#eaf5fc" });
  expect(palette(defaultInstitution)["--brand-primary"]).toBe("#69b2e6");
  expect(palette(defaultInstitution)["--brand-secondary"]).toBe("#17628f");
  expect(palette(defaultInstitution)["--brand-accent"]).toBe("#eaf5fc");
  expect(contrast(palette(defaultInstitution)["--hero"], palette(defaultInstitution)["--on-hero"])).toBeGreaterThanOrEqual(4.5);
  expect(contrast(palette(defaultInstitution)["--action-light"], "#eaf5fc")).toBeGreaterThanOrEqual(4.5);
  for (const primaryColor of ["#fafafa", "#000034", "#789abc"]) {
    const tokens = palette({ ...defaultInstitution, primaryColor });
    expect(contrast(tokens["--hero"], tokens["--on-hero"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens["--action-dark"], tokens["--on-action-dark"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens["--action-hover-dark"], tokens["--on-action-dark"])).toBeGreaterThanOrEqual(4.5);
  }
});

it("mantiene contraste de acciones y hover con colores institucionales extremos sin alterar la marca", () => {
  for (const secondaryColor of ["#000000", "#ffffff", "#ffcc00", "#ff00ff", "#17628f", "#353535", "#008000"]) {
    const result = palette({ ...defaultInstitution, secondaryColor });
    expect(result["--brand-secondary"]).toBe(secondaryColor);
    for (const surface of ["#ffffff", "#eaf5fc", "#dceaf1"]) expect(contrast(result["--action-light"], surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(result["--action-light"], result["--on-action-light"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(result["--action-hover-light"], result["--on-action-light"])).toBeGreaterThanOrEqual(4.5);
    for (const surface of ["#142b40", "#213d54", "#1a344b", "#324c60"]) expect(contrast(result["--action-dark"], surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(result["--action-dark"], result["--on-action-dark"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(result["--action-hover-dark"], result["--on-action-dark"])).toBeGreaterThanOrEqual(4.5);
    for (const primaryColor of ["#000000", "#ffffff", "#69b2e6", secondaryColor]) {
      const selected = palette({ ...defaultInstitution, primaryColor, secondaryColor });
      expect(contrast(selected["--hero-selected"], primaryColor)).toBeGreaterThanOrEqual(3);
      expect(contrast(selected["--hero-selected"], selected["--on-hero-selected"])).toBeGreaterThanOrEqual(4.5);
    }
  }
});

it.each(["jpeg", "png", "webp"] as const)("decodifica y recodifica %s, elimina metadatos y prepara un favicon PNG", async format => {
  const original = await sharp({ create: { width: 110, height: 70, channels: 3, background: "#28637b" } })
    .withExif({ IFD0: { Artist: "Prueba ficticia" } }).toFormat(format).toBuffer();
  const result = await sanitizeImage(original, "logoId");
  const metadata = await sharp(result.data).metadata();
  expect(metadata.format).toBe("webp");
  expect(metadata.exif).toBeUndefined();
  const favicon = await sanitizeImage(original, "faviconId");
  expect([favicon.contentType, favicon.width, favicon.height]).toEqual(["image/png", 48, 48]);
});

it("rechaza ejecutables, SVG, archivos dañados, dimensiones y tamaño excesivos", async () => {
  for (const file of [Buffer.from("#!/bin/sh"), Buffer.from("<svg/>"), Buffer.from("texto")]) {
    await expect(sanitizeImage(file, "logoId")).rejects.toMatchObject({ status: 415 });
  }
  const fakePng = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  await expect(sanitizeImage(fakePng, "logoId")).rejects.toMatchObject({ status: 422 });
  const big = await sharp({ create: { width: 4300, height: 4000, channels: 3, background: "#28637b" } }).png().toBuffer();
  await expect(sanitizeImage(big, "logoId")).rejects.toMatchObject({ status: 422 });
  const body = new Uint8Array(2 * 1024 * 1024 + 1);
  await expect(readImage(new Request("http://example.test", { method: "POST", body }), "logoId"))
    .rejects.toMatchObject({ status: 413 });
});

it("el almacenamiento local rechaza rutas, no sobrescribe y conserva el archivo al reconstruirse", async () => {
  const root = await mkdtemp(join(tmpdir(), "hechos-asset-unit-"));
  const store = localStorage(root);
  const id = randomUUID();
  await expect(store.read("../datos")).rejects.toThrow();
  await expect(store.write("../../test", Buffer.from("rechazada"))).rejects.toThrow();
  await store.write(id, Buffer.from("prueba"));
  await expect(store.write(id, Buffer.from("otra"))).rejects.toMatchObject({ code: "EEXIST" });
  expect(await localStorage(root).size(id)).toBe(6);
  expect(await readFile(join(root, id + ".image"), "utf8")).toBe("prueba");
});
