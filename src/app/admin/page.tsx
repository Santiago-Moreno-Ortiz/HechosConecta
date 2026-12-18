import Link from "next/link";
import { headers } from "next/headers";
import { ArrowUpRight, UsersRound } from "lucide-react";
import { pageUser } from "@/modules/auth/page-access";
import { stats } from "@/modules/users/query";
import { PageHeader, StatCard } from "@/components/ui/elements";

export default async function AdminPage() {
  await pageUser("admin");
  const summary = await stats(await headers());
  return (
    <>
      <PageHeader title="Administración" description="Resumen de las cuentas de participantes." />
      <dl className="stats-strip" aria-label="Estadísticas de participantes">
        <StatCard label="Participantes" value={summary.total} />
        <StatCard label="Cambio pendiente" value={summary.pending} />
        <StatCard label="Desactivados" value={summary.disabled} />
      </dl>
      <Link className="feature-link" href="/admin/usuarios">
        <span className="feature-icon"><UsersRound aria-hidden="true" /></span>
        <span><strong>Gestión de usuarios</strong><small>Altas, acceso e historial de los participantes</small></span>
        <ArrowUpRight size={20} aria-hidden="true" />
      </Link>
    </>
  );
}
