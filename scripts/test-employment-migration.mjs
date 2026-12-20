import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { Client } from "pg";

const source = new URL(process.env.DATABASE_URL ?? "");
if (source.hostname !== "127.0.0.1") throw new Error("La prueba de migración requiere PostgreSQL local.");
const databaseName = "hechos_migration_" + randomBytes(8).toString("hex");
const adminUrl = new URL(source);
adminUrl.pathname = "/postgres";
const admin = new Client({ connectionString: adminUrl.href });
const isolatedUrl = new URL(source);
isolatedUrl.pathname = "/" + databaseName;
let target;
try {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${databaseName}"`);
  target = new Client({ connectionString: isolatedUrl.href });
  await target.connect();
  const folders = (await readdir("prisma/migrations", { withFileTypes: true }))
    .filter(item => item.isDirectory()).map(item => item.name).sort();
  const employment = "202612220001_employment_offers";
  assert.equal(folders.at(-1), employment, "La migración de empleo debe ser la última.");
  assert.equal(folders.length, 10, "Se conservan nueve migraciones anteriores y se añade una.");
  for (const folder of folders.slice(0, -1)) {
    await target.query(await readFile(`prisma/migrations/${folder}/migration.sql`, "utf8"));
  }
  const before = {
    settings: await target.query(`INSERT INTO "SiteSettings" ("platformName","language","timeZone","updatedAt") VALUES ('Portal previo','es-ES','Europe/Madrid',now()) RETURNING *`),
  };
  await target.query(`INSERT INTO "User" ("id","name","email","role","updatedAt") VALUES ('admin-migration','Cuenta preservada','admin-migration@example.test','admin',now())`);
  await target.query(`INSERT INTO "AuditLog" ("id","event","actorId","result","metadata") VALUES ('audit-migration','before-employment','admin-migration','ok','{"sentinel":"preserve"}')`);
  before.user = await target.query(`SELECT * FROM "User" ORDER BY "id"`);
  before.audit = await target.query(`SELECT * FROM "AuditLog" ORDER BY "id"`);
  await target.query(await readFile(`prisma/migrations/${employment}/migration.sql`, "utf8"));
  const after = {
    settings: await target.query(`SELECT * FROM "SiteSettings" ORDER BY "id"`),
    user: await target.query(`SELECT * FROM "User" ORDER BY "id"`),
    audit: await target.query(`SELECT * FROM "AuditLog" ORDER BY "id"`),
  };
  assert.deepEqual(after.settings.rows, before.settings.rows);
  assert.deepEqual(after.user.rows, before.user.rows);
  assert.deepEqual(after.audit.rows, before.audit.rows);
  const table = await target.query(`SELECT to_regclass('"EmploymentOffer"') AS name`);
  assert.equal(table.rows[0].name, '"EmploymentOffer"');
  console.log("Migración incremental: las filas de SiteSettings, User y AuditLog se conservaron byte a byte en PostgreSQL aislado.");
} finally {
  if (target) await target.end();
  if (admin.readyForQuery) {
    await admin.query(`DROP DATABASE IF EXISTS "${databaseName}"`);
    await admin.end();
  }
}
