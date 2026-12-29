import { z } from "zod";
import { database } from "../../lib/database";
import { settings } from "./config";
import { AccessError, email, password } from "./policy";
import { audit, createMember, deactivate } from "./accounts";
import { getCurrentUser, requireActiveUser, requireAdmin, requireParticipant } from "./access";
import { engine, type Store } from "./engine";
import { limit } from "./limits";
import { resetMailer } from "./mail";

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
export function failure(e: unknown) {
  if (e instanceof AccessError) return json({ error: e.message }, e.status);
  if (e instanceof z.ZodError) return json({ error: "Revisa los campos del formulario." }, 400);
  return json({ error: "Servicio temporalmente no disponible." }, 503);
}
const credentials = z.strictObject({ email, password: z.string().min(1).max(128) });
const renewed = z.strictObject({ newPassword: password, confirmation: z.string() });
const invalidLogin = () => new AccessError(401, "Correo o contraseña incorrectos.");
const invalidReset = () => new AccessError(400, "El enlace ha caducado o ya se ha utilizado.");

async function call(db: Store, req: Request, path: string, body: unknown, captureReset?: (to: string, token: string) => void) {
  const headers = new Headers({ "content-type": "application/json", origin: settings().origin });
  headers.set("cookie", req.headers.get("cookie") ?? "");
  const result = await engine(db, captureReset).handler(new Request(settings().origin + "/api/auth/" + path,
    { method: "POST", headers, body: JSON.stringify(body) }));
  if (result.status === 429) throw new AccessError(429, "Demasiados intentos. Espera un momento.");
  if (result.status >= 500) throw new Error("Fallo del servicio de identidad.");
  return result;
}
function withCookies(source: Response, next: string) {
  const response = json({ next });
  for (const cookie of source.headers.getSetCookie()) response.headers.append("set-cookie", cookie);
  return response;
}
async function lockUser(db: Store, id: string) {
  await db.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
  return db.user.findUniqueOrThrow({ where: { id } });
}
async function login(req: Request, input: unknown) {
  const data = credentials.parse(input);
  await limit("login", data.email, 8, 300);
  try {
    return await database().$transaction(async db => {
      const initial = await db.user.findUnique({ where: { email: data.email } });
      const user = initial && await lockUser(db, initial.id);
      const response = await call(db, req, "sign-in/email", { ...data, rememberMe: true });
      if (!response.ok || !user || user.banned || (user.temporaryUntil && user.temporaryUntil <= new Date())) throw invalidLogin();
      await audit(db, "login.success", user.id, user.id);
      return withCookies(response, user.temporaryUntil ? "/cambiar-contrasena" : user.role === "admin" ? "/admin" : "/inicio");
    });
  } catch (e) {
    if (e instanceof AccessError && e.status === 401) await audit(database(), "login.failed", undefined, undefined, "denied");
    throw e;
  }
}
async function requestReset(req: Request, input: unknown) {
  const data = z.strictObject({ email }).parse(input);
  await limit("recovery", data.email, 4, 900);
  const mailer = resetMailer();
  await mailer.verify();
  return database().$transaction(async db => {
    const found = await db.user.findUnique({ where: { email: data.email } });
    if (!found || !(await lockUser(db, found.id)).banned) {
      // Better Auth puede absorber errores de sus tareas de correo. Enviar explícitamente
      // antes del commit permite revertir el token y devolver 503 si SMTP falla.
      const pending: { to: string; token: string }[] = [];
      const reply = await call(db, req, "request-password-reset", data, (to, token) => { pending.push({ to, token }); });
      if (!reply.ok || (found && pending.length !== 1)) throw new Error("Recuperación no disponible.");
      for (const message of pending) await mailer.send(message.to, message.token);
    }
    return json({ message: "Si la cuenta está activa, recibirás un correo con las instrucciones." });
  }, { timeout: 12000 });
}
async function replacePassword(req: Request, input: unknown, reset: boolean) {
  const extra = reset ? { token: z.string().min(1).max(256) } : { currentPassword: z.string().min(1).max(128) };
  const data = renewed.extend(extra).parse(input);
  if (data.confirmation !== data.newPassword) throw new AccessError(400, "Las contraseñas no coinciden.");
  return database().$transaction(async db => {
    let id: string;
    if (reset) {
      const ctx = await engine(db).$context;
      const entry = await ctx.internalAdapter.findVerificationValue("reset-password:" + data.token);
      if (!entry || entry.expiresAt <= new Date()) throw invalidReset();
      const user = await lockUser(db, entry.value);
      if (user.banned) throw invalidReset();
      id = user.id;
    } else {
      id = (await requireActiveUser(req.headers, db, true)).id;
    }
    const ctx = await engine(db).$context;
    const account = await db.account.findFirstOrThrow({ where: { userId: id, providerId: "credential" } });
    if (!account.password || await ctx.password.verify({ password: data.newPassword, hash: account.password })) {
      throw new AccessError(400, "Elige una contraseña diferente.");
    }
    const result = reset
      ? await call(db, req, "reset-password", { token: data.token, newPassword: data.newPassword })
      : await call(db, req, "change-password", { currentPassword: data.currentPassword, newPassword: data.newPassword });
    if (!result.ok) throw reset ? invalidReset() : new AccessError(400, "Comprueba la contraseña actual.");
    await db.session.deleteMany({ where: { userId: id } });
    await db.verification.deleteMany({ where: { value: id } });
    await db.user.update({ where: { id }, data: { temporaryUntil: null } });
    await audit(db, reset ? "password.recovered" : "password.changed", id, id);
    await audit(db, "sessions.revoked", id, id);
    return json({ next: "/login" });
  });
}
export async function dispatch(req: Request, path: string) {
  try {
    if (req.headers.get("origin") !== settings().origin) throw new AccessError(403, "Origen no permitido.");
    if (new URL(req.url).search || req.headers.get("content-type")?.split(";")[0] !== "application/json") throw new AccessError(400, "Petición inválida.");
    const actions = ["sign-in/email", "sign-out", "request-password-reset", "reset-password", "change-password", "members/create", "members/deactivate"];
    if (!actions.includes(path)) throw new AccessError(403, "Operación no permitida.");
    await limit("origin:" + path, settings().origin, 100);
    if (req.headers.has("cookie") && path !== "change-password" && path !== "sign-out") {
      const actor = await getCurrentUser(req.headers);
      if (actor?.temporaryUntil) throw new AccessError(403, "Cambia tu contraseña para continuar.");
    }
    const input: unknown = await req.json().catch(() => { throw new AccessError(400, "JSON inválido."); });
    switch (path) {
      case "sign-in/email": return await login(req, input);
      case "request-password-reset": return await requestReset(req, input);
      case "change-password": return await replacePassword(req, input, false);
      case "reset-password": return await replacePassword(req, input, true);
      case "members/create": return json(await createMember(req.headers, input), 201);
      case "members/deactivate": await deactivate(req.headers, input); return json({ ok: true });
      default: return await database().$transaction(async db => {
        z.strictObject({}).parse(input);
        const session = await engine(db).api.getSession({ headers: req.headers });
        const reply = await call(db, req, "sign-out", {});
        if (!reply.ok) throw new AccessError(400, "No se pudo cerrar la sesión.");
        if (session) await audit(db, "logout", session.user.id, session.user.id);
        return withCookies(reply, "/login");
      });
    }
  } catch (e) { return failure(e); }
}
export async function protectedView(req: Request, admin: boolean) {
  try {
    const user = await (admin ? requireAdmin : requireParticipant)(req.headers, database());
    return json({ name: user.name, role: user.role });
  } catch (e) { return failure(e); }
}
