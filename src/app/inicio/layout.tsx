import type { ReactNode } from "react";
import { pageUser } from "@/modules/auth/page-access";
import { brand } from "@/modules/settings/brand";
import { Workspace } from "@/components/layouts/workspace";

export default async function ParticipantLayout({ children }: { children: ReactNode }) {
  const user = await pageUser("member");
  const { platformName } = await brand();
  return <Workspace name={user.name} platform={platformName} admin={false}>{children}</Workspace>;
}
