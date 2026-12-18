import { database } from "@/lib/database";
import { requirePasswordChanged } from "@/modules/auth/access";
import type { Theme } from "./appearance";

export async function saveAccountTheme(headers: Headers, theme: Theme) {
  await database().$transaction(async db => {
    const user = await requirePasswordChanged(headers, db, true);
    await db.user.update({ where: { id: user.id }, data: { theme } });
  });
}
