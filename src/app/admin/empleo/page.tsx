import { PageHeader } from "@/components/ui/elements";
import { pageUser } from "@/modules/auth/page-access";
import { EmploymentPanel } from "./panel";
import "./employment.css";

export default async function EmploymentAdminPage() {
  await pageUser("admin");
  return <section>
    <PageHeader title="Empleo" description="Crea y gestiona ofertas de trabajo para la comunidad de la Asociación Hechos." />
    <EmploymentPanel />
  </section>;
}
