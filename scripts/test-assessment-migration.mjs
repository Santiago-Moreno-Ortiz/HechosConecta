import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";

const source = new URL(process.env.DATABASE_URL ?? "");
if (source.hostname !== "127.0.0.1") throw new Error("Se requiere PostgreSQL local.");
const name = "hechos_test_" + randomBytes(8).toString("hex");
const root = new pg.Client({ connectionString: source.href });
await root.connect();
await root.query(`CREATE DATABASE "${name}"`);
await root.end();
source.pathname = "/" + name;
const db = new pg.Client({ connectionString: source.href });
await db.connect();
try {
  const migrations = (await readdir("prisma/migrations", { withFileTypes: true })).filter(x => x.isDirectory()).map(x => x.name).sort();
  if (migrations.length !== 9 || migrations[7] !== "202612200001_assessments") throw new Error("Historial inesperado.");
  for (const migration of migrations.slice(0, 7)) await db.query(await readFile(`prisma/migrations/${migration}/migration.sql`, "utf8"));
  const course = randomUUID(), lesson = randomUUID(), media = randomUUID();
  await db.query(`INSERT INTO "SiteSettings" (id, "platformName", language, "timeZone", "updatedAt") VALUES (1, 'Institución ficticia', 'es-ES', 'Europe/Madrid', now())`);
  await db.query(`INSERT INTO "User" (id, name, email, "updatedAt") VALUES ('migration-user', 'Prueba ficticia', 'migration@example.test', now())`);
  await db.query(`INSERT INTO "AuditLog" (id, event, result) VALUES ('migration-audit', 'test', 'ok')`);
  await db.query(`INSERT INTO "MediaResource" (id, title, kind, origin, provider, "externalId", status, "updatedAt") VALUES ($1, 'Vídeo ficticio', 'VIDEO', 'EXTERNAL', 'YOUTUBE', 'abc12345678', 'READY', now())`, [media]);
  await db.query(`INSERT INTO "Course" (id, title, slug, summary, description, objectives, status, "updatedAt") VALUES ($1, 'Curso ficticio', 'migracion', 'Resumen', 'Descripción', ARRAY[]::text[], 'PUBLISHED', now())`, [course]);
  await db.query(`INSERT INTO "Lesson" (id, "courseId", title, position, "videoId", "updatedAt") VALUES ($1, $2, 'Lección ficticia', 1, $3, now())`, [lesson, course, media]);
  const tables = ["SiteSettings", "User", "AuditLog", "MediaResource", "Course", "Lesson"];
  async function snapshot() { const rows = []; for (const table of tables) rows.push((await db.query(`SELECT to_jsonb(t) - 'externalQuestionnaireUrl' - 'externalQuestionnaireLabel' AS row FROM "${table}" t ORDER BY id`)).rows); return JSON.stringify(rows); }
  const before = await snapshot();
  await db.query(await readFile(`prisma/migrations/${migrations[7]}/migration.sql`, "utf8"));
  if (await snapshot() !== before) throw new Error("Se alteraron registros anteriores.");
  const questionnaire = randomUUID(), version = randomUUID();
  await db.query(`INSERT INTO "Questionnaire" (id, "lessonId", "updatedAt") VALUES ($1, $2, now())`, [questionnaire, lesson]);
  await db.query(`INSERT INTO "AssessmentVersion" (id, "questionnaireId", number, status, title, instructions, "publishedAt") VALUES ($1, $2, 1, 'PUBLISHED', 'Histórico', '', now())`, [version, questionnaire]);
  await db.query(`INSERT INTO "AssessmentAttempt" (id, "versionId", "userId") VALUES ($1, $2, 'migration-user')`, [randomUUID(), version]);
  await db.query(`INSERT INTO "LessonProgress" (id, "userId", "lessonId", "contentRef", intervals, "updatedAt") VALUES ($1, 'migration-user', $2, $3, '[]', now())`, [randomUUID(), lesson, `video:${media}`]);
  await db.query(`UPDATE "SiteSettings" SET "primaryColor" = '#18293a', version = 3 WHERE id = 1`);
  tables.push("Questionnaire", "AssessmentVersion", "AssessmentAttempt", "LessonProgress");
  const beforeMvp = await snapshot();
  await db.query(await readFile(`prisma/migrations/${migrations[8]}/migration.sql`, "utf8"));
  if (await snapshot() !== beforeMvp) throw new Error("La migración MVP alteró datos o personalizaciones existentes.");
  console.log("Migración MVP: diez tablas anteriores conservadas, incluidas personalización e intentos.");
  console.log("Migración incremental y conservación de seis tablas verificadas en base aislada", name);
} finally { await db.end(); }
