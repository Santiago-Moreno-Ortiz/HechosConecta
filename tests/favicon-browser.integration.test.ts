import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
const url = new URL(process.env.DATABASE_URL ?? "");
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || url.hostname !== "127.0.0.1" || url.port !== "55432" || url.pathname !== `/${name}`) throw new Error("Usa una base de pruebas aislada.");
const db = database(), base = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());

it("muestra el favicon oficial en todas las páginas y no aplica una personalización anterior", async () => {
  async function account(role: "admin" | "user") {
    const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
    await engine(db).api.createUser({ body: { name: "Cuenta ficticia", email, password, role } });
    return { email, password };
  }
  const admin = await account("admin"), user = await account("user");
  const id = randomUUID();
  await db.institutionalAsset.create({ data: { id, slot: "faviconId", contentType: "image/png", bytes: 1, width: 48, height: 48, publishedAt: new Date() } });
  await db.siteSettings.update({ where: { id: 1 }, data: { faviconId: id } });
  const result = spawnSync(process.execPath, ["scripts/test-favicon-browser.mjs"], { input: JSON.stringify({ base, admin, user, customId: id }), encoding: "utf8", timeout: 120_000 });
  expect(result.status, result.stderr || result.stdout).toBe(0);
  console.log(result.stdout.trim());
}, 130_000);
