"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, ImagePlus, Monitor, RotateCcw, Smartphone } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
import { BrandName, InstitutionalFooter } from "@/components/institutional-identity";
import { defaultFavicon, institutionAttribution } from "@/modules/settings/defaults";
import { Button, EmptyState, PageHeader } from "@/components/ui/elements";
import {
  assetLabels, colorIssues, defaultInstitution, institutionSchema, palette, publicAsset,
  type AssetField, type Institution,
} from "@/modules/settings/institution";
import "./settings.css";

type Published = { settings: Institution; version: number; updatedAt: string };
type Entry = { version: number; changed: string[]; operation: string; restoredFrom: number | null; actorName: string | null; createdAt: string | Date };
type History = { entries: Entry[]; next: number | null };
type Confirmation = { type: "publish" | "discard" } | { type: "restore"; target: number | "defaults" };
type TextFieldName = Exclude<keyof Institution, AssetField | "socialLinks" | "legalLinks">;
const api = "/api/admin/settings";
const fieldLabels: Record<keyof Institution, string> = {
  platformName: "Nombre de la plataforma", slogan: "Eslogan",
  welcomeTitle: "Título de bienvenida", welcomeText: "Texto de bienvenida",
  trainingTitle: "Título del portal formativo", trainingText: "Descripción del portal formativo",
  employmentTitle: "Título del portal de empleo", employmentText: "Descripción del portal de empleo",
  footerText: "Texto del pie de página",
  primaryColor: "Color principal", secondaryColor: "Color secundario", accentColor: "Color de acento",
  contactEmail: "Correo institucional", contactPhone: "Teléfono", contactAddress: "Dirección",
  officialUrl: "Página oficial", socialLinks: "Redes sociales", legalLinks: "Documentos y enlaces legales",
  ...assetLabels,
};

const descriptions: Record<string, string> = {
  initial: "Configuración inicial", publish: "Publicación", restore: "Restauración de una versión",
  defaults: "Restauración de valores predeterminados",
};

async function request<Result>(path = "", init?: RequestInit): Promise<Result> {
  const response = await fetch(api + path, { cache: "no-store", ...init });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "No se pudo completar la operación.");
  return data as Result;
}

function date(value: string | Date) {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" }).format(new Date(value));
}

function Fields({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset className="settings-fields"><legend>{title}</legend>{children}</fieldset>;
}

export function SettingsEditor({ initial, history }: { initial: Published; history: History }) {
  const [published, setPublished] = useState(initial);
  const [draft, setDraft] = useState(initial.settings);
  const [privateAssets, setPrivateAssets] = useState<string[]>([]);
  const [revisions, setRevisions] = useState(history);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<AssetField>();
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const opener = useRef<HTMLElement>(null);
  const changed = JSON.stringify(draft) !== JSON.stringify(published.settings);
  const issues = colorIssues(draft);
  const working = busy || Boolean(uploading);

  useEffect(() => {
    if (!changed) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  function change<K extends keyof Institution>(key: K, value: Institution[K]) {
    setDraft(data => ({ ...data, [key]: value }));
    setError("");
  }

  function assetSource(id: string | null) {
    return id && privateAssets.includes(id) ? api + "/assets/" + id : publicAsset(id);
  }

  function editText(key: TextFieldName, max: number, options: {
    type?: "text" | "email" | "url" | "tel"; required?: boolean; multiline?: boolean;
  } = {}) {
    const value = draft[key] ?? "";
    const update = (value: string) => change(key, value || (options.required ? "" : null));
    return (
      <label className="field">
        {fieldLabels[key]}{options.required ? <span className="sr-only"> (obligatorio)</span> : null}
        {options.multiline
          ? <textarea rows={3} maxLength={max} value={value} onChange={event => update(event.target.value)} />
          : <input type={options.type ?? "text"} maxLength={max} required={options.required}
              value={value} onChange={event => update(event.target.value)} />}
      </label>
    );
  }

  function editColor(key: "primaryColor" | "secondaryColor" | "accentColor") {
    const solid = /^#[a-f0-9]{6}$/i.test(draft[key]);
    const id = `settings-${key}`;
    const issue = issues.find(entry => entry.field === key);
    return (
      <div className="settings-color" key={key}>
        <label className="field">
          {fieldLabels[key]}
          <input type="color" value={solid ? draft[key] : published.settings[key]} onChange={event => change(key, event.target.value)} />
        </label>
        <label className="field">
          Código de color <span className="sr-only">de {fieldLabels[key].toLowerCase()}</span>
          <input value={draft[key]} minLength={7} maxLength={7} pattern="#[0-9a-fA-F]{6}"
            aria-invalid={Boolean(issue) || (!solid && draft[key].length > 0)}
            aria-describedby={issue ? id : undefined}
            required onChange={event => change(key, event.target.value)} />
        </label>
        {issue && <p id={id} className="field-error">{issue.message}</p>}
      </div>
    );
  }

  async function upload(slot: AssetField, file: File) {
    if (working) return;
    setUploading(slot);
    setMessage("");
    setError("");
    try {
      const result = await request<{ id: string }>("/assets?slot=" + slot, { method: "POST", body: file });
      setPrivateAssets(ids => [...ids, result.id]);
      change(slot, result.id);
      setMessage(assetLabels[slot] + " preparado para publicar.");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo cargar la imagen.");
    } finally {
      setUploading(undefined);
    }
  }

  function editImage(key: AssetField, help: string) {
    const image = assetSource(draft[key]);
    return (
      <div className="settings-asset">
        <div className="settings-thumbnail">
          {image ? <Image src={image} width={128} height={74} alt={assetLabels[key] + " seleccionado"} unoptimized />
            : <ImagePlus aria-hidden="true" size={22} />}
        </div>
        <label className="field">
          {assetLabels[key]}
          <input type="file" accept="image/png,image/jpeg,image/webp" aria-describedby={"help-" + key}
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void upload(key, file);
            }} />
          <small id={"help-" + key}>{help}</small>
        </label>
        {image && <Button type="button" onClick={() => change(key, null)}>Quitar {assetLabels[key].toLowerCase()}</Button>}
      </div>
    );
  }

  function editLinks(key: "socialLinks" | "legalLinks") {
    return (
      <div className="settings-links">
        <h3>{fieldLabels[key]}</h3>
        {draft[key].map((link, index) => (
          <div className="settings-link" key={index}>
            <label className="field">Etiqueta del enlace {index + 1}
              <input required maxLength={55} value={link.label} onChange={event => {
                const label = event.target.value;
                change(key, draft[key].map((item, i) => i === index ? { ...item, label } : item));
              }} />
            </label>
            <label className="field">Dirección web {index + 1}
              <input type="url" required maxLength={500} value={link.url} onChange={event => {
                const url = event.target.value;
                change(key, draft[key].map((item, i) => i === index ? { ...item, url } : item));
              }} />
            </label>
            <Button type="button" aria-label={`Quitar enlace ${index + 1} de ${fieldLabels[key].toLowerCase()}`}
              onClick={() => change(key, draft[key].filter((_, i) => i !== index))}>Quitar</Button>
          </div>
        ))}
        <Button type="button" disabled={draft[key].length >= 6}
          onClick={() => change(key, [...draft[key], { url: "", label: "" }])}>Añadir enlace</Button>
      </div>
    );
  }

  function confirm(action: Confirmation, button: HTMLElement | null) {
    opener.current = button;
    setConfirmation(action);
  }

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = institutionSchema.safeParse(draft);
    if (!values.success) {
      const issue = values.error.issues[0];
      setError(issue.code === "custom" ? issue.message : "Revisa «" + (fieldLabels[issue.path[0] as keyof Institution] ?? "configuración") + "».");
      return;
    }
    confirm({ type: "publish" }, (event.nativeEvent as SubmitEvent).submitter);
  }

  function install(state: Published) {
    setPublished(state);
    setDraft(state.settings);
    setPrivateAssets([]);
  }

  async function perform() {
    if (working || !confirmation) return;
    if (confirmation.type === "discard") {
      install(published);
      setConfirmation(undefined);
      setError("");
      setMessage("Cambios descartados.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");
    try {
      const restoring = confirmation.type === "restore";
      const data = restoring
        ? { version: published.version, target: confirmation.target }
        : { version: published.version, settings: draft };
      const next = await request<Published>(restoring ? "/restore" : "", {
        method: restoring ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      install(next);
      setConfirmation(undefined);
      setMessage(restoring ? "Configuración restaurada y publicada." : "Configuración publicada.");
      router.refresh();
      setRevisions(await request<History>("/history"));
    } catch (problem) {
      setConfirmation(undefined);
      setError(problem instanceof Error ? problem.message : "No se pudo guardar la configuración.");
    } finally {
      setBusy(false);
    }
  }

  async function reload() {
    setBusy(true);
    setError("");
    try {
      const [next, entries] = await Promise.all([request<Published>(), request<History>("/history")]);
      install(next);
      setRevisions(entries);
      router.refresh();
      setMessage("Última versión cargada.");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo cargar la configuración.");
    } finally { setBusy(false); }
  }

  async function moreHistory() {
    if (!revisions.next) return;
    setBusy(true);
    try {
      const result = await request<History>("/history?before=" + revisions.next);
      setRevisions({ entries: [...revisions.entries, ...result.entries], next: result.next });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo cargar el historial.");
    } finally { setBusy(false); }
  }

  const previewColors = {
    primaryColor: /^#[a-f0-9]{6}$/i.test(draft.primaryColor) ? draft.primaryColor : defaultInstitution.primaryColor,
    secondaryColor: /^#[a-f0-9]{6}$/i.test(draft.secondaryColor) ? draft.secondaryColor : defaultInstitution.secondaryColor,
    accentColor: /^#[a-f0-9]{6}$/i.test(draft.accentColor) ? draft.accentColor : defaultInstitution.accentColor,
  };

  return (
    <div className="settings-editor">
      <PageHeader title="Personalización institucional" description="Actualiza la identidad y los contenidos de la plataforma. Los cambios se aplican al publicar." />
      <div className="settings-toolbar">
        <div className="settings-save-state">
          <p>{changed ? "Cambios sin guardar" : `Versión publicada ${published.version}`}</p>
          <p role="status">{uploading ? "Preparando imagen…" : message}</p>
        </div>
        <div className="actions">
          <Button form="institution-edit" type="submit" variant="primary" disabled={working || !changed}>Publicar cambios</Button>
          <Button type="button" disabled={working || !changed} onClick={event => confirm({ type: "discard" }, event.currentTarget)}>Descartar cambios</Button>
        </div>
      </div>
      {error && <div className="settings-error"><p role="alert">{error}</p>
        {error.startsWith("Otra sesión") && <Button type="button" onClick={() => void reload()}>Cargar última versión</Button>}
      </div>}
      <div className="settings-columns">
        <form id="institution-edit" onSubmit={publish}>
          <fieldset disabled={working} className="settings-form">
            <legend className="sr-only">Editar configuración institucional</legend>
            <Fields title="Identidad institucional">
              {editText("platformName", 100, { required: true })}
              {editText("slogan", 140)}
              {editImage("logoId", "PNG, JPEG o WebP. Hasta 2 MB. Si no subes un logotipo, se muestra el isotipo predeterminado.")}
              {editImage("faviconId", "Icono de la pestaña. PNG, JPEG o WebP. Hasta 2 MB. Si no subes uno, se usa el icono predeterminado.")}
            </Fields>
            <Fields title="Apariencia">
              <p>El selector visual y el código editan el mismo color. Revisa el contraste en claro y oscuro.</p>
              {editColor("primaryColor")}{editColor("secondaryColor")}{editColor("accentColor")}
              <Button type="button" onClick={() => setDraft({ ...draft, primaryColor: defaultInstitution.primaryColor, secondaryColor: defaultInstitution.secondaryColor, accentColor: defaultInstitution.accentColor })}>Aplicar paleta azul del isotipo</Button>
              <p>Paleta predeterminada: principal #69B2E6, enlaces y acciones #17628F, acento suave #EAF5FC. Solo cambia el borrador; revisa ambos temas antes de publicar.</p>
            </Fields>
            <Fields title="Imágenes">
              {editImage("loginBackgroundId", "Se muestra en las pantallas de acceso. Hasta 10 MB.")}
              {editImage("welcomeImageId", "Acompaña el saludo del participante. Hasta 10 MB.")}
            </Fields>
            <Fields title="Contenidos">
              {editText("welcomeTitle", 100, { required: true })}
              {editText("welcomeText", 450, { multiline: true })}
              {editText("trainingTitle", 100, { required: true })}
              {editText("trainingText", 450, { multiline: true })}
              {editText("employmentTitle", 100, { required: true })}
              {editText("employmentText", 450, { multiline: true })}
              {editText("footerText", 450, { multiline: true })}
            </Fields>
            <Fields title="Contacto y enlaces">
              {editText("contactEmail", 254, { type: "email" })}
              {editText("contactPhone", 35, { type: "tel" })}
              {editText("contactAddress", 200)}
              {editText("officialUrl", 500, { type: "url" })}
              {editLinks("socialLinks")}
              {editLinks("legalLinks")}
            </Fields>
          </fieldset>
        </form>
        <section className="settings-preview-column" aria-labelledby="preview-title">
          <h2 id="preview-title">Vista previa</h2>
          <p>Solo visible en este editor.</p>
          <div className="actions">
            <Button type="button" aria-pressed={theme === "light"} onClick={() => setTheme("light")}>Claro</Button>
            <Button type="button" aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>Oscuro</Button>
            <Button type="button" aria-pressed={viewport === "desktop"} onClick={() => setViewport("desktop")}>
              <Monitor size={16} aria-hidden="true" /> Escritorio
            </Button>
            <Button type="button" aria-pressed={viewport === "mobile"} onClick={() => setViewport("mobile")}>
              <Smartphone size={16} aria-hidden="true" /> Móvil
            </Button>
          </div>
          <div className="institution-preview" role="region" aria-label="Muestra de la interfaz" tabIndex={0} data-theme={theme} data-viewport={viewport} style={palette(previewColors) as CSSProperties}>
            <div className="preview-brand">
              <BrandName name={draft.platformName || defaultInstitution.platformName} logo={assetSource(draft.logoId)} />
              <Image src={assetSource(draft.faviconId) ?? defaultFavicon} alt="Icono de pestaña" width={24} height={24} unoptimized />
            </div>
            <div className="preview-welcome">
              {draft.loginBackgroundId && <Image src={assetSource(draft.loginBackgroundId)!} alt="Fondo del login" width={500} height={190} unoptimized />}
              <div>
                <p>{draft.slogan || institutionAttribution}</p>
                <h3>{draft.welcomeTitle}</h3>
                {draft.welcomeText && <p>{draft.welcomeText}</p>}
              </div>
            </div>
            <div className="preview-portals">
              {draft.welcomeImageId && <Image src={assetSource(draft.welcomeImageId)!} alt="Imagen de bienvenida" width={500} height={180} unoptimized />}
              <h3>{draft.trainingTitle}</h3>{draft.trainingText && <p>{draft.trainingText}</p>}
              <h3>{draft.employmentTitle}</h3>{draft.employmentText && <p>{draft.employmentText}</p>}
              <div className="preview-actions" aria-label="Ejemplo de colores de acciones">
                <span className="button primary">Acción principal</span>
                <span className="preview-link">Ejemplo de enlace</span>
              </div>
            </div>
            {(draft.contactEmail || draft.contactPhone || draft.officialUrl || draft.socialLinks.length > 0 || draft.legalLinks.length > 0) && (
              <div className="preview-portals">
                {draft.contactEmail && <p>{draft.contactEmail}</p>}
                {draft.contactPhone && <p>{draft.contactPhone}</p>}
                {draft.officialUrl && <p>{draft.officialUrl}</p>}
                {[...draft.socialLinks, ...draft.legalLinks].map(({ label }, index) => <p key={index}>{label}</p>)}
              </div>
            )}
            <InstitutionalFooter settings={{
              ...draft, contactEmail: null, contactPhone: null, officialUrl: null, socialLinks: [], legalLinks: [],
            }} />
          </div>
        </section>
      </div>
      <section className="settings-history" aria-labelledby="history-title">
        <div className="settings-toolbar">
          <h2 id="history-title">Historial de versiones</h2>
          <Button type="button" disabled={working} onClick={event => confirm({ type: "restore", target: "defaults" }, event.currentTarget)}>
            <RotateCcw size={16} aria-hidden="true" /> Restaurar valores predeterminados
          </Button>
        </div>
        {revisions.entries.length ? (
          <ol>
            {revisions.entries.map(entry => (
              <li key={entry.version}>
                <div>
                  <strong>Versión {entry.version} · {descriptions[entry.operation]}</strong>
                  <p>{date(entry.createdAt)} · {entry.actorName ?? "Sistema"}
                    {entry.restoredFrom && ` · Desde la versión ${entry.restoredFrom}`}</p>
                  {entry.changed.length > 0 && <p>{entry.changed.map(key => fieldLabels[key as keyof Institution]).filter(Boolean).join(", ")}</p>}
                </div>
                {entry.version < published.version && <Button type="button" disabled={working}
                  onClick={event => confirm({ type: "restore", target: entry.version }, event.currentTarget)}>Restaurar versión {entry.version}</Button>}
              </li>
            ))}
          </ol>
        ) : <EmptyState title="Aún no hay versiones" message="Las publicaciones aparecerán aquí." />}
        {revisions.next && <Button type="button" disabled={working} onClick={() => void moreHistory()}>Ver versiones anteriores</Button>}
      </section>
      {confirmation && <Dialog
        title={confirmation.type === "publish" ? "Publicar configuración" : confirmation.type === "discard" ? "Descartar cambios" : "Restaurar configuración"}
        description={confirmation.type === "discard"
          ? "Se perderán los cambios de esta edición."
          : "La configuración seleccionada se aplicará a toda la plataforma y quedará registrada como una nueva versión."}
        busy={busy}
        restoreFocus={opener}
        close={() => { if (!busy) setConfirmation(undefined); }}
      >
        <div className="actions">
          <Button type="button" disabled={busy} onClick={() => setConfirmation(undefined)}>Cancelar</Button>
          <Button type="button" variant="primary" disabled={busy} onClick={() => void perform()}>
            <Check size={16} aria-hidden="true" /> {busy ? "Guardando…" : "Confirmar"}
          </Button>
        </div>
      </Dialog>}
    </div>
  );
}
