import { AuthForm } from "@/components/auth-form";
import { IdentityShell } from "@/components/identity-shell";

export const dynamic = "force-dynamic";

export default async function Page() {
  return <IdentityShell><AuthForm mode="recover" /></IdentityShell>;
}
