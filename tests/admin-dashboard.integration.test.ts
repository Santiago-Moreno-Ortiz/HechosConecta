import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
import { adminDashboardSummary } from "../src/modules/admin/dashboard";
import { madridToday } from "../src/modules/employment/public-contracts";

const name = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + name) throw new Error("Usa la base aislada.");
const db = database(), origin = process.env.BETTER_AUTH_URL!;
afterAll(() => db.$disconnect());

async function account(role: "admin" | "user", displayName: string) {
  const email = `${randomUUID()}@example.test`, password = randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: displayName, email, password, role } });
  const response = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(response.status).toBe(200);
  return { user, email, password, cookie: response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ") };
}

it("agrega indicadores reales de dominios y protege el resumen administrativo", async () => {
  const admin = await account("admin", "Panel admin ficticio");
  const baseline = await adminDashboardSummary(admin.user);
  const participant = await account("user", "Participante panel ficticio");
  const before = await adminDashboardSummary(admin.user);
  expect(before.users).toMatchObject({ total: baseline.users.total + 1, active: baseline.users.active + 1, disabled: baseline.users.disabled, recent30Days: baseline.users.recent30Days + 1 });
  expect(before.training).toEqual(baseline.training);
  expect(before.multimedia).toEqual(baseline.multimedia);
  expect(before.employment).toEqual(baseline.employment);
  expect((await fetch(origin + "/admin", { redirect: "manual" })).status).toBe(307);
  const participantPage = await fetch(origin + "/admin", { headers: { cookie: participant.cookie }, redirect: "manual" });
  expect(participantPage.status).toBe(307);
  expect(participantPage.headers.get("location")).toBe("/inicio");
  const renderedDashboard = await fetch(origin + "/admin", { headers: { cookie: admin.cookie } });
  expect(renderedDashboard.status).toBe(200);
  const dashboardHtml = await renderedDashboard.text();
  expect(dashboardHtml).toContain("Usuarios registrados");
  expect(dashboardHtml).toContain("Sesión de");
  expect(dashboardHtml).toContain("Privacidad y derechos");
  expect(dashboardHtml).toContain("Cambiar contraseña");
  expect((dashboardHtml.match(/<main\b/g) ?? [])).toHaveLength(1);
  if (baseline.training.total === 0) expect(dashboardHtml).toContain("Todavía no hay cursos registrados.");
  if (baseline.multimedia.total === 0) expect(dashboardHtml).toContain("Todavía no hay recursos multimedia registrados.");
  if (baseline.employment.total === 0) expect(dashboardHtml).toContain("Todavía no hay ofertas registradas.");
  expect(dashboardHtml).not.toContain(admin.email);
  await expect(adminDashboardSummary(participant.user)).rejects.toMatchObject({ status: 403 });

  await db.user.update({ where: { id: participant.user.id }, data: { banned: true } });
  const today = madridToday(), yesterday = new Date(today.getTime() - 86_400_000), now = new Date();
  const publishedCourseId = randomUUID(), completedLessonId = randomUUID();
  await db.course.create({ data: {
    id: publishedCourseId, slug: `panel-10-published-${randomUUID()}`, title: "Panel curso publicado ficticio", summary: "Prueba", description: "Prueba", objectives: [], status: "PUBLISHED", actorId: admin.user.id,
    lessons: { create: { id: completedLessonId, title: "Lección con progreso ficticio", position: 1 } },
  } });
  await db.course.createMany({ data: [
    { id: randomUUID(), slug: `panel-10-draft-${randomUUID()}`, title: "Panel curso borrador", summary: "Prueba", description: "Prueba", objectives: [], status: "DRAFT", actorId: admin.user.id },
    { id: randomUUID(), slug: `panel-10-archived-${randomUUID()}`, title: "Panel curso archivado", summary: "Prueba", description: "Prueba", objectives: [], status: "ARCHIVED", actorId: admin.user.id },
  ] });
  await db.lessonProgress.create({ data: {
    id: randomUUID(), userId: participant.user.id, lessonId: completedLessonId, contentRef: `document:${randomUUID()}`,
    intervals: [], positionMs: 0, completedAt: now,
  } });
  await db.lessonProgress.create({ data: {
    id: randomUUID(), userId: participant.user.id, lessonId: completedLessonId, contentRef: `video:${randomUUID()}`,
    intervals: [], positionMs: 0,
  } });

  const readyId = randomUUID(), archivedId = randomUUID();
  await db.mediaResource.createMany({ data: [
    { id: readyId, title: "Panel recurso disponible", kind: "VIDEO", origin: "LOCAL", status: "READY", mime: "video/mp4", bytes: 1000, previewBytes: 100, durationMs: 1000, width: 640, height: 360 },
    { id: archivedId, title: "Panel recurso archivado", kind: "IMAGE", origin: "LOCAL", status: "ARCHIVED", mime: "image/webp", bytes: 2000, previewBytes: 200, width: 800, height: 600, archivedAt: now },
    { id: randomUUID(), title: "Panel recurso externo", kind: "VIDEO", origin: "EXTERNAL", status: "READY", provider: "YOUTUBE", externalId: "paneltest" },
  ] });

  const offer = (id: string, title: string, status: "DRAFT" | "PUBLISHED" | "ARCHIVED", deadline: Date | null) => ({
    id, title, organization: "Organización ficticia", location: "Burgos", mode: "REMOTE" as const, schedule: "FULL_TIME" as const,
    description: "Descripción de prueba", requirements: "Requisitos de prueba", applicationUrl: "https://jobs.example.test/panel", status,
    deadline, publishedAt: status === "PUBLISHED" || status === "ARCHIVED" ? now : null, responsibleAdminId: admin.user.id,
  });
  await db.employmentOffer.createMany({ data: [
    offer(randomUUID(), "Panel oferta vencida", "PUBLISHED", yesterday),
    offer(randomUUID(), "Panel oferta vigente", "PUBLISHED", today),
    offer(randomUUID(), "Panel oferta borrador", "DRAFT", null),
    offer(randomUUID(), "Panel oferta archivada", "ARCHIVED", null),
  ] });

  const summary = await adminDashboardSummary(admin.user, now);
  expect(summary).toMatchObject({
    users: { total: before.users.total, active: before.users.active - 1, disabled: before.users.disabled + 1, recent30Days: before.users.recent30Days },
    training: { total: before.training.total + 3, published: before.training.published + 1, draft: before.training.draft + 1, archived: before.training.archived + 1, participantsWithProgress: before.training.participantsWithProgress + 1, completedLessons: before.training.completedLessons + 1 },
    multimedia: { total: before.multimedia.total + 3, available: before.multimedia.available + 2, archived: before.multimedia.archived + 1, storedBytes: before.multimedia.storedBytes + 3300 },
    employment: { total: before.employment.total + 4, published: before.employment.published + 2, draft: before.employment.draft + 1, archived: before.employment.archived + 1, publishedExpired: before.employment.publishedExpired + 1, publishedCurrent: before.employment.publishedCurrent + 1 },
  });
  expect(JSON.stringify(summary)).not.toContain(admin.email);
  expect(JSON.stringify(summary)).not.toContain(participant.email);
  expect(JSON.stringify(summary)).not.toContain(readyId);
});

it.runIf(process.env.HECHOS_VISUAL_TEST === "1")("Chrome presenta los indicadores reales con ambos temas y tamaños", async () => {
  const admin = await account("admin", "Panel Chrome ficticio");
  const expected = await adminDashboardSummary(admin.user);
  const result = spawnSync(process.execPath, ["scripts/test-admin-dashboard-browser.mjs"], {
    input: JSON.stringify({ base: origin, email: admin.email, password: admin.password, expected }), encoding: "utf8", timeout: 120_000,
    env: { ...process.env, HECHOS_SCREENSHOTS_DIR: mkdtempSync(join(tmpdir(), "hechos-dashboard-shots-")) },
  });
  expect(result.status, result.stderr || result.stdout).toBe(0);
}, 120_000);
