import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) {
  throw new Error("La prueba de reinicio requiere la base aislada.");
}
const db = database();
afterAll(() => db.$disconnect());

it("recupera tras reiniciar el vídeo, subtítulos asociados, portada e historial institucional", async () => {
  const base = process.env.BETTER_AUTH_URL!;
  const email = "media-reinicio@example.test";
  const password = randomBytes(24).toString("base64url");
  await engine(db).api.createUser({ body: { email, password, role: "admin", name: "Reinicio ficticio" } });
  const login = await fetch(base + "/api/auth/sign-in/email", {
    method: "POST", headers: { origin: base, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  expect(login.status).toBe(200);
  const cookie = login.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  const item = await db.mediaResource.findFirstOrThrow({ where: { title: "Vídeo local de prueba", status: "READY" }, include: { tracks: true } });
  expect(item.tracks).toHaveLength(1);
  expect(item.coverId).toBeTruthy();
  for (const id of [item.id, item.coverId!, item.tracks[0].resourceId]) {
    const result = await fetch(base + "/api/media/" + id, { headers: { cookie } });
    expect(result.status).toBe(200);
    const original = await readFile(join(process.env.MEDIA_ASSET_DIR!, id + ".media"));
    expect(Buffer.from(await result.arrayBuffer())).toEqual(original);
  }
  expect(await db.institutionVersion.count()).toBeGreaterThan(1);
  const course = await db.course.findUniqueOrThrow({ where: { slug: "curso-concurrente" }, include: { lessons: true } });
  expect(course.status).toBe("PUBLISHED");
  expect(course.lessons).toHaveLength(1);
  expect(course.lessons[0].videoId).toBeTruthy();
  expect((await fetch(base + "/formacion/curso-concurrente", { headers: { cookie } })).status).toBe(200);
});
