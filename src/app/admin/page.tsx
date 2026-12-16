import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { IdentityShell } from "@/components/identity-shell";
import { pageUser } from "@/modules/auth/page-access";

export default async function Page() {
  const user = await pageUser("admin");
  return <IdentityShell><h1>Administración</h1><p>Sesión de {user.name}</p>
    <Link href="/admin/usuarios">Gestión de usuarios</Link>
    <Link href="/inicio">Volver al inicio</Link>
    <Link href="/cambiar-contrasena">Cambiar contraseña</Link><AuthForm mode="logout" />
  </IdentityShell>;
}
