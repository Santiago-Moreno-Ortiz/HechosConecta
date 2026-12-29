import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { afterAll, expect, it } from "vitest";
import { database } from "../src/lib/database";
import { engine } from "../src/modules/auth/engine";
import { mayProcessOptional, consentTestFixtureAvailable } from "../src/modules/consent/service";

const name = process.env.AUTH_TEST_DB ?? "", url = new URL(process.env.DATABASE_URL ?? "");
if (!/^hechos_test_[0-9a-f]{16}$/.test(name) || url.pathname !== "/" + name || url.hostname !== "127.0.0.1" || url.port !== "55432" || process.env.HECHOS_CONSENT_TEST !== "1") throw new Error("Se requiere base y autorización de pruebas aisladas.");
const db = database(), origin = process.env.BETTER_AUTH_URL!, path = "/api/cuenta/consentimientos";
afterAll(() => db.$disconnect());
async function account(role: "admin" | "user", restartFixture = false) {
  const email = restartFixture ? `${name}@example.test` : `${randomUUID()}@example.test`;
  const password = restartFixture ? `${name}-SoloPrueba-9!x` : randomBytes(24).toString("base64url");
  const { user } = await engine(db).api.createUser({ body: { name: "Participante ficticio", email, password, role } });
  const response = await fetch(origin + "/api/auth/sign-in/email", { method: "POST", headers: { origin, connection: "close", "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  expect(response.status).toBe(200);
  return { user, email, password, cookie: response.headers.getSetCookie().map(item => item.split(";")[0]).join("; ") };
}
function get(cookie = "") { return fetch(origin + path, { headers: { cookie, connection: "close" } }); }
function post(cookie: string, body: unknown, requestOrigin = origin) { return fetch(origin + path, { method: "POST", headers: { origin: requestOrigin, cookie, connection: "close", "content-type": "application/json" }, body: JSON.stringify(body) }); }
async function allowed(cookie: string) {
  const previous = process.env.NODE_ENV;
  Reflect.set(process.env, "NODE_ENV", "production");
  try { return await mayProcessOptional(new Headers({ cookie }), "integration_fixture"); }
  finally { Reflect.set(process.env, "NODE_ENV", previous); }
}
const choice = (action: "GRANT" | "WITHDRAW", expectedRevision: number, noticeVersion = 1) => ({ purposeId: "integration_fixture", action, expectedRevision, noticeVersion });
it("protege elecciones individuales, conserva evidencias y revoca el tratamiento ficticio", async () => {
  expect(consentTestFixtureAvailable()).toBe(true);
  const a = await account("user", true), b = await account("user"), admin = await account("admin");
  expect((await get()).status).toBe(401);
  expect((await post("", choice("GRANT", 0))).status).toBe(401);
  expect((await (await get(a.cookie)).json()).purposes).toEqual([]);
  const id = randomUUID();
  await db.consentPurpose.create({ data: { id: "integration_fixture", currentVersion: 1, enabled: false, notices: { create: { id, version: 1, title: "Finalidad ficticia de integración", description: "Solo se usa en la base aislada <img src=x onerror=alert(1)>.", consequences: "No se conecta con terceros.", approvedAt: new Date(Date.now() - 1000) } } } });
  expect((await (await get(a.cookie)).json()).purposes).toEqual([]);
  expect((await post(a.cookie, choice("GRANT", 0))).status).toBe(403);
  expect((await post(a.cookie, { ...choice("GRANT", 0), purposeId: "desconocida" })).status).toBe(404);
  expect((await post(a.cookie, choice("GRANT", 0), "https://fuera.example")).status).toBe(403);
  expect((await post(admin.cookie, { ...choice("GRANT", 0), userId: a.user.id })).status).toBe(400);
  await db.consentPurpose.update({ where: { id: "integration_fixture" }, data: { enabled: true } });
  expect(await allowed(a.cookie)).toBe(false);
  const concurrent = await Promise.all([post(a.cookie, choice("GRANT", 0)), post(a.cookie, choice("GRANT", 0))]);
  expect(concurrent.map(x => x.status).sort()).toEqual([200, 409]);
  expect(await allowed(a.cookie)).toBe(true);
  expect(await allowed(b.cookie)).toBe(false);
  expect((await (await get(b.cookie)).json()).purposes[0].revision).toBe(0);
  const otherQuery = await fetch(origin + path + "?userId=" + a.user.id, { headers: { cookie: b.cookie, connection: "close" } });
  expect((await otherQuery.json()).purposes[0].revision).toBe(0);
  await db.consentPurpose.update({ where: { id: "integration_fixture" }, data: { enabled: false } });
  expect(await allowed(a.cookie)).toBe(false);
  expect((await (await get(a.cookie)).json()).purposes[0].withdrawable).toBe(true);
  expect((await post(a.cookie, choice("WITHDRAW", 1))).status).toBe(200);
  const repeated = await post(a.cookie, choice("WITHDRAW", 2));
  expect(repeated.status).toBe(200);
  expect((await repeated.json()).changed).toBe(false);
  expect(await allowed(a.cookie)).toBe(false);
  const disabledHistory = (await (await get(a.cookie)).json()).purposes[0];
  expect(disabledHistory.enabled).toBe(false);
  expect(disabledHistory.history).toHaveLength(2);
  await db.consentPurpose.update({ where: { id: "integration_fixture" }, data: { enabled: true } });
  expect((await post(a.cookie, choice("GRANT", 2))).status).toBe(200);
  const notice2 = await db.consentNotice.create({ data: { id: randomUUID(), purposeId: "integration_fixture", version: 2, title: "Finalidad ficticia de integración", description: "Información ficticia revisada.", consequences: "No se conecta con terceros.", approvedAt: new Date(Date.now() - 1000) } });
  await db.consentPurpose.update({ where: { id: "integration_fixture" }, data: { currentVersion: 2 } });
  await expect(db.consentPurpose.update({ where: { id: "integration_fixture" }, data: { currentVersion: 1 } })).rejects.toThrow();
  expect(await allowed(a.cookie)).toBe(false);
  expect((await post(a.cookie, choice("GRANT", 3, 1))).status).toBe(409);
  expect((await post(a.cookie, choice("WITHDRAW", 3, 2))).status).toBe(200);
  expect((await post(a.cookie, choice("GRANT", 4, 2))).status).toBe(200);
  const events = await db.consentEvent.findMany({ where: { userId: a.user.id }, orderBy: { revision: "asc" } });
  expect(events.map(item => item.action)).toEqual(["GRANT", "WITHDRAW", "GRANT", "WITHDRAW", "GRANT"]);
  expect(events[3].noticeId).toBe(notice2.id);
  expect(events[3].relatedGrantId).toBe(events[2].id);
  await expect(db.consentEvent.update({ where: { id: events[0].id }, data: { action: "WITHDRAW" } })).rejects.toThrow();
  await expect(db.consentEvent.delete({ where: { id: events[0].id } })).rejects.toThrow();
  await expect(db.consentNotice.update({ where: { id }, data: { description: "alterado" } })).rejects.toThrow();
  const audit = await db.auditLog.findMany({ where: { actorId: a.user.id, event: { startsWith: "consent." } } });
  expect(audit).toHaveLength(5);
  expect(JSON.stringify(audit)).not.toContain("Información ficticia revisada");
  await db.consentNotice.create({ data: { id: randomUUID(), purposeId: "integration_fixture", version: 3, title: "Texto ficticio sin aprobar", description: "No debe ofrecerse.", consequences: "No hay tratamiento." } });
  await db.consentPurpose.update({ where: { id: "integration_fixture" }, data: { currentVersion: 3 } });
  expect(await allowed(a.cookie)).toBe(false);
  expect((await post(a.cookie, choice("GRANT", 5, 2))).status).toBe(403);
  expect((await post(a.cookie, choice("WITHDRAW", 5, 2))).status).toBe(200);
  await db.consentNotice.create({ data: { id: randomUUID(), purposeId: "integration_fixture", version: 4, title: "Finalidad ficticia de integración", description: "Información ficticia para prueba.", consequences: "No se conecta con terceros.", approvedAt: new Date(Date.now() - 1000) } });
  await db.consentPurpose.update({ where: { id: "integration_fixture" }, data: { currentVersion: 4 } });
  expect((await post(a.cookie, choice("GRANT", 6, 4))).status).toBe(200);
  if (process.env.HECHOS_VISUAL_TEST === "1") {
    const browser = spawnSync(process.execPath, ["scripts/test-consent-browser.mjs"], { input: JSON.stringify({ base: origin, account: a }), encoding: "utf8", env: process.env, timeout: 120000 });
    expect(browser.status, browser.stderr || browser.stdout).toBe(0);
    expect(await db.auditLog.count({ where: { actorId: a.user.id, event: "preference.theme.changed" } })).toBeGreaterThan(0);
  }
  expect(await allowed(a.cookie)).toBe(true);
}, 150000);
