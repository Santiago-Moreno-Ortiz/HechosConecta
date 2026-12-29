import { database } from "../../lib/database";
import { engine, type Store } from "./engine";
import { AccessError } from "./policy";

export async function getCurrentUser(headers: Headers, db: Store = database(), lock = false) {
  const session = await engine(db).api.getSession({ headers });
  if (!session) return null;
  if (lock) {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${session.user.id} FOR UPDATE`;
    if (!await db.session.findFirst({ where: { id: session.session.id, expiresAt: { gt: new Date() } } })) return null;
  }
  return db.user.findUnique({ where: { id: session.user.id } });
}
export async function requireSession(headers: Headers, db: Store, lock = false) {
  const user = await getCurrentUser(headers, db, lock);
  if (!user) throw new AccessError(401, "Inicia sesión.");
  return user;
}
export async function requireActiveUser(headers: Headers, db: Store, lock = false) {
  const user = await requireSession(headers, db, lock);
  if (user.banned || (user.temporaryUntil && user.temporaryUntil <= new Date())) throw new AccessError(403, "Cuenta sin acceso.");
  return user;
}
export async function requirePasswordChanged(headers: Headers, db: Store, lock = false) {
  const user = await requireActiveUser(headers, db, lock);
  if (user.temporaryUntil) throw new AccessError(403, "Cambia tu contraseña para continuar.");
  return user;
}
export async function requireAdmin(headers: Headers, db: Store, lock = false) {
  const user = await requirePasswordChanged(headers, db, lock);
  if (user.role !== "admin") throw new AccessError(403, "Acceso restringido.");
  return user;
}

export async function requireParticipant(headers: Headers, db: Store, lock = false) {
  const user = await requirePasswordChanged(headers, db, lock);
  if (user.role !== "user") throw new AccessError(403, "Acceso restringido.");
  return user;
}
