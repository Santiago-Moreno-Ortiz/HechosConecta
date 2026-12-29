"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/elements";
import { institutionalIdentity } from "@/modules/legal/institutional-identity";
import { labels, legalTypes } from "@/modules/legal/contracts";
import { legalSources, templates } from "@/modules/legal/templates";
import type { overview } from "@/modules/legal/manage";

type Data = Awaited<ReturnType<typeof overview>>;
type LegalType = (typeof legalTypes)[number];
type DocumentRow = Data["documents"][number];
const statuses: Record<string, string> = { DRAFT: "Borrador", IN_REVIEW: "En revisión", APPROVED: "Aprobado", PUBLISHED: "Publicado", ARCHIVED: "Archivado" };
const initialNotes = "Pendiente de revisión jurídica, datos institucionales y autorización expresa. No publicar.";
function eventReference(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return "";
  const data = metadata as Record<string, unknown>;
  return typeof data.documentId === "string" && typeof data.version === "number" ? ` · Documento ${data.documentId} · v${data.version}` : "";
}
export function LegalPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const [type, setType] = useState<LegalType>("NOTICE");
  const [title, setTitle] = useState(labels.NOTICE);
  const [content, setContent] = useState(templates.NOTICE);
  const [sources, setSources] = useState(legalSources);
  const [legalNotes, setLegalNotes] = useState(initialNotes);
  const [version, setVersion] = useState(0);
  const [observedStatus, setObservedStatus] = useState("DRAFT");
  const [preview, setPreview] = useState(false);
  const [mandateSubject, setMandateSubject] = useState("");
  const [mandateEvidence, setMandateEvidence] = useState("");
  const [mandateDate, setMandateDate] = useState("");
  const [mandateUntil, setMandateUntil] = useState("");
  const [mandatePermissions, setMandatePermissions] = useState<string[]>([]);
  const [verified, setVerified] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch("/api/admin/cumplimiento-legal", { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudieron cargar los documentos.");
    setData(await response.json() as Data);
  }, []);
  useEffect(() => {
    let active = true;
    fetch("/api/admin/cumplimiento-legal", { cache: "no-store" })
      .then(response => { if (!response.ok) throw new Error(); return response.json() as Promise<Data>; })
      .then(result => { if (active) setData(result); })
      .catch(() => { if (active) setError("No se pudieron cargar los documentos."); });
    return () => { active = false; };
  }, []);
  function choose(document: DocumentRow) {
    const current = document.versions[0];
    if (!current) return;
    setSelected(document.id); setType(document.type); setTitle(current.title); setContent(current.content);
    setSources(current.sources); setLegalNotes(current.legalNotes); setVersion(current.number); setObservedStatus(current.status); setPreview(false); setMessage("");
  }
  function newDocument(next: LegalType) {
    setSelected(""); setType(next); setTitle(labels[next]); setContent(templates[next]); setSources(legalSources); setLegalNotes(initialNotes); setVersion(0); setObservedStatus("DRAFT"); setPreview(false); setMessage("");
  }
  async function send(path: string, input: unknown) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/cumplimiento-legal" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
      const result = await response.json() as { error?: string; id?: string; number?: number };
      if (!response.ok) throw new Error(result.error ?? "No se pudo completar la operación.");
      await load(); setMessage("Operación registrada.");
      if (result.id) {
        const action = (input as { action?: string }).action;
        setSelected(result.id); setVersion(result.number ?? 1);
        setObservedStatus(action === "review" || action === "reviewed" ? "IN_REVIEW" : action === "approve" || action === "authorize" ? "APPROVED" : action === "publish" || action === "withdraw" ? "PUBLISHED" : action === "archive" ? "ARCHIVED" : "DRAFT");
      }
    } catch (problem) { setError(problem instanceof Error ? problem.message : "No se pudo completar la operación."); }
    finally { setBusy(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = { title, content, sources, legalNotes };
    await send(selected ? "/" + selected : "", selected ? { ...input, expectedVersion: version, expectedStatus: observedStatus } : { ...input, type });
  }
  async function saveMandate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/cumplimiento-legal/designaciones", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        subjectId: mandateSubject, evidenceReference: mandateEvidence, designatedAt: new Date(mandateDate).toISOString(), verifiedAt: new Date().toISOString(),
        validUntil: mandateUntil ? new Date(mandateUntil).toISOString() : null, permissions: mandatePermissions,
        externalVerification: verified ? "VERIFICADA_POR_ASOCIACION_HECHOS" : "NO_VERIFICADA",
      }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "No se pudo registrar la designación.");
      await load(); setMessage("Designación registrada."); setMandateSubject(""); setMandateEvidence(""); setVerified(false); setMandatePermissions([]);
    } catch (problem) { setError(problem instanceof Error ? problem.message : "No se pudo registrar la designación."); }
    finally { setBusy(false); }
  }
  async function revoke(id: string) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/cumplimiento-legal/designaciones/${id}/revocar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "No se pudo revocar la designación.");
      await load(); setMessage("Designación revocada.");
    } catch (problem) { setError(problem instanceof Error ? problem.message : "No se pudo revocar la designación."); }
    finally { setBusy(false); }
  }
  const doc = data?.documents.find(item => item.id === selected);
  const current = doc?.versions[0];
  const canEdit = Boolean(data?.permissions.includes("PREPARE")) && (!selected || (current?.status !== "IN_REVIEW" && current?.number === version && current.status === observedStatus));
  const identity = institutionalIdentity.verifiedOnInstitutionalWebsite;
  const eventLabels: Record<string, string> = { "legal.document-created": "Documento creado", "legal.version-created": "Nueva versión", "legal.review-requested": "Revisión solicitada", "legal.review-completed": "Revisión registrada", "legal.review-returned": "Devuelto a borrador", "legal.approved": "Versión aprobada", "legal.publication-authorized": "Publicación autorizada", "legal.published": "Versión publicada", "legal.withdrawn": "Publicación retirada", "legal.mandate-verified": "Designación verificada", "legal.mandate-revoked": "Designación revocada", "legal.archived": "Versión archivada" };
  if (!data) return <div role={error ? "alert" : "status"}>{error || "Cargando documentos…"}{error && <Button type="button" onClick={() => { setError(""); load().catch(() => setError("No se pudieron cargar los documentos.")); }}>Reintentar</Button>}</div>;
  return <div className="legal-panel">
    <p className="legal-notice">Las facultades institucionales requieren una designación verificada. Los borradores no son documentos publicados.</p>
    {error && <p role="alert" className="field-error">{error}</p>}{message && <p role="status">{message}</p>}
    <section aria-labelledby="legal-summary"><h2 id="legal-summary">Resumen</h2><dl className="legal-stats">
      {Object.entries({ Documentos: data.counts.documents, Borradores: data.counts.drafts, "En revisión": data.counts.review, "Versiones aprobadas": data.counts.approved, Publicados: data.counts.published, "Con observaciones pendientes": data.counts.pending }).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
    </dl><p>Las observaciones son las registradas en cada documento; no representan un porcentaje de cumplimiento.</p></section>
    <section aria-labelledby="legal-identity"><h2 id="legal-identity">Identidad institucional</h2><p>{identity.name} · CIF {identity.taxId}</p><p>{identity.address} · {identity.phone} · {identity.generalEmail}</p><p>Registro Nacional de Asociaciones: {identity.registrations.national}. Información de la web institucional, pendiente de confirmación. El correo general no identifica al DPD.</p></section>
    <section aria-labelledby="legal-decisions"><h2 id="legal-decisions">Decisiones pendientes</h2>{data.decisions.length ? <ul>{data.decisions.map(item => <li key={item.id}>{item.description}</li>)}</ul> : <p>No hay decisiones pendientes registradas.</p>}<p>Referencia: documentación de la auditoría legal de la Fase 12.1.</p></section>
    <section aria-labelledby="legal-mandates"><h2 id="legal-mandates">Designaciones institucionales</h2>
      {data.mandates.length ? <ul>{data.mandates.map(m => <li key={m.id}><p>{m.subject.name} · {m.subjectId} · {m.revokedAt ? "Revocada" : m.validUntil && new Date(m.validUntil) <= new Date() ? "Caducada" : "Verificada"} · Verificada por {m.verifier.name} · {new Date(m.verifiedAt).toLocaleDateString("es-ES")}</p>
        <p>Facultades: {m.permissions.map(p => p.permission).join(", ")} · Evidencia: {m.evidenceReference} · Vigencia: {m.validUntil ? new Date(m.validUntil).toLocaleDateString("es-ES") : "Sin fecha final"}{m.revokedAt ? ` · Revocada por ${m.revokedBy?.name ?? "cuenta no disponible"} el ${new Date(m.revokedAt).toLocaleDateString("es-ES")}` : ""}</p>
        {data.permissions.includes("MANAGE_AUTHORIZATIONS") && !m.revokedAt && <Button type="button" disabled={busy} onClick={() => void revoke(m.id)}>Revocar designación</Button>}</li>)}</ul> : <p>No hay designaciones registradas.</p>}
      {data.permissions.includes("MANAGE_AUTHORIZATIONS") && <form onSubmit={saveMandate} className="legal-form"><h3>Registrar designación verificada</h3>
        <label className="field">Identificador de la cuenta<input required value={mandateSubject} onChange={e => setMandateSubject(e.target.value)} /></label>
        <label className="field">Referencia de evidencia externa<input required minLength={8} maxLength={1000} value={mandateEvidence} onChange={e => setMandateEvidence(e.target.value)} /></label>
        <label className="field">Fecha de designación<input required type="date" value={mandateDate} onChange={e => setMandateDate(e.target.value)} /></label>
        <label className="field">Vigencia hasta (opcional)<input type="date" value={mandateUntil} onChange={e => setMandateUntil(e.target.value)} /></label>
        <fieldset><legend>Facultades otorgadas</legend>{["PREPARE", "REQUEST_REVIEW", "REVIEW", "APPROVE", "AUTHORIZE_PUBLICATION", "PUBLISH", "MANAGE_AUTHORIZATIONS"].map(p => <label key={p}><input type="checkbox" checked={mandatePermissions.includes(p)} onChange={e => setMandatePermissions(e.target.checked ? [...mandatePermissions, p] : mandatePermissions.filter(x => x !== p))} /> {p} </label>)}</fieldset>
        <label><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} required /> Confirmo que la asociación ha verificado externamente la identidad, facultades y evidencia.</label>
        <Button type="submit" disabled={busy || !verified || !mandatePermissions.length}>Registrar designación</Button>
      </form>}
    </section>
    <section aria-labelledby="legal-audit"><h2 id="legal-audit">Actividad reciente</h2>{data.events.length ? <ol>{data.events.map(event => <li key={event.id}>{new Date(event.createdAt).toLocaleString("es-ES")} · {event.actor?.name ?? "Cuenta no disponible"} · {eventLabels[event.event] ?? event.event}{eventReference(event.metadata)}</li>)}</ol> : <p>No hay actividad legal registrada.</p>}<p>Se muestran los 50 eventos más recientes, sin el contenido de los documentos.</p></section>
    <section aria-labelledby="legal-documents"><h2 id="legal-documents">Documentos y versiones</h2>
      {data.documents.length ? <ul className="legal-documents">{data.documents.map(item => <li key={item.id}><Button type="button" aria-pressed={selected === item.id} onClick={() => choose(item)}>{labels[item.type]} · {statuses[item.versions[0]?.status ?? ""]} · v{item.versions[0]?.number}</Button></li>)}</ul> : <p>Aún no hay documentos. Selecciona un tipo para preparar el primer borrador.</p>}
      <label className="field">Nuevo documento<select value={type} onChange={event => newDocument(event.target.value as LegalType)}>{legalTypes.map(value => <option key={value} value={value}>{labels[value]}</option>)}</select></label>
      <Button type="button" onClick={() => newDocument(type)}>Preparar borrador nuevo</Button>
    </section>
    <section aria-labelledby="legal-editor"><h2 id="legal-editor">{selected ? `Editar ${labels[type]} · v${version}` : "Preparar borrador"}</h2>
      <form onSubmit={save} className="legal-form">
        <label className="field">Título<input value={title} maxLength={180} required disabled={!canEdit || busy} onChange={e => setTitle(e.target.value)} /></label>
        <label className="field">Contenido<textarea value={content} maxLength={40000} required disabled={!canEdit || busy} onChange={e => setContent(e.target.value)} rows={12} /></label>
        <label className="field">Referencias de origen<textarea value={sources} maxLength={4000} disabled={!canEdit || busy} onChange={e => setSources(e.target.value)} rows={4} /></label>
        <label className="field">Observaciones jurídicas pendientes<textarea value={legalNotes} maxLength={4000} disabled={!canEdit || busy} onChange={e => setLegalNotes(e.target.value)} rows={3} /></label>
        <div className="actions"><Button type="submit" variant="primary" disabled={!canEdit || busy}>{selected ? "Guardar nueva versión" : "Crear borrador"}</Button>
          <Button type="button" onClick={() => setPreview(!preview)} aria-expanded={preview}>Vista previa</Button>
          {selected && current?.status === "DRAFT" && data.permissions.includes("REQUEST_REVIEW") && <Button type="button" disabled={busy || current.number !== version || current.status !== observedStatus} onClick={() => void send(`/${selected}/transition`, { expectedVersion: version, expectedStatus: observedStatus, action: "review" })}>Solicitar revisión</Button>}
          {selected && current?.status === "IN_REVIEW" && data.permissions.includes("REVIEW") && <Button type="button" disabled={busy || current.number !== version || current.status !== observedStatus} onClick={() => void send(`/${selected}/transition`, { expectedVersion: version, expectedStatus: observedStatus, action: "return" })}>Devolver a borrador</Button>}
          {selected && current?.status === "IN_REVIEW" && data.permissions.includes("REVIEW") && !current.workflowEvents.some(e => e.kind === "REVIEW") && <Button type="button" disabled={busy} onClick={() => void send(`/${selected}/transition`, { expectedVersion: version, expectedStatus: observedStatus, action: "reviewed" })}>Registrar revisión</Button>}
          {selected && current?.status === "IN_REVIEW" && data.permissions.includes("APPROVE") && current.workflowEvents.some(e => e.kind === "REVIEW") && <Button type="button" disabled={busy} onClick={() => void send(`/${selected}/transition`, { expectedVersion: version, expectedStatus: observedStatus, action: "approve" })}>Aprobar versión</Button>}
          {selected && current?.status === "APPROVED" && data.permissions.includes("AUTHORIZE_PUBLICATION") && !current.workflowEvents.some(e => e.kind === "AUTHORIZE_PUBLICATION") && <Button type="button" disabled={busy} onClick={() => void send(`/${selected}/transition`, { expectedVersion: version, expectedStatus: observedStatus, action: "authorize" })}>Autorizar publicación</Button>}
          {selected && current?.status === "APPROVED" && data.permissions.includes("PUBLISH") && current.workflowEvents.some(e => e.kind === "AUTHORIZE_PUBLICATION") && <Button type="button" disabled={busy} onClick={() => void send(`/${selected}/transition`, { expectedVersion: version, expectedStatus: observedStatus, action: "publish" })}>Publicar versión</Button>}
          {selected && current?.status === "PUBLISHED" && data.permissions.includes("PUBLISH") && !current.workflowEvents.some(e => e.kind === "WITHDRAW") && <Button type="button" disabled={busy} onClick={() => void send(`/${selected}/transition`, { expectedVersion: version, expectedStatus: observedStatus, action: "withdraw" })}>Retirar publicación</Button>}
          {selected && current && ["DRAFT", "IN_REVIEW"].includes(current.status) && data.permissions.includes(current.status === "IN_REVIEW" ? "REVIEW" : "PREPARE") && <Button type="button" disabled={busy || current.number !== version || current.status !== observedStatus} onClick={() => void send(`/${selected}/transition`, { expectedVersion: version, expectedStatus: observedStatus, action: "archive" })}>Archivar versión</Button>}
        </div>
      </form>
      {preview && <div className="legal-preview"><h3>Vista previa interna · sin aprobar</h3><h4>{title}</h4><p className="legal-text">{content}</p></div>}
      {doc && data.permissions.includes("PUBLISH") && doc.versions.filter(item => item.status === "PUBLISHED" && !item.workflowEvents.some(event => event.kind === "WITHDRAW") && item.number !== current?.number).map(item => <p key={item.id}>Versión {item.number} publicada. <Button type="button" disabled={busy} onClick={() => void send(`/${doc.id}/transition`, { expectedVersion: item.number, expectedStatus: "PUBLISHED", action: "withdraw" })}>Retirar versión {item.number}</Button></p>)}
      {doc && <div><h3>Historial</h3><ol>{doc.versions.map(item => <li key={item.id}><details><summary>Versión {item.number} · {statuses[item.status]} · {new Date(item.createdAt).toLocaleDateString("es-ES")} · {item.author.name}</summary><p>Título: {item.title}</p><p>Revisor: {item.reviewer?.name ?? "Pendiente"}{item.reviewedAt ? ` · ${new Date(item.reviewedAt).toLocaleDateString("es-ES")}` : ""}. Aprobación: {item.approver?.name ?? "Pendiente"}{item.approvedAt ? ` · ${new Date(item.approvedAt).toLocaleDateString("es-ES")}` : ""}. Publicación: {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString("es-ES") : "Pendiente"}.</p><p className="legal-text">{item.content}</p><p className="legal-text">Fuentes: {item.sources}</p><p className="legal-text">Observaciones: {item.legalNotes}</p></details></li>)}</ol></div>}
    </section>
  </div>;
}
