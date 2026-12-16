import { randomBytes } from "node:crypto";
import { appendFile, readFile } from "node:fs/promises";

const path = new URL("../.env", import.meta.url);
const template = await readFile(new URL("../.env.example", import.meta.url), "utf8");
const existing = await readFile(path, "utf8").catch(error => {
  if (error.code === "ENOENT") return "";
  throw error;
});
const keys = new Set(existing.split(/\r?\n/).map(line => line.split("=")[0]));
const missing = template.split("\n").filter(line => /^[A-Z_]+=/.test(line) && !keys.has(line.split("=")[0]));
if (missing.some(line => line.includes("REEMPLAZAR")) && keys.has("POSTGRES_PASSWORD")) {
  throw new Error("Completa manualmente la conexión existente de PostgreSQL.");
}
if (missing.length) {
  const values = missing.join("\n").replaceAll("REEMPLAZAR", randomBytes(32).toString("hex"))
    .replace("GENERAR_SECRETO_AUTH", randomBytes(48).toString("base64url"));
  await appendFile(path, "\n" + values + "\n", { mode: 0o600 });
}
console.log("Entorno local preparado.");
