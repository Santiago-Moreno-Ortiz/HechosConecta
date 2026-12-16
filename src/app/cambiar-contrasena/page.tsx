import { AuthForm } from "@/components/auth-form";
import { IdentityShell } from "@/components/identity-shell";
import { pageUser } from "@/modules/auth/page-access";

export const dynamic = "force-dynamic";

export default async function Page() {
  await pageUser("change");
  return <IdentityShell><AuthForm mode="change" /><AuthForm mode="logout" /></IdentityShell>;
}
