import type { ReactNode } from "react";
import { pageUser } from "@/modules/auth/page-access";
import { brand } from "@/modules/settings/brand";
import { publicAsset } from "@/modules/settings/institution";
import { InstitutionalFooter } from "@/components/institutional-identity";
import { Workspace } from "@/components/layouts/workspace";

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await pageUser("account");
  const settings = await brand();
  return <Workspace name={user.name} platform={settings.platformName} logo={publicAsset(settings.logoId)} footer={<InstitutionalFooter settings={settings} />} admin={user.role === "admin"}>{children}</Workspace>;
}
