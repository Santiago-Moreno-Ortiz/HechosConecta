import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/elements";
import { pageUser } from "@/modules/auth/page-access";
import { publishedEmploymentOffer } from "@/modules/employment/public-catalog";

const modes = { ONSITE: "Presencial", HYBRID: "Híbrida", REMOTE: "Remota" } as const;
const schedules = { FULL_TIME: "Jornada completa", PART_TIME: "Jornada parcial", OTHER: "Otra jornada" } as const;
const dateFormat = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "Europe/Madrid" });

export default async function EmploymentOfferPage({ params }: { params: Promise<{ id: string }> }) {
  await pageUser("member");
  const offer = await publishedEmploymentOffer(await headers(), (await params).id);
  if (!offer) notFound();
  return <article className="employment-detail">
    <Link className="employment-back" href="/empleo">← Volver a las ofertas</Link>
    <PageHeader title={offer.title} description={`${offer.organization} · ${offer.location}`} />
    <dl className="employment-detail-facts">
      <div><dt>Modalidad</dt><dd>{modes[offer.mode]}</dd></div>
      <div><dt>Jornada</dt><dd>{schedules[offer.schedule]}</dd></div>
      {offer.contractType && <div><dt>Tipo de contrato</dt><dd>{offer.contractType}</dd></div>}
      <div><dt>Publicada</dt><dd>{offer.publishedAt ? dateFormat.format(new Date(offer.publishedAt)) : "Fecha por confirmar"}</dd></div>
      {offer.deadline && <div><dt>Fecha límite</dt><dd>{dateFormat.format(new Date(offer.deadline))}</dd></div>}
    </dl>
    <section className="employment-detail-section"><h2>Descripción</h2><p className="employment-copy">{offer.description}</p></section>
    <section className="employment-detail-section"><h2>Requisitos</h2><p className="employment-copy">{offer.requirements}</p></section>
    {offer.benefits && <section className="employment-detail-section"><h2>Beneficios</h2><p className="employment-copy">{offer.benefits}</p></section>}
    <section className="employment-apply">
      <h2>¿Te interesa esta oportunidad?</h2>
      <p>Al continuar saldrás de Hechos Conecta y abrirás el sitio externo de postulación. No enviaremos tus datos personales ni registraremos una candidatura por abrir el enlace.</p>
      <a className="button primary" href={offer.applicationUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Postularme <span className="sr-only">(se abre en una pestaña nueva)</span></a>
    </section>
  </article>;
}
