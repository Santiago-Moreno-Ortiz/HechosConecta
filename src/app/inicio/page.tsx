import Link from "next/link";
import { pageUser } from "@/modules/auth/page-access";
import { Arches, PageHeader } from "@/components/ui/elements";

export default async function ParticipantPage() {
  const user = await pageUser("member");
  return (
    <>
      <section className="greeting">
        <PageHeader title={`Hola, ${user.name}`} />
        <Arches />
      </section>
      <section className="profile" id="perfil" aria-labelledby="perfil-titulo">
        <h2 id="perfil-titulo">Mi perfil</h2>
        <dl>
          <dt>Nombre</dt><dd>{user.name}</dd>
          <dt>Correo electrónico</dt><dd>{user.email}</dd>
          <dt>Tipo de cuenta</dt><dd>{user.role === "admin" ? "Administración" : "Participante"}</dd>
        </dl>
        <div className="actions">
          <Link className="button" href="/cambiar-contrasena">Cambiar contraseña</Link>
          {user.role === "admin" && <Link className="button" href="/admin">Ir a administración</Link>}
        </div>
      </section>
    </>
  );
}
