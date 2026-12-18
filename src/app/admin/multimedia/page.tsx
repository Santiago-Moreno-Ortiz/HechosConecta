import { pageUser } from "@/modules/auth/page-access";
import { PageHeader } from "@/components/ui/elements";
import { MediaLibrary } from "./media-library";
import "./media.css";

export default async function MediaPage() {
  await pageUser("admin");
  return (
    <section className="media-library">
      <PageHeader title="Biblioteca multimedia" description="Organiza los vídeos, imágenes y documentos de formación." />
      <MediaLibrary />
    </section>
  );
}
