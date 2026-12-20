import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada.");
const db = database();
afterAll(() => db.$disconnect());

it("conserva las filas que alimentan los indicadores del panel después de reiniciar Next.js", async () => {
  expect(await db.course.count({ where: { title: { startsWith: "Panel curso" } } })).toBe(3);
  expect(await db.lessonProgress.count({ where: { lesson: { course: { title: "Panel curso publicado ficticio" } } } })).toBe(2);
  expect(await db.mediaResource.count({ where: { title: { startsWith: "Panel recurso" } } })).toBe(3);
  expect(await db.employmentOffer.count({ where: { title: { startsWith: "Panel oferta" } } })).toBe(4);
});
