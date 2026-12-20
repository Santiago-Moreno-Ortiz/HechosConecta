import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada.");
const db = database();
afterAll(() => db.$disconnect());

it("recupera ofertas y auditoría después de reiniciar Next.js", async () => {
  const event = await db.auditLog.findFirst({ where: { event: "employment.offer-archived" }, orderBy: { createdAt: "desc" } });
  const offerId = event?.metadata && typeof event.metadata === "object" && "offerId" in event.metadata ? event.metadata.offerId : null;
  expect(typeof offerId).toBe("string");
  const offer = await db.employmentOffer.findUnique({ where: { id: String(offerId) }, include: { responsibleAdmin: true } });
  expect(offer).not.toBeNull();
  expect(offer?.responsibleAdmin.role).toBe("admin");
  expect(await db.auditLog.count({ where: { event: { startsWith: "employment.offer-" }, metadata: { path: ["offerId"], equals: offer?.id } } })).toBeGreaterThan(0);
});
