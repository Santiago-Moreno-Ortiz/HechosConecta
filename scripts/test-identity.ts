import "dotenv/config";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { database } from "../src/lib/database";

const source = new URL(process.env.DATABASE_URL ?? "");
if (source.hostname !== "127.0.0.1") throw new Error("Las pruebas requieren PostgreSQL local.");
const suffix = randomBytes(8).toString("hex");
const name = "hechos_test_" + suffix;
await database().$executeRawUnsafe('CREATE DATABASE "' + name + '"');
await database().$disconnect();
source.pathname = "/" + name;
const listener = createServer();
listener.listen(0, "127.0.0.1");
await once(listener, "listening");
const address = listener.address();
if (!address || typeof address === "string") throw new Error("Puerto no disponible.");
await new Promise<void>(resolve => listener.close(() => resolve()));
const origin = "http://127.0.0.1:" + address.port;
const env = { ...process.env, DATABASE_URL: source.href, AUTH_TEST_DB: name, BETTER_AUTH_URL: origin,
  BETTER_AUTH_SECRET: randomBytes(48).toString("base64url"), SMTP_HOST: "127.0.0.1", SMTP_PORT: "1025",
  SMTP_FROM: "pruebas@hechos.test", TEMP_PASSWORD_HOURS: "24" };
function run(binary: string, args: string[]) {
  const result = spawnSync("node_modules/.bin/" + binary, args, { env, stdio: "inherit" });
  if (result.status !== 0) throw new Error("Falló " + binary);
}
run("prisma", ["migrate", "deploy"]);
run("prisma", ["db", "seed"]);
const server = spawn("node_modules/.bin/next", ["start", "-H", "127.0.0.1", "-p", String(address.port)], { env, stdio: "inherit" });
try {
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) {
    ready = await fetch(origin + "/api/ready").then(r => r.ok, () => false);
    if (!ready) await new Promise(r => setTimeout(r, 100));
  }
  if (!ready) throw new Error("El servidor de pruebas no arrancó.");
  run("vitest", ["run", "tests/database.test.ts", "tests/identity.test.ts", "--reporter=verbose"]);
} finally {
  server.kill("SIGTERM");
}
