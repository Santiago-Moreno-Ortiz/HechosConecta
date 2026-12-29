import { headers } from "next/headers";
import { pageUser } from "@/modules/auth/page-access";
import { institutionalIdentity } from "@/modules/legal/institutional-identity";
import { participantLegalDocuments } from "@/modules/legal/participant";
import { PageHeader } from "@/components/ui/elements";
import { labels } from "@/modules/legal/contracts";
import "./privacy.css";
import { PreferencesSection } from "./preferences";

const documentNames = ["Aviso legal", "Política de privacidad", "Política de cookies", "Condiciones de uso", "Propiedad intelectual", "Accesibilidad"] as const;
const rights = [
  ["Acceso", "Conocer qué datos personales se tratan y solicitar información sobre ellos."],
  ["Rectificación", "Solicitar la corrección de datos inexactos o que se completen cuando corresponda."],
  ["Supresión", "Solicitar la eliminación de datos cuando se cumplan las condiciones aplicables."],
  ["Oposición", "Oponerte a determinados tratamientos en los casos previstos por la normativa."],
  ["Limitación del tratamiento", "Pedir que se limite el uso de tus datos en determinadas circunstancias."],
  ["Portabilidad", "Recibir o transmitir determinados datos en un formato adecuado cuando corresponda."],
  ["Retirada del consentimiento", "Retirar un consentimiento cuando sea la base aplicable, sin afectar a la licitud del tratamiento previo."],
] as const;
export default async function PrivacyPage() {
  await pageUser("account");
  const state = await participantLegalDocuments(await headers());
  const identity = institutionalIdentity.verifiedOnInstitutionalWebsite;
  return <div className="privacy-page">
    <PageHeader title="Privacidad y derechos" description="Información para conocer tus derechos y los documentos de la plataforma." />
    <section className="privacy-card" aria-labelledby="privacy-documents"><h2 id="privacy-documents">Documentos de la plataforma</h2>
      {!state.available && <><p role="status">Los documentos legales de Hechos Conecta aún no están disponibles para consulta. Podrán publicarse cuando hayan sido revisados y autorizados por la asociación.</p>
        <ul className="privacy-documents">{documentNames.map(name => <li key={name}><span>{name}</span><strong>No disponible</strong></li>)}</ul></>}
      {state.available && <><p>Consulta los documentos publicados y autorizados por la asociación.</p><ul className="privacy-documents">{state.documents.map(document => <li key={document.type}>
        <details><summary>{labels[document.type]} · versión {document.number}</summary><h3>{document.title}</h3><p>Publicado: {document.publishedAt.toLocaleDateString("es-ES")}</p><p className="legal-text" style={{ whiteSpace: "pre-wrap" }}>{document.content}</p></details>
      </li>)}</ul><p>Los documentos que no aparecen todavía no están disponibles.</p></>}
    </section>
    <section className="privacy-card" aria-labelledby="privacy-rights"><h2 id="privacy-rights">Tus derechos de protección de datos</h2>
      <p>Puedes ejercer los siguientes derechos ante el responsable del tratamiento. Algunos están sujetos a condiciones y excepciones legales.</p>
      <dl className="privacy-rights">{rights.map(([title, description]) => <div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}</dl>
      <p>Para conocer más sobre tus derechos, consulta la <a href="https://www.aepd.es/derechos-y-deberes/conoce-tus-derechos" target="_blank" rel="noopener noreferrer">información de la Agencia Española de Protección de Datos (abre una pestaña nueva)</a>.</p>
    </section>
    <section className="privacy-card" aria-labelledby="privacy-contact"><h2 id="privacy-contact">Información institucional y contacto</h2>
      <p>La entidad titular prevista de Hechos Conecta es {identity.name}. La confirmación de los datos y del responsable del tratamiento está pendiente.</p>
      <p>Contacto general de la asociación: <a href={`mailto:${identity.generalEmail}`}>{identity.generalEmail}</a> · <a href={`tel:${identity.phone.replaceAll(" ", "")}`}>{identity.phone}</a>.</p>
      <p>Este es el contacto general de la entidad. El canal específico de privacidad y, en su caso, los datos del delegado de protección de datos están pendientes de confirmación.</p>
    </section>
    <PreferencesSection />
    <section className="privacy-card" aria-labelledby="privacy-external-media"><h2 id="privacy-external-media">Vídeos de proveedores externos</h2>
      <p>Los reproductores de YouTube y Vimeo están temporalmente desactivados mientras la asociación revisa la información y las opciones de privacidad. No hay una autorización opcional disponible para activarlos.</p>
      <p>Si una lección depende de estos vídeos, consulta sus materiales o contacta con la asociación para solicitar una alternativa.</p>
    </section>
    <section className="privacy-card" aria-labelledby="privacy-future"><h2 id="privacy-future">Solicitudes</h2>
      <p>Las opciones para consultar solicitudes se están preparando. Este apartado todavía no permite presentar solicitudes ni borrar datos automáticamente.</p>
    </section>
  </div>;
}
