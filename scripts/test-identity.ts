import "dotenv/config";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { database } from "../src/lib/database";

// Nunca usar DATABASE_URL habitual: exigir un servidor dedicado y una base de control explícitos.
const source = new URL(process.env.HECHOS_TEST_DATABASE_URL ?? "");
if (source.protocol !== "postgresql:" || source.hostname !== "127.0.0.1" || source.port !== "55432" || source.pathname !== "/hechos_test_control" || source.search || source.hash) {
  throw new Error("HECHOS_TEST_DATABASE_URL debe apuntar al PostgreSQL dedicado 127.0.0.1:55432/hechos_test_control.");
}
const suffix = randomBytes(8).toString("hex");
const name = "hechos_test_" + suffix;
// database() lee DATABASE_URL; solo se apunta a la base de control expresamente aislada.
process.env.DATABASE_URL = source.href;
await database().$executeRawUnsafe('CREATE DATABASE "' + name + '"');
await database().$disconnect();
source.pathname = "/" + name;
const listener = createServer();
listener.listen(0, "127.0.0.1");
await once(listener, "listening");
const address = listener.address();
if (!address || typeof address === "string") throw new Error("Puerto no disponible.");
await new Promise<void>(resolve => listener.close(() => resolve()));
const port = address.port;
const origin = "http://127.0.0.1:" + port;
const env = { ...process.env, DATABASE_URL: source.href, AUTH_TEST_DB: name, BETTER_AUTH_URL: origin,
  BETTER_AUTH_SECRET: randomBytes(48).toString("base64url"), SMTP_HOST: "127.0.0.2", SMTP_PORT: "1025", SMTP_USER: "", SMTP_PASSWORD: "", HECHOS_TEST_MAILPIT: "1",
  SMTP_FROM: "pruebas@hechos.test", TEMP_PASSWORD_HOURS: "24",
  INSTITUTION_ASSET_DIR: await mkdtemp(join(tmpdir(), "hechos-institution-test-")),
  MEDIA_ASSET_DIR: await mkdtemp(join(tmpdir(), "hechos-media-test-")), MEDIA_VIDEO_MAX_MIB: "4",
  MEDIA_IMAGE_MAX_MIB: "10", MEDIA_PDF_MAX_MIB: "20", MEDIA_VTT_MAX_MIB: "1", MEDIA_LIBRARY_MAX_MIB: "10240" };
function run(binary: string, args: string[]) {
  const result = spawnSync("node_modules/.bin/" + binary, args, { env, stdio: "inherit" });
  if (result.status !== 0) throw new Error("Falló " + binary);
}
run("prisma", ["migrate", "deploy"]);
run("prisma", ["db", "seed"]);
const migrationCheck = spawnSync(process.execPath, ["scripts/test-employment-migration.mjs"], { env, stdio: "inherit" });
if (migrationCheck.status !== 0) throw new Error("Falló la comprobación incremental de la migración de empleo.");
const legalMigrationCheck = spawnSync(process.execPath, ["scripts/test-legal-migration.mjs"], { env, stdio: "inherit" });
if (legalMigrationCheck.status !== 0) throw new Error("Falló la comprobación incremental de la migración legal.");
async function startServer() {
  const server = spawn("node_modules/.bin/next", ["start", "-H", "127.0.0.1", "-p", String(port)], { env, stdio: "inherit" });
  try {
    for (let i = 0; i < 80; i++) {
      if (await fetch(origin + "/api/ready").then(r => r.ok, () => false)) return server;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error("El servidor de pruebas no arrancó.");
  } catch (error) {
    server.kill("SIGTERM");
    throw error;
  }
}

async function stopServer(server: Awaited<ReturnType<typeof startServer>>) {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = once(server, "exit");
  server.kill("SIGTERM");
  await exited;
}

let server = await startServer();
try {
  const visualGroup = process.env.HECHOS_VISUAL_GROUP;
  const groups: Record<string, string[]> = {
    A: ["tests/database.test.ts", "tests/identity.test.ts"],
    B: ["tests/identity.test.ts"],
    C: ["tests/institution.integration.test.ts"],
    D: ["tests/media.integration.test.ts"],
    E: ["tests/media.integration.test.ts", "tests/training-mvp.integration.test.ts", "tests/learning.integration.test.ts"],
    F: ["tests/employment.integration.test.ts"],
    G: ["tests/admin-dashboard.integration.test.ts"],
    H: ["tests/admin-reports.integration.test.ts"],
    I: ["tests/admin-dashboard-error.integration.test.ts"],
    J: ["tests/security-headers.integration.test.ts"],
    K: ["tests/legal.integration.test.ts"],
    L: ["tests/privacy.integration.test.ts"],
    M: ["tests/legal-authority.integration.test.ts"],
    N: ["tests/consent.integration.test.ts"],
    O: ["tests/training-continuity.integration.test.ts"],
    P: ["tests/role-browser.integration.test.ts"],
  };
  const suites = visualGroup ? groups[visualGroup] : undefined;
  if (visualGroup && !suites) throw new Error("HECHOS_VISUAL_GROUP debe ser A, B, C, D, E, F, G, H, I, J, K, L, M, N, O o P.");
  const failedSuites: string[] = [];
  const runSuite = (paths: string[]) => {
    try { run("vitest", ["run", ...paths, "--reporter=verbose"]); }
    catch { failedSuites.push(paths.join(", ")); }
  };
  if (visualGroup === "E") {
    // Mantener estas dos suites seriales: ambas crean sesiones de prueba y comparten el servidor aislado.
    for (const suite of suites ?? []) runSuite([suite]);
  } else if (suites) runSuite(suites);
  else {
    runSuite(["tests/database.test.ts", "tests/identity.test.ts"]);
    runSuite(["tests/institution.integration.test.ts"]);
    runSuite(["tests/media.integration.test.ts"]);
    runSuite(["tests/assessments.integration.test.ts"]);
    runSuite(["tests/learning.integration.test.ts"]);
    runSuite(["tests/attempts.integration.test.ts"]);
    runSuite(["tests/training-mvp.integration.test.ts"]);
    runSuite(["tests/employment.integration.test.ts"]);
    runSuite(["tests/admin-dashboard.integration.test.ts"]);
    runSuite(["tests/admin-reports.integration.test.ts"]);
    runSuite(["tests/admin-dashboard-error.integration.test.ts"]);
    runSuite(["tests/security-headers.integration.test.ts"]);
    runSuite(["tests/training-continuity.integration.test.ts"]);
    runSuite(["tests/privacy.integration.test.ts"]);
    runSuite(["tests/legal-authority.integration.test.ts"]);
    runSuite(["tests/legal.integration.test.ts"]);
    if (process.env.HECHOS_CONSENT_TEST === "1") runSuite(["tests/consent.integration.test.ts"]);
  }
  if (visualGroup) {
    console.log(`Grupo ${visualGroup} ejecutado en PostgreSQL aislado.`);
  } else {
  const body = await (await fetch(origin + "/login")).text();
  const logo = /<img[^>]+src="(\/api\/institution\/assets\/[^"]+)"/.exec(body)?.[1];
  if (!body.includes("Portal de prueba tras reiniciar") || !logo) throw new Error("No se publicó la configuración de prueba.");
  const assetUrl = origin + logo;
  const before = Buffer.from(await (await fetch(assetUrl)).arrayBuffer());
  await stopServer(server);
  run("prisma", ["db", "seed"]);
  server = await startServer();
  const result = await fetch(assetUrl);
  const current = await (await fetch(origin + "/login")).text();
  if (result.status !== 200 || !before.equals(Buffer.from(await result.arrayBuffer())) || !current.includes("Portal de prueba tras reiniciar")) {
    throw new Error("La configuración publicada o la imagen se perdió al repetir el seed y reiniciar.");
  }
  console.log("Persistencia institucional verificada después de repetir el seed y reiniciar Next.js.");
  runSuite(["tests/media-restart.integration.test.ts"]);
  runSuite(["tests/assessments-restart.integration.test.ts"]);
  runSuite(["tests/employment-restart.integration.test.ts"]);
  runSuite(["tests/admin-dashboard-restart.integration.test.ts"]);
  runSuite(["tests/legal-restart.integration.test.ts"]);
  if (process.env.HECHOS_CONSENT_TEST === "1") runSuite(["tests/consent-restart.integration.test.ts"]);
  }
  if (failedSuites.length) throw new Error("Suites de integración fallidas: " + failedSuites.join("; "));
} finally {
  await stopServer(server);
}
