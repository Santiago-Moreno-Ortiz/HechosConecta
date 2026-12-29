import { database } from "@/lib/database";
import { requirePasswordChanged } from "@/modules/auth/access";
import type { Theme } from "./appearance";

export async function saveAccountTheme(headers: Headers, theme: Theme) {
  await database().$transaction(async db => {
    const user = await requirePasswordChanged(headers, db, true);
    if (user.theme === theme) return;
    await db.user.update({ where: { id: user.id }, data: { theme } });
    await db.auditLog.create({ data: { actorId: user.id, subjectId: user.id, event: "preference.theme.changed", result: "ok", metadata: { theme } } });
  });
}
