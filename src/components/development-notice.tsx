import Link from "next/link";
import { IdentityShell } from "./identity-shell";

export function DevelopmentNotice({ name }: { name: string }) {
  return (
    <IdentityShell>
      <h1>{name}</h1>
      <p>La plataforma está en desarrollo.</p>
      <Link className="button primary" href="/login">Iniciar sesión</Link>
    </IdentityShell>
  );
}
