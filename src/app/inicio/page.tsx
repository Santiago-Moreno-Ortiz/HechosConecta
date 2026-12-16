import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { IdentityShell } from "@/components/identity-shell";
import { pageUser } from "@/modules/auth/page-access";

export default async function Page() {
  const user = await pageUser("member");
  return <IdentityShell><h1>Inicio</h1><p>Sesión de {user.name}</p>
    {user.role === "admin" && <Link href="/admin">Administración</Link>}
    <Link href="/cambiar-contrasena">Cambiar contraseña</Link><AuthForm mode="logout" />
  </IdentityShell>;
}
