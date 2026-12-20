import { randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada.");
const db = database(), origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("Chrome muestra un error seguro cuando falla PostgreSQL aislado y recupera el panel al restablecerlo", async () => {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  await engine(db).api.createUser({ body: { name: "Administrador recuperación de panel", email, password, role: "admin" } });
  const login = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(login.status).toBe(200);
  expect(login.headers.getSetCookie().length).toBeGreaterThan(0);
  const directory = await mkdtemp(join(tmpdir(), "hechos-admin-error-"));
  const ready = join(directory, "error-visible"), restored = join(directory, "database-restored");
  let child: ReturnType<typeof spawn> | undefined;
  let tableRenamed = false;
  let output = "", errors = "";
  try {
    // Base efímera creada por el runner: solo se interrumpe esta dependencia de informe.
    await db.$executeRawUnsafe('ALTER TABLE "Course" RENAME TO "Course_phase10_error_test"');
    tableRenamed = true;
    child = spawn(process.execPath, ["scripts/test-admin-dashboard-error-browser.mjs"], {
      env: { ...process.env, HECHOS_ERROR_READY: ready, HECHOS_ERROR_RESTORED: restored, HECHOS_SCREENSHOTS_DIR: directory },
      stdio: ["pipe", "pipe", "pipe"],
    });
    child.stdout?.setEncoding("utf8").on("data", chunk => { output += chunk; });
    child.stderr?.setEncoding("utf8").on("data", chunk => { errors += chunk; });
    child.stdin?.end(JSON.stringify({ base: origin, email, password }));
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      try { await readFile(ready); break; }
      catch { if (child.exitCode !== null) throw new Error(`Chrome terminó antes de mostrar el error. ${errors} ${output}`); await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    expect(await readFile(ready, "utf8")).toBe("visible");
    await db.$executeRawUnsafe('ALTER TABLE "Course_phase10_error_test" RENAME TO "Course"');
    tableRenamed = false;
    expect(await db.course.count()).toBeGreaterThanOrEqual(0);
    await writeFile(restored, "restaurada");
    const [code, signal] = await once(child, "exit") as [number | null, NodeJS.Signals | null];
    expect(code, errors || output).toBe(0);
    expect(signal).toBeNull();
    expect(output).toContain("Error temporal mostrado sin detalles internos; tras restablecer PostgreSQL aislado, la recarga recuperó el panel.");
  } finally {
    if (tableRenamed) await db.$executeRawUnsafe('ALTER TABLE "Course_phase10_error_test" RENAME TO "Course"');
    if (child && child.exitCode === null && child.signalCode === null) { child.kill("SIGTERM"); await once(child, "exit"); }
  }
}, 45_000);
