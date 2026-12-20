import Link from "next/link";
import { pageUser } from "@/modules/auth/page-access";
import { brand } from "@/modules/settings/brand";
import { WelcomeImage } from "@/components/institutional-identity";
import { Arches, PageHeader } from "@/components/ui/elements";

export default async function ParticipantPage() {
  const user = await pageUser("member");
  const settings = await brand();
  return (
    <>
      <section className={`greeting${settings.welcomeImageId ? " with-institution-image" : ""}`}>
        <WelcomeImage id={settings.welcomeImageId} />
        <div className="welcome-copy">
          <PageHeader title={`Hola, ${user.name}`} description={settings.welcomeText ?? undefined} />
        </div>
        {!settings.welcomeImageId && <Arches />}
      </section>
      <section className="profile" id="perfil" aria-labelledby="perfil-titulo">
        <h2 id="perfil-titulo">Mi perfil</h2>
        <dl>
          <dt>Nombre</dt><dd>{user.name}</dd>
          <dt>Correo electrónico</dt><dd>{user.email}</dd>
          <dt>Tipo de cuenta</dt><dd>{user.role === "admin" ? "Administración" : "Participante"}</dd>
        </dl>
        <div className="actions">
          <Link className="button" href="/historial">Mi historial formativo</Link>
          <Link className="button" href="/cambiar-contrasena">Cambiar contraseña</Link>
          {user.role === "admin" && <Link className="button" href="/admin">Ir a administración</Link>}
        </div>
      </section>
    </>
  );
}
