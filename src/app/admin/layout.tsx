import type { ReactNode } from "react";
import { pageUser } from "@/modules/auth/page-access";
import { brand } from "@/modules/settings/brand";
import { Workspace } from "@/components/layouts/workspace";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await pageUser("admin");
  const { platformName } = await brand();
  return <Workspace name={user.name} platform={platformName} admin>{children}</Workspace>;
}
