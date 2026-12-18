"use client";

import { Film, FileText, ImageIcon, Captions, CloudUpload, Link2, Archive, LayoutGrid, List } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, EmptyState, ErrorState, LoadingState, StatCard } from "@/components/ui/elements";
import { Dialog } from "@/components/ui/dialog";
import { MediaPreview } from "@/components/media/player";
import {
  kindLabels, kinds, statusLabels, statuses, type Kind, type MediaDirectory, type MediaItem, type Track,
} from "@/modules/media/contracts";

const endpoint = "/api/admin/media";
type Directory = MediaDirectory & { limits: Record<Kind, number> };
type Window = { mode: "upload" | "external" } | { mode: "preview" | "edit" | "archive"; item: MediaItem };
const initialQuery = "status=active&sort=recent";
const kindsIcon = { VIDEO: Film, IMAGE: ImageIcon, PDF: FileText, SUBTITLE: Captions };
const bytesFormat = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "Europe/Madrid" });

function size(bytes: number) {
  const units = bytes >= 1024 ** 3 ? [1024 ** 3, "GiB"] as const
    : bytes >= 1024 ** 2 ? [1024 ** 2, "MiB"] as const
    : bytes >= 1024 ? [1024, "KiB"] as const : [1, "B"] as const;
  return bytesFormat.format(bytes / units[0]) + " " + units[1];
}

function displayDuration(duration: number) {
  const seconds = Math.floor(duration / 1000);
  const minutes = Math.floor(seconds / 60);
  return [Math.floor(minutes / 60), minutes % 60, seconds % 60].map(unit => String(unit).padStart(2, "0")).join(":");
}

const descriptions: Record<Kind, string> = {
  VIDEO: "MP4 exportado con vídeo H.264 y audio AAC si tiene sonido.",
  IMAGE: "Imagen fija PNG, JPEG o WebP.",
  PDF: "Documento PDF sin cifrado ni JavaScript, hasta 500 páginas.",
  SUBTITLE: "Archivo WebVTT en UTF-8.",
};
const accept: Record<Kind, string> = {
  VIDEO: ".mp4,video/mp4", IMAGE: "image/png,image/jpeg,image/webp", PDF: "application/pdf,.pdf", SUBTITLE: ".vtt,text/vtt",
};

async function request<T>(path = "", options?: RequestInit): Promise<T> {
  const response = await fetch(endpoint + path, { cache: "no-store", ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "No se pudo completar la operación.");
  return data as T;
}

function mutation(path: string, method: "POST" | "PATCH", data: object) {
  return request(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
}

function FileForm({ limits, saved, setWorking, registerCancel }: {
  limits: Directory["limits"]; saved: (message: string) => void; setWorking: (value: boolean) => void;
  registerCancel: (cancel: (() => void) | null) => void;
}) {
  const [kind, setKind] = useState<Kind>("VIDEO");
  const [file, setFile] = useState<File>();
  const [title, setTitle] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const transfer = useRef<XMLHttpRequest | null>(null);

  useEffect(() => () => { transfer.current?.abort(); }, []);

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || transfer.current) return;
    if (!file.size || file.size > limits[kind]) {
      setError("El archivo debe tener contenido y pesar como máximo " + size(limits[kind]) + ".");
      return;
    }

    const xhr = new XMLHttpRequest();
    transfer.current = xhr;
    registerCancel(() => xhr.abort());
    setError("");
    setProgress(0);
    setProcessing(false);
    setWorking(true);
    function finish(message?: string) {
      transfer.current = null;
      registerCancel(null);
      setWorking(false);
      setProgress(null);
      setProcessing(false);
      if (message) setError(message);
    }
    xhr.open("POST", endpoint + "/upload?kind=" + kind);
    xhr.responseType = "json";
    xhr.timeout = 21 * 60 * 1000;
    xhr.setRequestHeader("X-Media-Title", encodeURIComponent(title));
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) setProgress(Math.min(100, Math.round(event.loaded * 100 / event.total)));
    };
    xhr.upload.onload = () => { setProgress(100); setProcessing(true); };
    xhr.onload = () => {
      finish(xhr.status === 201 ? undefined : xhr.response?.error ?? "No se pudo completar la carga.");
      if (xhr.status === 201) saved("Archivo incorporado a la biblioteca.");
    };
    xhr.onabort = () => finish("Carga cancelada. Puedes volver a intentarlo.");
    xhr.onerror = xhr.ontimeout = () => finish("Se perdió la conexión. Vuelve a intentarlo.");
    xhr.send(file);
  }

  return (
    <form onSubmit={send}>
      <fieldset disabled={progress !== null} className="media-fields">
        <label className="field">Tipo de archivo
          <select value={kind} onChange={event => {
            setKind(event.target.value as Kind); setFile(undefined); setError("");
          }}>
            {kinds.map(item => <option value={item} key={item}>{kindLabels[item]}</option>)}
          </select>
        </label>
        <label className="field">Seleccionar archivo
          <input key={kind} type="file" accept={accept[kind]} required aria-describedby="media-file-formats"
            onChange={event => {
              const candidate = event.target.files?.[0];
              setFile(candidate);
              setError(candidate && candidate.size > limits[kind] ? "El archivo supera " + size(limits[kind]) + "." : "");
              if (candidate && !title) setTitle(candidate.name.replace(/\.[^.]+$/, "").replace(/[\r\n]/g, " ").slice(0, 120));
            }} />
        </label>
        <p id="media-file-formats">{descriptions[kind]} Hasta {size(limits[kind])}.</p>
        {file && <p className="media-file-name">{file.name} · {size(file.size)} · {kindLabels[kind]}</p>}
        <label className="field">Título
          <input required maxLength={120} value={title} onChange={event => setTitle(event.target.value)} />
        </label>
      </fieldset>
      {progress !== null && (
        <div className="media-progress">
          <label htmlFor="file-transfer-progress">Transferencia del archivo</label>
          <progress id="file-transfer-progress" value={progress} max={100} />
          <p role="status">{processing ? "Archivo recibido. Validando…" : "Enviando archivo…"}</p>
        </div>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
      {progress === null ? (
        <Button type="submit" variant="primary" disabled={!file || file.size > limits[kind]}>Subir archivo</Button>
      ) : <Button type="button" onClick={() => transfer.current?.abort()}>Cancelar carga</Button>}
    </form>
  );
}

function useOptions(kind: "IMAGE" | "SUBTITLE", search: string, enabled: boolean) {
  const [entries, setEntries] = useState<MediaItem[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ kind, status: "READY", q: search, size: "40", sort: "title" });
      void request<Directory>("?" + query, { signal: controller.signal }).then(result => {
        setEntries(result.entries);
        setError(false);
      }).catch(() => { if (!controller.signal.aborted) setError(true); });
    }, 160);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [kind, search, enabled]);
  return { entries, error };
}

function AvailableOptions({ entries, current, fallback }: { entries: MediaItem[]; current: string; fallback: string }) {
  return (
    <>
      {current && !entries.some(item => item.id === current) && <option value={current}>{fallback}</option>}
      {entries.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
    </>
  );
}

function MetadataForm({ item, saved, setWorking, working }: {
  item?: MediaItem; saved: (message: string) => void; setWorking: (value: boolean) => void; working: boolean;
}) {
  const descriptionId = useId();
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [url, setUrl] = useState("");
  const [coverId, setCover] = useState(item?.coverId ?? "");
  const [tracks, setTracks] = useState<Track[]>(item?.tracks ?? []);
  const [coverSearch, setCoverSearch] = useState("");
  const [trackSearch, setTrackSearch] = useState("");
  const [error, setError] = useState("");
  const canCover = !item || item.kind === "VIDEO";
  const canTrack = item?.kind === "VIDEO" && item.origin === "LOCAL";
  const covers = useOptions("IMAGE", coverSearch, canCover);
  const subtitles = useOptions("SUBTITLE", trackSearch, canTrack);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    setWorking(true);
    setError("");
    try {
      const common = { title, description: description || null, coverId: coverId || null };
      await (item ? mutation("/" + item.id, "PATCH", { ...common, tracks })
        : mutation("", "POST", { ...common, url }));
      saved(item ? "Cambios guardados." : "Vídeo externo incorporado.");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudieron guardar los cambios.");
    } finally { setWorking(false); }
  }

  function revise(index: number, patch: Partial<Track>) {
    setTracks(values => values.map((track, position) => position === index ? { ...track, ...patch } : track));
  }

  return (
    <form onSubmit={send}>
      <fieldset className="media-fields" disabled={working}>
        <label className="field">Título
          <input value={title} required maxLength={120} onChange={event => setTitle(event.target.value)} />
        </label>
        <div className="field">
          <label htmlFor={descriptionId}>Descripción</label>
          <textarea id={descriptionId} value={description} rows={3} maxLength={1600} onChange={event => setDescription(event.target.value)} />
        </div>
        {!item && <label className="field">Enlace de YouTube o Vimeo
          <input type="url" value={url} required maxLength={1000} onChange={event => setUrl(event.target.value)} />
        </label>}
        {canCover && (
          <fieldset className="media-fields media-subfields">
            <legend>Portada</legend>
            <label className="field">Buscar imagen
              <input type="search" value={coverSearch} maxLength={120} onChange={event => setCoverSearch(event.target.value)} />
            </label>
            <label className="field">Imagen de portada
              <select value={coverId} onChange={event => setCover(event.target.value)}>
                <option value="">Sin portada</option>
                <AvailableOptions entries={covers.entries} current={coverId} fallback="Imagen seleccionada" />
              </select>
            </label>
            {covers.error && <p role="alert">No se pudieron cargar las imágenes.</p>}
          </fieldset>
        )}
        {canTrack && (
          <fieldset className="media-fields media-subfields">
            <legend>Subtítulos</legend>
            <label className="field">Buscar archivo de subtítulos
              <input type="search" value={trackSearch} maxLength={120} onChange={event => setTrackSearch(event.target.value)} />
            </label>
            {tracks.map((track, index) => (
              <fieldset key={index} className="media-fields media-track">
                <legend>Pista {index + 1}</legend>
                <label className="field">Archivo de subtítulos
                  <select value={track.resourceId} required onChange={event => revise(index, { resourceId: event.target.value })}>
                    <option value="">Seleccionar archivo WebVTT</option>
                    <AvailableOptions entries={subtitles.entries} current={track.resourceId} fallback="Archivo seleccionado" />
                  </select>
                </label>
                <label className="field">Idioma
                  <input required placeholder="es" pattern="[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8}){0,2}"
                    maxLength={21} value={track.language} onChange={event => revise(index, { language: event.target.value })} />
                </label>
                <label className="field">Etiqueta visible
                  <input required maxLength={50} value={track.label} onChange={event => revise(index, { label: event.target.value })} />
                </label>
                <label className="media-check"><input type="checkbox" checked={track.isDefault} onChange={event => {
                  const enabled = event.target.checked;
                  setTracks(values => values.map((value, position) => ({ ...value, isDefault: position === index && enabled })));
                }} /> Pista predeterminada</label>
                <Button type="button" onClick={() => setTracks(values => values.filter((_, position) => index !== position))}>Quitar pista</Button>
              </fieldset>
            ))}
            {subtitles.error && <p role="alert">No se pudieron cargar los subtítulos.</p>}
            <Button type="button" disabled={tracks.length >= 12} onClick={() => setTracks(values => [
              ...values, { resourceId: "", language: values.length === 0 ? "es" : "", label: values.length === 0 ? "Español" : "", isDefault: false },
            ])}>Añadir pista</Button>
          </fieldset>
        )}
      </fieldset>
      {error && <p role="alert" className="field-error">{error}</p>}
      <Button type="submit" variant="primary" disabled={working}>{working ? "Guardando…" : item ? "Guardar cambios" : "Añadir vídeo"}</Button>
    </form>
  );
}

export function MediaLibrary() {
  const [result, setResult] = useState<Directory>();
  const [query, setQuery] = useState(initialQuery);
  const [revision, refresh] = useState(0);
  const [pending, setPending] = useState(true);
  const [grid, setGrid] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [window, setWindow] = useState<Window>();
  const [working, setWorking] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const opener = useRef<HTMLElement>(null);
  const cancel = useRef<(() => void) | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void request<Directory>("?" + query, { signal: controller.signal }).then(setResult).catch(problem => {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : "No se pudo cargar la biblioteca.");
    }).finally(() => { if (!controller.signal.aborted) setPending(false); });
    return () => controller.abort();
  }, [query, revision]);

  function load() {
    setPending(true);
    setError("");
    refresh(value => value + 1);
  }

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) params.set(key, String(value));
    const next = params.toString();
    if (next === query) load();
    else { setPending(true); setError(""); setQuery(next); }
  }

  function changePage(page: number) {
    const params = new URLSearchParams(query);
    params.set("page", String(page));
    setPending(true);
    setError("");
    setQuery(params.toString());
  }

  function show(next: Window, trigger: HTMLElement) {
    opener.current = trigger;
    setDialogError("");
    setMessage("");
    setWindow(next);
  }

  function close() {
    if (working) {
      cancel.current?.();
      return;
    }
    setWindow(undefined);
    load();
  }

  function saved(text: string) {
    setWindow(undefined);
    setMessage(text);
    load();
  }

  async function archive(item: MediaItem) {
    if (working) return;
    setWorking(true);
    setDialogError("");
    try {
      await mutation("/" + item.id + "/archive", "POST", {});
      saved("Recurso archivado.");
    } catch (problem) {
      setDialogError(problem instanceof Error ? problem.message : "No se pudo archivar.");
    } finally { setWorking(false); }
  }

  function action(text: string, next: Window): ReactNode {
    return <Button type="button" onClick={event => show(next, event.currentTarget)}>{text}</Button>;
  }

  return (
    <>
      <div className="media-actions actions">
        <Button type="button" variant="primary" disabled={!result} onClick={event => show({ mode: "upload" }, event.currentTarget)}>
          <CloudUpload size={18} aria-hidden="true" /> Subir archivo
        </Button>
        <Button type="button" onClick={event => show({ mode: "external" }, event.currentTarget)}>
          <Link2 size={18} aria-hidden="true" /> Añadir vídeo externo
        </Button>
      </div>
      <p className="media-message" role="status">{message}</p>
      {result && <dl className="stats-strip media-stats" aria-label="Resumen de almacenamiento">
        <StatCard label="Vídeos locales" value={result.summary.localVideos} />
        <StatCard label="Vídeos externos" value={result.summary.externalVideos} />
        <StatCard label="Imágenes y documentos" value={result.summary.images + result.summary.documents} />
        <StatCard label="Espacio utilizado" value={size(result.summary.storedBytes)} />
      </dl>}
      <form className="media-filters" aria-label="Filtros de la biblioteca" onSubmit={filter}>
        <label className="field">Buscar por título<input type="search" name="q" maxLength={120} /></label>
        <label className="field">Tipo
          <select name="kind"><option value="">Todos</option>
            {kinds.map(kind => <option key={kind} value={kind}>{kindLabels[kind]}</option>)}
          </select>
        </label>
        <label className="field">Origen
          <select name="origin"><option value="">Todos</option><option value="LOCAL">Archivo local</option><option value="EXTERNAL">Enlace externo</option></select>
        </label>
        <label className="field">Estado
          <select name="status" defaultValue="active"><option value="active">Sin archivar</option><option value="">Todos</option>
            {statuses.map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
          </select>
        </label>
        <label className="field">Orden
          <select name="sort"><option value="recent">Fecha</option><option value="title">Título</option><option value="size">Tamaño</option></select>
        </label>
        <Button type="submit">Aplicar filtros</Button>
      </form>
      <div className="media-results-header">
        <p>{result?.total ?? 0} {result?.total === 1 ? "recurso" : "recursos"}</p>
        <div className="actions" aria-label="Presentación">
          <Button type="button" aria-pressed={!grid} onClick={() => setGrid(false)}><List size={16} aria-hidden="true" /> Lista</Button>
          <Button type="button" aria-pressed={grid} onClick={() => setGrid(true)}><LayoutGrid size={16} aria-hidden="true" /> Cuadrícula</Button>
          <Button type="button" disabled={pending} onClick={load}>Actualizar</Button>
        </div>
      </div>
      {pending && !result ? <LoadingState message="Cargando biblioteca…" /> : error ? <ErrorState message={error} retry={load} /> : (
        result?.entries.length ? (
          <ul className={`media-items${grid ? " media-grid" : ""}`} aria-label="Recursos multimedia" aria-busy={pending}>
            {result.entries.map(item => {
              const Icon = kindsIcon[item.kind];
              return (
                <li key={item.id} className="media-item">
                  <div className="media-item-title">
                    <span className="media-kind-icon"><Icon size={20} aria-hidden="true" /></span>
                    <div><h2>{item.title}</h2>
                      <p>{kindLabels[item.kind]} · {item.provider ? item.provider === "YOUTUBE" ? "YouTube" : "Vimeo" : "Archivo local"}
                        {item.bytes ? " · " + size(item.bytes) : ""}</p>
                    </div>
                  </div>
                  <div className="media-item-status">
                    <span className={`badge ${item.status === "READY" ? "success" : "warning"}`}>{statusLabels[item.status]}</span>
                    <small>{dateFormat.format(new Date(item.createdAt))}</small>
                  </div>
                  {item.failure && <p className="field-error media-failure">{item.failure}</p>}
                  {item.status === "READY" && <div className="actions">
                    {action("Vista previa", { mode: "preview", item })}
                    {action("Editar", { mode: "edit", item })}
                    {action("Archivar", { mode: "archive", item })}
                  </div>}
                </li>
              );
            })}
          </ul>
        ) : <EmptyState title="No hay recursos para mostrar" message="Sube un archivo o prueba con otros filtros." />
      )}
      {result && result.total > result.size && (
        <nav className="media-pagination" aria-label="Páginas de la biblioteca">
          <Button type="button" disabled={pending || result.page <= 1} onClick={() => changePage(result.page - 1)}>Anterior</Button>
          <span>Página {result.page} de {Math.ceil(result.total / result.size)}</span>
          <Button type="button" disabled={pending || result.page * result.size >= result.total} onClick={() => changePage(result.page + 1)}>Siguiente</Button>
        </nav>
      )}
      {window && <Dialog
        title={window.mode === "upload" ? "Subir archivo" : window.mode === "external" ? "Añadir vídeo externo"
          : window.mode === "edit" ? "Editar recurso" : window.mode === "archive" ? "Archivar recurso" : "Vista previa"}
        description={window.mode === "archive" ? "El archivo se conservará y dejará de estar disponible para reproducir." : undefined}
        close={close} busy={working} restoreFocus={opener}
      >
        {window.mode === "upload" && result && <FileForm limits={result.limits} saved={saved} setWorking={setWorking} registerCancel={action => { cancel.current = action; }} />}
        {window.mode === "external" && <MetadataForm working={working} setWorking={setWorking} saved={saved} />}
        {window.mode === "edit" && <MetadataForm item={window.item} working={working} setWorking={setWorking} saved={saved} />}
        {window.mode === "preview" && <>
          <h3>{window.item.title}</h3>
          {window.item.description && <p>{window.item.description}</p>}
          {(window.item.durationMs || window.item.width || window.item.height) && <p>
            {window.item.durationMs ? displayDuration(window.item.durationMs) + " · " : ""}
            {window.item.width} × {window.item.height} px
          </p>}
          <MediaPreview item={window.item} />
        </>}
        {window.mode === "archive" && <>
          <p>{window.item.title}</p>
          {dialogError && <p className="field-error" role="alert">{dialogError}</p>}
          <div className="actions">
            <Button type="button" onClick={close} disabled={working}>Cancelar</Button>
            <Button type="button" variant="danger" onClick={() => void archive(window.item)} disabled={working}>
              <Archive size={17} aria-hidden="true" /> Confirmar archivado
            </Button>
          </div>
        </>}
      </Dialog>}
    </>
  );
}
