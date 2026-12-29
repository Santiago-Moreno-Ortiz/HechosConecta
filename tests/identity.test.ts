import { registerManagementTests } from "./users.integration";
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as smtp from "../src/modules/auth/mail";
import { dispatch } from "../src/modules/auth/http";
import { bootstrap } from "../src/modules/auth/accounts";
import { database } from "../src/lib/database";

const dbName = process.env.AUTH_TEST_DB ?? "";
if (!/^hechos_test_[0-9a-f]{16}$/.test(dbName) || new URL(process.env.DATABASE_URL ?? "").pathname !== "/" + dbName) {
  throw new Error("Usa npm run test:integration para crear una base aislada.");
}
const base = process.env.BETTER_AUTH_URL!;
const localAlias = base.replace("://127.0.0.1:", "://localhost:");
const unique = dbName.slice(-16);
const adminEmail = "admin-" + unique + "@example.test";
const memberEmail = "joven-" + unique + "@example.test";
const key = () => randomBytes(24).toString("base64url");
const adminKey = key(), newKey = key(), resetKey = key();
let adminCookie = "", memberCookie = "", secondCookie = "", temporary = "", id = "", token = "";
let snapshot = "";
const db = database();

function post(path: string, body: unknown, cookie = "", origin = base) {
  return fetch(base + "/api/auth/" + path, { method: "POST", redirect: "manual",
    headers: { origin, cookie, "content-type": "application/json" }, body: JSON.stringify(body) });
}
function get(path: string, cookie = "") {
  return fetch(base + path, { headers: { cookie }, redirect: "manual" });
}
const signIn = (email: string, password: string) => post("sign-in/email", { email, password });
function cookieOf(r: Response) {
  expect(r.status).toBe(200);
  const headers = r.headers.getSetCookie();
  expect(headers.some(value => /HttpOnly/i.test(value) && /Secure/i.test(value) && /SameSite=Lax/i.test(value))).toBe(true);
  return headers.map(value => value.split(";")[0]).join("; ");
}
function updateTheme(theme: string, cookie = "", origin = base, extra = {}) {
  return fetch(base + "/api/preferences/theme", {
    method: "POST",
    headers: { origin, cookie, "content-type": "application/json" },
    body: JSON.stringify({ theme, ...extra }),
  });
}
const requestReset = (email: string) => post("request-password-reset", { email });
const reset = (token: string, value: string) => post("reset-password", { token, newPassword: value, confirmation: value });
async function mailToken() {
  const mailbox = "http://127.0.0.2:8025/api/v1";
  const results = await (await fetch(mailbox + "/search?query=" + encodeURIComponent("to:" + memberEmail))).json();
  expect(results.messages.length).toBeGreaterThan(0);
  const mail = await (await fetch(mailbox + "/message/" + results.messages[0].ID)).json();
  expect(mail.To[0].Address).toBe(memberEmail);
  const match = String(mail.Text).match(/\/restablecer-contrasena#([A-Za-z0-9_-]+)/);
  expect(Boolean(match)).toBe(true);
  return match![1];
}

describe("identidad privada por HTTP", () => {
  beforeAll(async () => { snapshot = JSON.stringify(await db.siteSettings.findMany()); });
  afterAll(async () => { await db.$disconnect(); });
  it("01–02 • el bootstrap concurrente crea exactamente un administrador", async () => {
    const input = { email: adminEmail, name: "Administración ficticia", password: adminKey };
    const results = await Promise.allSettled([bootstrap(input), bootstrap(input)]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.user.count({ where: { role: "admin" } })).toBe(1);
    await expect(bootstrap(input)).rejects.toThrow("Ya existe");
  });
  it("05 • registro público bloqueado", async () => {
    expect((await post("sign-up/email", {})).status).toBe(403);
  });
  it("06,11,15 • login ADMIN, cookie segura, sesión persistente y acceso", async () => {
    const login = await signIn(adminEmail, adminKey);
    adminCookie = cookieOf(login);
    expect((await login.json()).next).toBe("/admin");
    expect(await db.session.count()).toBe(1);
    const persisted = await db.session.findFirstOrThrow();
    expect(persisted.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(8 * 3600000);
    expect(persisted.expiresAt.getTime() - Date.now()).toBeGreaterThan(7.9 * 3600000);
    expect((await get("/api/admin", adminCookie)).status).toBe(200);
    expect((await get("/admin", adminCookie)).status).toBe(200);
    for (const path of ["/inicio", "/formacion", "/empleo", "/historial"]) expect((await get(path, adminCookie)).headers.get("location")).toBe("/admin");
    expect((await get("/api/inicio", adminCookie)).status).toBe(403);
    expect((await get("/api/historial", adminCookie)).status).toBe(403);
    const lesson = "/api/formacion/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002";
    expect((await get(lesson + "/progreso", adminCookie)).status).toBe(403);
    expect((await get(lesson + "/intentos", adminCookie)).status).toBe(403);
    for (const [path, method] of [["/progreso", "POST"], ["/progreso", "PATCH"], ["/intentos", "POST"], ["/intentos/00000000-0000-4000-8000-000000000003/entregar", "POST"]]) {
      expect((await fetch(base + lesson + path, { method, headers: { origin: base, cookie: adminCookie, "content-type": "application/json" }, body: "{}" })).status).toBe(403);
    }
    expect((await get("/cuenta/privacidad", adminCookie)).status).toBe(200);
  });
  it("03–04,10 • alta privada normalizada, hash y duplicado", async () => {
    const response = await post("members/create", { email: " " + memberEmail.toUpperCase() + " " }, adminCookie);
    expect(response.status).toBe(201);
    ({ temporaryPassword: temporary, id } = await response.json());
    const user = await db.user.findUniqueOrThrow({ where: { email: memberEmail }, include: { accounts: true } });
    expect(user.role).toBe("user");
    expect(Boolean(user.accounts[0].password && user.accounts[0].password !== temporary)).toBe(true);
    expect((await post("members/create", { email: memberEmail }, adminCookie)).status).toBe(409);
  });
  it("07–08 • contraseña incorrecta y correo desconocido indistinguibles", async () => {
    const a = await signIn(memberEmail, key()), b = await signIn("nadie@example.test", key());
    expect([a.status, b.status]).toEqual([401, 401]);
    expect(await a.text()).toBe(await b.text());
  });
  it("normaliza la entrada desde localhost y mantiene el origen estricto en la API", async () => {
    for (const path of ["/login?referencia=local", "/admin/usuarios", "/restablecer-contrasena"]) {
      const response = await fetch(localAlias + path, { redirect: "manual" });
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(base + path);
      expect(response.headers.get("cache-control")).toContain("no-store");
    }

    const login = await fetch(localAlias + "/login");
    expect(login.status).toBe(200);
    expect(login.url).toBe(base + "/login");

    const direct = await fetch(localAlias + "/api/auth/sign-in/email", {
      method: "POST",
      redirect: "manual",
      headers: { origin: localAlias, "Content-Type": "application/json" },
      body: "{}",
    });
    expect(direct.status).toBe(403);
    expect(await direct.json()).toEqual({ error: "Origen no permitido." });
  });
  it("13 • páginas redirigen a login y API devuelve 401", async () => {
    for (const path of ["/inicio", "/admin", "/cambiar-contrasena"]) expect((await get(path)).headers.get("location")).toBe("/login");
    expect((await get("/api/inicio")).status).toBe(401);
    expect((await post("members/create", { email: memberEmail })).status).toBe(401);
  });
  it("16,31 • campos privilegiados y operaciones administrativas cerradas", async () => {
    expect((await post("members/create", { email: "otro@example.test", role: "admin" }, adminCookie)).status).toBe(400);
    for (const path of ["admin/set-role", "admin/remove-user", "admin/impersonate-user", "admin/create-user", "update-user"]) {
      expect((await post(path, {}, adminCookie)).status).toBe(403);
    }
  });
  it("17–19 • sesión temporal restringida incluso en peticiones directas", async () => {
    const response = await signIn(memberEmail, temporary);
    memberCookie = cookieOf(response);
    expect((await response.json()).next).toBe("/cambiar-contrasena");
    secondCookie = cookieOf(await signIn(memberEmail, temporary));
    expect((await post("request-password-reset", { email: memberEmail }, memberCookie)).status).toBe(403);
    expect((await get("/inicio", memberCookie)).headers.get("location")).toBe("/cambiar-contrasena");
    expect((await get("/admin", memberCookie)).headers.get("location")).toBe("/cambiar-contrasena");
    expect((await get("/api/inicio", memberCookie)).status).toBe(403);
    expect((await get("/api/admin", memberCookie)).status).toBe(403);
    expect((await updateTheme("dark", memberCookie)).status).toBe(403);
  });
  it("20 • la credencial temporal caducada bloquea login y sesión previa", async () => {
    const where = { id };
    await db.user.update({ where, data: { temporaryUntil: new Date(Date.now() - 1000) } });
    expect((await signIn(memberEmail, temporary)).status).toBe(401);
    expect((await get("/api/inicio", memberCookie)).status).toBe(403);
    await db.user.update({ where, data: { temporaryUntil: new Date(Date.now() + 3600000) } });
  });
  it("21–23 • cambio confirmado, contraseña anterior inválida y sesiones revocadas", async () => {
    const change = (old: string, value: string) => post("change-password", { currentPassword: old, newPassword: value, confirmation: value }, memberCookie);
    expect((await change(temporary, temporary)).status).toBe(400);
    expect((await change(key(), newKey)).status).toBe(400);
    expect((await get("/api/inicio", memberCookie)).status).toBe(403);
    expect((await change(temporary, newKey)).status).toBe(200);
    expect((await get("/api/inicio", secondCookie)).status).toBe(401);
    expect((await signIn(memberEmail, temporary)).status).toBe(401);
    const login = await signIn(memberEmail, newKey);
    memberCookie = cookieOf(login);
    expect((await login.json()).next).toBe("/inicio");
  });
  it("14,31 • USER limitado al portal", async () => {
    expect((await get("/inicio", memberCookie)).status).toBe(200);
    expect((await get("/cuenta/privacidad", memberCookie)).status).toBe(200);
    expect((await get("/admin", memberCookie)).headers.get("location")).toBe("/inicio");
    expect((await get("/api/admin/formacion", memberCookie)).status).toBe(403);
    expect((await get("/api/admin", memberCookie)).status).toBe(403);
    expect((await post("members/deactivate", { id }, memberCookie)).status).toBe(403);
  });
  it("24–25,27 • solicitud genérica, correo en Mailpit y rechazo por caducidad", async () => {
    const response = await requestReset(memberEmail);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(await (await requestReset("sin-cuenta@example.test")).text());
    token = await mailToken();
    await db.verification.updateMany({ where: { value: id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await reset(token, resetKey)).status).toBe(400);
  });
  it("26,28 • solo un restablecimiento concurrente, revoca la sesión", async () => {
    expect((await requestReset(memberEmail)).status).toBe(200);
    token = await mailToken();
    expect((await reset(token, newKey)).status).toBe(400);
    const results = await Promise.all([reset(token, resetKey), reset(token, resetKey)]);
    expect(results.map(r => r.status).sort()).toEqual([200, 400]);
    expect((await reset(token, key())).status).toBe(400);
    expect((await get("/api/inicio", memberCookie)).status).toBe(401);
    memberCookie = cookieOf(await signIn(memberEmail, resetKey));
  });
  it("12 • logout invalida el token persistido", async () => {
    expect((await post("sign-out", {}, memberCookie)).status).toBe(200);
    expect((await get("/api/inicio", memberCookie)).status).toBe(401);
  });
  it("09,30 • desactivación impide autenticación y revoca sesiones", async () => {
    // La ventana de login ya se probó con varias credenciales en la misma cuenta.
    const other = "baja-" + unique + "@example.test";
    const created = await (await post("members/create", { email: other }, adminCookie)).json();
    const old = cookieOf(await signIn(other, created.temporaryPassword));
    expect((await post("members/deactivate", { id: created.id }, adminCookie)).status).toBe(200);
    expect((await get("/api/inicio", old)).status).toBe(401);
    expect((await signIn(other, created.temporaryPassword)).status).toBe(401);
    expect(await db.session.count({ where: { userId: created.id } })).toBe(0);
  });
  it("29 • límites persistentes de login y recuperación por correo normalizado", async () => {
    for (let i = 0; i < 8; i++) expect((await signIn("limite@example.test", key())).status).toBe(401);
    expect((await signIn("LIMITE@example.test", key())).status).toBe(429);
    for (let i = 0; i < 4; i++) expect((await requestReset("limite@example.test")).status).toBe(200);
    expect((await requestReset("LIMITE@example.test")).status).toBe(429);
    expect(await db.rateLimit.count()).toBeGreaterThan(0);
  });
  it("32–35 • auditoría mínima, SiteSettings conservada y sondas saludables", async () => {
    const logs = await db.auditLog.findMany();
    const events = new Set(logs.map(row => row.event));
    for (const name of ["admin.created","account.created","login.success","login.failed","logout","password.changed","password.recovered","account.deactivated","sessions.revoked"]) expect(events.has(name)).toBe(true);
    for (const value of [temporary, adminKey, token, memberCookie, newKey, resetKey]) expect(Boolean(value) && !JSON.stringify(logs).includes(value)).toBe(true);
    expect(JSON.stringify(await db.siteSettings.findMany())).toBe(snapshot);
    for (const path of ["/api/health", "/api/ready"]) expect((await get(path)).status).toBe(200);
  });
  it("un rechazo SMTP tras generar el token revierte toda la operación", async () => {
    const before = await db.verification.count();
    const mailer = vi.spyOn(smtp, "resetMailer").mockReturnValue({
      verify: async () => true,
      send: async () => { throw new Error("Fallo SMTP de prueba"); },
    });
    try {
      const path = "request-password-reset";
      const response = await dispatch(new Request(base + "/api/auth/" + path, {
        method: "POST", headers: { origin: base, "content-type": "application/json" },
        body: JSON.stringify({ email: adminEmail }),
      }), path);
      expect(response.status).toBe(503);
      expect(await db.verification.count()).toBe(before);
    } finally { mailer.mockRestore(); }
  });
  it("formularios públicos con etiquetas, acción y contenido institucional", async () => {
    for (const path of ["/login", "/recuperar-contrasena", "/restablecer-contrasena"]) {
      const response = await get(path);
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain("Hechos Conecta");
      expect(html).toContain("<label");
      expect(html).toContain("<button");
    }
  });
  it("36 • rechaza origen ajeno y destinos de redirección del cliente", async () => {
    expect((await post("sign-out", {}, adminCookie, "https://otro.example")).status).toBe(403);
    expect((await post("sign-in/email", { email: adminEmail, password: adminKey, callbackURL: "https://otro.example" })).status).toBe(400);
  });
  it("restringe la preferencia a la cuenta autenticada y la recupera en una nueva sesión", async () => {
    expect((await updateTheme("dark")).status).toBe(401);
    expect((await updateTheme("invalid", adminCookie)).status).toBe(400);
    expect((await updateTheme("dark", adminCookie, "https://otro.example")).status).toBe(403);
    expect((await updateTheme("dark", adminCookie, base, { userId: id })).status).toBe(400);
    const saved = await updateTheme("dark", adminCookie);
    expect(saved.status).toBe(200);
    expect(saved.headers.get("cache-control")).toBe("no-store");
    expect((await db.user.findUniqueOrThrow({ where: { email: adminEmail } })).theme).toBe("dark");
    expect((await db.user.findUniqueOrThrow({ where: { id } })).theme).toBe("system");
    const another = cookieOf(await signIn(adminEmail, adminKey));
    expect(await (await get("/admin", another + "; hc-appearance=light")).text()).toContain('data-theme="dark"');
    expect((await updateTheme("system", adminCookie)).status).toBe(200);
  });

  it("aplica la preferencia del visitante al renderizar y descarta valores desconocidos", async () => {
    for (const [cookie, expected] of [["light", "light"], ["dark", "dark"], ["incorrecto", "system"]]) {
      expect(await (await get("/login", "hc-appearance=" + cookie)).text()).toContain(`data-theme="${expected}"`);
    }
  });
  registerManagementTests(() => ({ cookie: adminCookie, proof: adminKey, memberPassword: resetKey, base }));
});
