import { pageUser } from "@/modules/auth/page-access";
import { PageHeader } from "@/components/ui/elements";
import { TrainingPanel } from "./panel";
import "./training.css";
export default async function TrainingAdmin() {
  await pageUser("admin");
  return <section><PageHeader title="Formación" description="Gestiona los cursos, las categorías y sus lecciones." /><TrainingPanel /></section>;
}
