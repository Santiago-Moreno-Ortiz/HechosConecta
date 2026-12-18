import { z } from "zod";
import { database } from "../../lib/database";
import { requireAdmin } from "../auth/access";
import { audit, temporaryCredential, createMember } from "../auth/accounts";
import { engine } from "../auth/engine";
import { email, name, AccessError } from "../auth/policy";
import { parseFile } from "./csv";

export async function modify(
  headers: Headers,
  id: string,
  action: string,
  input: unknown,
) {
  return database().$transaction(async (db) => {
    const actor = await requireAdmin(headers, db, true);
    await db.$queryRaw`SELECT id FROM "User" WHERE id=${id} FOR UPDATE`;
    const user = await db.user.findUnique({ where: { id } });
    if (!user) throw new AccessError(404, "Cuenta no encontrada.");
    if (user.role !== "user")
      throw new AccessError(403, "Esta cuenta está protegida.");
    const edit = action === "edit";
    const changes = edit
      ? z
          .strictObject({
            name,
            email,
            adminPassword: z.string().max(128).optional(),
          })
          .parse(input)
      : null;
    const changed = changes && changes.email !== user.email;
    if (changes && !changed) {
      await db.user.update({ where: { id }, data: { name: changes.name } });
      await audit(db, "account.edited", actor.id, id);
      return { ok: true };
    }
    const proof = changes
      ? changes.adminPassword
      : z
          .strictObject({ adminPassword: z.string().min(1).max(128) })
          .parse(input).adminPassword;
    if (!proof)
      throw new AccessError(403, "Confirma tu contraseña administrativa.");
    const auth = engine(db);
    const { password } = await auth.$context;
    const credential = await db.account.findUniqueOrThrow({
      where: {
        providerId_accountId: { providerId: "credential", accountId: actor.id },
      },
    });
    if (
      !credential.password ||
      !(await password.verify({ hash: credential.password, password: proof }))
    )
      throw new AccessError(403, "Contraseña administrativa incorrecta.");
    if (!edit && (action === "reactivate") !== user.banned)
      throw new AccessError(409, "El estado de la cuenta ha cambiado.");
    if (
      changes &&
      (await db.user.findUnique({ where: { email: changes.email } }))
    )
      throw new AccessError(409, "El correo ya está registrado.");
    const temp = temporaryCredential();
    await db.account.update({
      where: {
        providerId_accountId: { providerId: "credential", accountId: id },
      },
      data: { password: await password.hash(temp.temporaryPassword) },
    });
    await db.session.deleteMany({ where: { userId: id } });
    await db.verification.deleteMany({ where: { value: id } });
    await db.user.update({
      where: { id },
      data: {
        temporaryUntil: temp.temporaryUntil,
        ...(changes
          ? { name: changes.name, email: changes.email, emailVerified: false }
          : { banned: false }),
      },
    });
    await audit(
      db,
      changes
        ? "email.changed"
        : action === "reactivate"
          ? "account.reactivated"
          : "credential.renewed",
      actor.id,
      id,
    );
    await audit(db, "sessions.revoked", actor.id, id);
    return { ...temp, email: changes?.email ?? user.email };
  });
}
export async function importFile(
  headers: Headers,
  text: string,
  offset?: number,
) {
  const db = database();
  await requireAdmin(headers, db);
  const rows = parseFile(text);
  const batch = offset === undefined ? rows : rows.slice(offset, offset + 10);
  const existing = new Set(
    (
      await db.user.findMany({
        where: { email: { in: batch.map((r) => r.email) } },
        select: { email: true },
      })
    ).map((r) => r.email),
  );
  for (const row of batch) {
    if (!row.error && existing.has(row.email))
      row.error = "Correo ya registrado";
    if (offset === undefined || row.error) continue;
    try {
      await createMember(
        headers,
        { email: row.email, name: row.name || undefined },
        true,
      );
    } catch (e) {
      if (e instanceof AccessError && [401, 403].includes(e.status)) throw e;
      row.error = "Alta no completada. Revisa el listado antes de reintentar.";
    }
  }
  return {
    rows: batch.map((row) => ({
      ...row,
      created: offset !== undefined && !row.error,
    })),
    total: rows.length,
  };
}
