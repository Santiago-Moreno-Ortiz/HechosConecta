import { PageHeader } from "@/components/ui/elements";
import { pageUser } from "@/modules/auth/page-access";
import { LegalPanel } from "./panel";
import "./legal.css";
export default async function LegalAdminPage() {
  await pageUser("admin");
  return <section><PageHeader title="Cumplimiento legal" description="Prepara y revisa documentos específicos de la plataforma." /><LegalPanel /></section>;
}
