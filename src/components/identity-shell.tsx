import type { ReactNode } from "react";
import { database } from "@/lib/database";
import { initialSettings } from "@/modules/settings/defaults";

export async function IdentityShell({ children }: { children: ReactNode }) {
  const settings = await database().siteSettings.findUniqueOrThrow({ where: { id: initialSettings.id }, select: { platformName: true } });
  return <main className="identity-shell"><p className="site-title">{settings.platformName}</p>{children}</main>;
}
