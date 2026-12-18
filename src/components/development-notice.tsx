import Link from "next/link";
import { IdentityShell } from "./identity-shell";

export function DevelopmentNotice() {
  return (
    <IdentityShell brandAsHeading>
      <p>La plataforma está en desarrollo.</p>
      <Link className="button primary" href="/login">Iniciar sesión</Link>
    </IdentityShell>
  );
}
