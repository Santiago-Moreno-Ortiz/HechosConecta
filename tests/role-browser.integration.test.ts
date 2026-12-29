import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada.");
const db = database(), base = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());

it("verifica sesiones reales, navegación, vistas previas y accesibilidad de ambos roles", async () => {
  async function account(role: "admin" | "user") {
    const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
    const { user } = await engine(db).api.createUser({ body: { name: "Cuenta ficticia", email, password, role } });
    return { id: user.id, email, password };
  }
  const admin = await account("admin"), member = await account("user");
  const courseId = randomUUID();
  await db.course.create({ data: { id: courseId, actorId: admin.id, slug: `visual-${courseId}`, title: "Curso ficticio de roles", summary: "Resumen ficticio", description: "Descripción ficticia", objectives: [], status: "DRAFT" } });
  const result = spawnSync(process.execPath, ["scripts/test-role-browser.mjs"], {
    input: JSON.stringify({ base, admin, member, courseId }), encoding: "utf8", timeout: 180_000,
  });
  expect(result.status, result.stderr || result.stdout).toBe(0);
  console.log(result.stdout.trim());
}, 190_000);
