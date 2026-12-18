import type { ReactNode } from "react";
import { pageUser } from "@/modules/auth/page-access";
import { brand } from "@/modules/settings/brand";
import { publicAsset } from "@/modules/settings/institution";
import { InstitutionalFooter } from "@/components/institutional-identity";
import { Workspace } from "@/components/layouts/workspace";

export default async function ParticipantLayout({ children }: { children: ReactNode }) {
  const user = await pageUser("member");
  const settings = await brand();
  return <Workspace name={user.name} platform={settings.platformName} logo={publicAsset(settings.logoId)} footer={<InstitutionalFooter settings={settings} />} admin={false}>{children}</Workspace>;
}
