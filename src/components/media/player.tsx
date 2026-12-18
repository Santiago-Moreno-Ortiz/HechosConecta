"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/elements";
import { providerUrls, type MediaItem, type Track } from "@/modules/media/contracts";

type PlaybackEvent = { type: "play" | "pause" | "progress" | "ended"; position: number; duration: number };

const assetUrl = (id: string) => "/api/media/" + id;

export function LocalVideo({ id, title, coverId, tracks, onPlayback }: {
  id: string;
  title: string;
  coverId: string | null;
  tracks: Track[];
  onPlayback?: (event: PlaybackEvent) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  function emit(type: PlaybackEvent["type"]) {
    const element = video.current;
    if (element && Number.isFinite(element.duration)) {
      onPlayback?.({ type, position: element.currentTime, duration: element.duration });
    }
  }
  return (
    <div className="media-player">
      <video ref={video} aria-label={title} controls playsInline preload="metadata" src={assetUrl(id)}
        poster={coverId ? assetUrl(coverId) : undefined}
        onPlay={() => emit("play")} onPause={() => emit("pause")} onTimeUpdate={() => emit("progress")}
        onEnded={() => emit("ended")} onError={() => setFailed(true)} onLoadedMetadata={() => setFailed(false)}>
        {tracks.map(track => <track key={track.language} kind="captions" label={track.label} srcLang={track.language}
          src={assetUrl(track.resourceId)} default={track.isDefault} />)}
        Este navegador no puede reproducir el vídeo.
      </video>
      <label className="media-inline-field">Velocidad
        <select defaultValue="1" onChange={event => {
          if (video.current) video.current.playbackRate = Number(event.target.value);
        }}>
          <option value="0.5">0,5×</option><option value="0.75">0,75×</option><option value="1">Normal</option>
          <option value="1.25">1,25×</option><option value="1.5">1,5×</option><option value="2">2×</option>
        </select>
      </label>
      {failed && <p role="alert" className="field-error">No se pudo reproducir el vídeo. Vuelve a abrir la vista previa y comprueba que el archivo siga disponible.</p>}
    </div>
  );
}

function ExternalVideo({ item }: { item: MediaItem }) {
  const [loaded, setLoaded] = useState(false);
  const urls = item.provider && item.externalId ? providerUrls(item.provider, item.externalId) : null;
  if (!urls) return <p role="alert">El proveedor no está disponible para este vídeo.</p>;
  const name = item.provider === "YOUTUBE" ? "YouTube" : "Vimeo";
  return (
    <div className="media-player">
      {loaded ? (
        <iframe className="media-embed" title={`${item.title} en ${name}`} src={urls.embed}
          sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="strict-origin-when-cross-origin"
          allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
      ) : (
        <>
          {item.coverId && <Image className="media-preview-image" src={assetUrl(item.coverId)} alt="" width={640} height={360} unoptimized />}
          <p>Al cargar el reproductor se establecerá una conexión con {name}.</p>
          <Button type="button" variant="primary" onClick={() => setLoaded(true)}>Cargar reproductor de {name}</Button>
        </>
      )}
      <p>Si el vídeo no se reproduce aquí, su proveedor puede haber restringido la inserción.</p>
      <a href={urls.external} target="_blank" rel="noopener noreferrer">Abrir en {name} (nueva pestaña)</a>
    </div>
  );
}

function SubtitlePreview({ id }: { id: string }) {
  const [text, setText] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(assetUrl(id), { signal: controller.signal, cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error();
      setText(await response.text());
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [id]);
  if (error) return <p role="alert" className="field-error">No se pudo leer el archivo de subtítulos.</p>;
  return text ? <pre className="media-vtt" tabIndex={0} role="region" aria-label="Contenido WebVTT">{text}</pre>
    : <p role="status">Cargando subtítulos…</p>;
}

export function MediaPreview({ item }: { item: MediaItem }) {
  if (item.kind === "VIDEO") return item.origin === "EXTERNAL" ? <ExternalVideo item={item} /> : <LocalVideo {...item} />;
  if (item.kind === "SUBTITLE") return <SubtitlePreview id={item.id} />;
  if (item.kind === "PDF") return (
    <>
      <Image className="media-preview-image" src={assetUrl(item.id) + "?preview=1"}
        alt={`Primera página de ${item.title}`} width={650} height={900} unoptimized />
      <a href={assetUrl(item.id)}>Descargar PDF ({item.pages} {item.pages === 1 ? "página" : "páginas"})</a>
    </>
  );
  return <Image className="media-preview-image" src={assetUrl(item.id)} alt={item.title}
    width={item.width ?? 640} height={item.height ?? 360} unoptimized />;
}
