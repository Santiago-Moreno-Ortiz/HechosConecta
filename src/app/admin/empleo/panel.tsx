"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/elements";

type Status = "DRAFT" | "PUBLISHED" | "ARCHIVED";
type Offer = {
  id: string; title: string; organization: string; location: string; mode: "ONSITE" | "HYBRID" | "REMOTE";
  schedule: "FULL_TIME" | "PART_TIME" | "OTHER"; contractType: string | null; description: string;
  requirements: string; benefits: string | null; applicationUrl: string; deadline: string | null;
  status: Status; createdAt: string; publishedAt: string | null; updatedAt: string;
  responsibleAdmin: { id: string; name: string };
};
type List = { rows: Offer[]; total: number; page: number; size: number; pages: number };
type Form = Omit<Offer, "id" | "status" | "createdAt" | "publishedAt" | "updatedAt" | "responsibleAdmin">;
const empty: Form = { title: "", organization: "", location: "", mode: "ONSITE", schedule: "FULL_TIME", contractType: "", description: "", requirements: "", benefits: "", applicationUrl: "", deadline: null };
const statusNames: Record<Status, string> = { DRAFT: "Borrador", PUBLISHED: "Publicada", ARCHIVED: "Archivada" };
const modeNames = { ONSITE: "Presencial", HYBRID: "Híbrida", REMOTE: "Remota" };
const scheduleNames = { FULL_TIME: "Jornada completa", PART_TIME: "Jornada parcial", OTHER: "Otra jornada" };

function formOf(offer: Offer): Form {
  return { title: offer.title, organization: offer.organization, location: offer.location, mode: offer.mode,
    schedule: offer.schedule, contractType: offer.contractType ?? "", description: offer.description,
    requirements: offer.requirements, benefits: offer.benefits ?? "", applicationUrl: offer.applicationUrl,
    deadline: offer.deadline ? offer.deadline.slice(0, 10) : null };
}
function dateLabel(value: string | null) { return value ? new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value)) : "Sin fecha límite"; }

export function EmploymentPanel() {
  const [list, setList] = useState<List | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState("");
  const [sort, setSort] = useState("updatedAt");
  const [dir, setDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Offer | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<Form>(empty);
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState<{ id: string; action: "publish" | "withdraw" | "archive" } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const load = useCallback(async (nextPage = page) => {
    const params = new URLSearchParams({ q: query, status, mode, sort, dir, page: String(nextPage) });
    const response = await fetch("/api/admin/empleo?" + params, { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "No se pudieron cargar las ofertas.");
    setList(body as List);
  }, [dir, mode, page, query, sort, status]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ q: query, status, mode, sort, dir, page: String(page) });
    void fetch("/api/admin/empleo?" + params, { cache: "no-store" })
      .then(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "No se pudieron cargar las ofertas.");
        return body as List;
      })
      .then(value => { if (active) setList(value); })
      .catch(problem => { if (active) setError(problem instanceof Error ? problem.message : "No se pudieron cargar las ofertas."); });
    return () => { active = false; };
  }, [dir, mode, page, query, sort, status]);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (confirm && !element.open) element.showModal();
    if (!confirm && element.open) element.close();
  }, [confirm]);

  async function save(event: FormEvent) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    const payload = { ...form, contractType: form.contractType?.trim() || null, benefits: form.benefits?.trim() || null, deadline: form.deadline || null };
    try {
      const response = await fetch(editing ? `/api/admin/empleo/${editing.id}` : "/api/admin/empleo", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "No se pudo guardar la oferta.");
      setEditing(body as Offer); setForm(formOf(body as Offer)); setNotice("Borrador guardado."); await load(1);
      setPage(1);
    } catch (problem) { setError(problem instanceof Error ? problem.message : "No se pudo guardar la oferta."); }
    finally { setBusy(false); }
  }

  async function action() {
    if (!confirm) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/admin/empleo/${confirm.id}/${confirm.action}`, {
        method: "POST", headers: { "content-type": "application/json" }, body: "{}",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "No se pudo actualizar el estado.");
      setConfirm(null); setEditing(body as Offer); setForm(formOf(body as Offer));
      setNotice(confirm.action === "publish" ? "Oferta publicada." : confirm.action === "withdraw" ? "Oferta retirada y guardada como borrador." : "Oferta archivada.");
      setPage(1);
      await load(1);
    } catch (problem) { setError(problem instanceof Error ? problem.message : "No se pudo actualizar el estado."); }
    finally { setBusy(false); }
  }

  function start(offer: Offer | null) { setEditing(offer); setEditorOpen(true); setForm(offer ? formOf(offer) : empty); setPreview(false); setError(""); setNotice(""); }
  const active = editing;
  let safeApplicationUrl: string | null = null;
  try {
    const parsed = new URL(form.applicationUrl);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password) safeApplicationUrl = parsed.href;
  } catch { /* La vista previa permanece disponible mientras se completa el formulario. */ }
  const confirmText = confirm?.action === "publish" ? "¿Publicar esta oferta? Será visible para las personas participantes cuando el catálogo público esté disponible." : confirm?.action === "withdraw" ? "¿Retirar esta oferta? Dejará de estar publicada y volverá a borrador." : "¿Archivar esta oferta? No se podrá volver a editar.";

  return <div className="employment">
    {error && <p role="alert" className="field-error">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <div className="employment-toolbar" aria-label="Búsqueda y filtros de ofertas">
      <label>Buscar<input type="search" value={query} maxLength={120} placeholder="Puesto, organización o ubicación" onChange={event => { setQuery(event.target.value); setPage(1); }} /></label>
      <label>Estado<select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">Todos</option><option value="DRAFT">Borrador</option><option value="PUBLISHED">Publicada</option><option value="ARCHIVED">Archivada</option></select></label>
      <label>Modalidad<select value={mode} onChange={event => { setMode(event.target.value); setPage(1); }}><option value="">Todas</option><option value="ONSITE">Presencial</option><option value="HYBRID">Híbrida</option><option value="REMOTE">Remota</option></select></label>
      <label>Ordenar por<select value={sort} onChange={event => { setSort(event.target.value); setPage(1); }}><option value="updatedAt">Última actualización</option><option value="createdAt">Creación</option><option value="publishedAt">Publicación</option><option value="title">Puesto</option><option value="deadline">Fecha límite</option></select></label>
      <label>Orden<select value={dir} onChange={event => { setDir(event.target.value); setPage(1); }}><option value="desc">Más recientes / Z-A</option><option value="asc">Más antiguos / A-Z</option></select></label>
      <Button type="button" variant="primary" onClick={() => start(null)}>Crear oferta</Button>
    </div>
    <p aria-live="polite">{list ? `${list.total} ${list.total === 1 ? "oferta" : "ofertas"}` : "Cargando ofertas…"}</p>
    {list?.rows.length ? <div className="training-grid">{list.rows.map(offer => <article className="employment-card" key={offer.id}>
      <header><div><h2>{offer.title}</h2><p>{offer.organization} · {offer.location}</p></div><span className="employment-status">{statusNames[offer.status]}</span></header>
      <p>{modeNames[offer.mode]} · {scheduleNames[offer.schedule]} · {dateLabel(offer.deadline)}</p>
      <div className="employment-actions">
        <Button type="button" onClick={() => start(offer)}>Editar</Button>
        <Button type="button" onClick={() => { setEditing(offer); setForm(formOf(offer)); setPreview(true); }}>Previsualizar</Button>
        {offer.status === "DRAFT" && <Button type="button" variant="primary" onClick={() => setConfirm({ id: offer.id, action: "publish" })}>Publicar</Button>}
        {offer.status === "PUBLISHED" && <Button type="button" onClick={() => setConfirm({ id: offer.id, action: "withdraw" })}>Retirar</Button>}
        {offer.status !== "ARCHIVED" && <Button type="button" onClick={() => setConfirm({ id: offer.id, action: "archive" })}>Archivar</Button>}
      </div>
    </article>)}</div> : list && <p className="employment-empty">No hay ofertas que coincidan con estos filtros.</p>}
    {list && list.pages > 1 && <nav aria-label="Paginación de ofertas" className="employment-actions">
      <Button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
      <span>Página {list.page} de {list.pages}</span>
      <Button type="button" disabled={page >= list.pages} onClick={() => setPage(page + 1)}>Siguiente</Button>
    </nav>}
    {editorOpen && <section className="employment-editor" aria-labelledby="employment-editor-title">
      <h2 id="employment-editor-title">{active?.status === "ARCHIVED" ? "Oferta archivada" : active ? "Editar oferta" : "Nueva oferta"}</h2>
      {active?.status !== "ARCHIVED" && <form className="employment-form" onSubmit={save}>
        <label>Puesto<input required maxLength={160} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label>
        <label>Empresa u organización<input required maxLength={160} value={form.organization} onChange={event => setForm({ ...form, organization: event.target.value })} /></label>
        <label>Ubicación<input required maxLength={160} value={form.location} onChange={event => setForm({ ...form, location: event.target.value })} /></label>
        <label>Modalidad<select value={form.mode} onChange={event => setForm({ ...form, mode: event.target.value as Form["mode"] })}><option value="ONSITE">Presencial</option><option value="HYBRID">Híbrida</option><option value="REMOTE">Remota</option></select></label>
        <label>Jornada<select value={form.schedule} onChange={event => setForm({ ...form, schedule: event.target.value as Form["schedule"] })}><option value="FULL_TIME">Completa</option><option value="PART_TIME">Parcial</option><option value="OTHER">Otra</option></select></label>
        <label>Tipo de contrato (opcional)<input maxLength={120} value={form.contractType ?? ""} onChange={event => setForm({ ...form, contractType: event.target.value })} /></label>
        <label className="wide">Descripción<textarea required maxLength={12000} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} /></label>
        <label className="wide">Requisitos<textarea required maxLength={12000} value={form.requirements} onChange={event => setForm({ ...form, requirements: event.target.value })} /></label>
        <label className="wide">Beneficios (opcional)<textarea maxLength={8000} value={form.benefits ?? ""} onChange={event => setForm({ ...form, benefits: event.target.value })} /></label>
        <label className="wide">Enlace HTTPS para postularse<input required type="url" inputMode="url" maxLength={2048} aria-describedby="application-url-help" value={form.applicationUrl} onChange={event => setForm({ ...form, applicationUrl: event.target.value })} /></label>
        <p id="application-url-help" className="wide">El enlace se guarda sin abrirlo ni consultarlo desde el servidor.</p>
        <label>Fecha límite (opcional)<input type="date" value={form.deadline ?? ""} onChange={event => setForm({ ...form, deadline: event.target.value || null })} /></label>
        <div className="employment-actions wide"><Button type="submit" variant="primary" disabled={busy}>{busy ? "Guardando…" : active ? "Guardar cambios" : "Guardar borrador"}</Button><Button type="button" onClick={() => setPreview(value => !value)}>{preview ? "Ocultar vista previa" : "Previsualizar"}</Button><Button type="button" onClick={() => start(null)}>Nueva oferta</Button></div>
      </form>}
      {preview && <article className="employment-preview" aria-label="Vista previa de la oferta"><h3>{form.title || "Título del puesto"}</h3><p>{form.organization || "Empresa u organización"} · {form.location || "Ubicación"}</p><p>{modeNames[form.mode]} · {scheduleNames[form.schedule]} · {form.contractType || "Tipo de contrato sin especificar"}</p><h4>Descripción</h4><pre>{form.description || "Aquí aparecerá la descripción de la oferta."}</pre><h4>Requisitos</h4><pre>{form.requirements || "Aquí aparecerán los requisitos."}</pre>{form.benefits && <><h4>Beneficios</h4><pre>{form.benefits}</pre></>}<p>{dateLabel(form.deadline)}</p>{safeApplicationUrl && <a href={safeApplicationUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Ver enlace externo</a>}</article>}
      {active?.status === "PUBLISHED" && <p>Esta oferta está publicada. Puedes guardar cambios o retirarla.</p>}
    </section>}
    <dialog className="employment-confirm" ref={dialog} aria-labelledby="employment-confirm-title" onCancel={event => { event.preventDefault(); if (!busy) setConfirm(null); }}>
      <section><h2 id="employment-confirm-title">Confirmar acción</h2><p>{confirmText}</p><div className="employment-actions"><Button type="button" disabled={busy} onClick={() => setConfirm(null)}>Cancelar</Button><Button type="button" variant="primary" disabled={busy} onClick={() => void action()}>{busy ? "Procesando…" : "Confirmar"}</Button></div></section>
    </dialog>
  </div>;
}
