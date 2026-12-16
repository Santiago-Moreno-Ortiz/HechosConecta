import { randomBytes } from "node:crypto";
import { z } from "zod";
import { database } from "../../lib/database";
import { engine, type Store } from "./engine";
import { requireAdmin } from "./access";
import { email, name, password, AccessError } from "./policy";
import { settings } from "./config";

export function audit(db: Store, event: string, actorId?: string, subjectId?: string, result = "ok") {
  return db.auditLog.create({ data: { event, actorId, subjectId, result } });
}
const identity = z.strictObject({ email, name: name.optional() });

export async function bootstrap(input: unknown) {
  const data = identity.extend({ password }).parse(input);
  return database().$transaction(async db => {
    await db.$executeRaw`SELECT pg_advisory_xact_lock(2026121501)`;
    if (await db.user.count({ where: { role: "admin" } })) throw new AccessError(409, "Ya existe un administrador.");
    const { user } = await engine(db).api.createUser({ body: { ...data, name: data.name ?? "Administración", role: "admin" } });
    await audit(db, "admin.created", user.id, user.id);
  });
}
export function temporaryCredential() {
  return { temporaryPassword: password.parse(randomBytes(24).toString("base64url")),
    temporaryUntil: new Date(Date.now() + settings().temporaryHours * 3600000) };
}
export async function createMember(headers: Headers, input: unknown, imported = false) {
  return database().$transaction(async db => {
    const actor = await requireAdmin(headers, db, true);
    const data = identity.parse(input);
    if (await db.user.findUnique({ where: { email: data.email } })) throw new AccessError(409, "El correo ya está registrado.");
    const { temporaryPassword, temporaryUntil } = temporaryCredential();
    const { user } = await engine(db).api.createUser({ body: { ...data, name: data.name ?? "Participante", password: temporaryPassword, role: "user" } });
    await db.user.update({ where: { id: user.id }, data: { temporaryUntil } });
    await audit(db, "account.created", actor.id, user.id);
    if (imported) await audit(db, "account.imported", actor.id, user.id);
    return { id: user.id, email: data.email, temporaryPassword, temporaryUntil };
  });
}
export async function deactivate(headers: Headers, input: unknown) {
  return database().$transaction(async db => {
    const actor = await requireAdmin(headers, db, true);
    const { id } = z.strictObject({ id: z.string().min(1) }).parse(input);
    const updated = await db.user.updateMany({ where: { id, role: "user", banned: false }, data: { banned: true } });
    if (!updated.count) throw new AccessError(403, "Cuenta no disponible para esta operación.");
    await db.session.deleteMany({ where: { userId: id } });
    await db.verification.deleteMany({ where: { value: id } });
    await audit(db, "account.deactivated", actor.id, id);
    await audit(db, "sessions.revoked", actor.id, id);
  });
}
