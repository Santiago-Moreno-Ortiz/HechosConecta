"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { MediaItem, Track } from "@/modules/media/contracts";
import { externalMediaPrivacyState } from "@/modules/media/external-privacy";
import type { PlaybackEvent } from "@/modules/learning/provider-events";

export type { PlaybackEvent } from "@/modules/learning/provider-events";

const assetUrl = (id: string) => "/api/media/" + id;

export function LocalVideo({ id, title, coverId, tracks, onPlayback, initialPosition = 0 }: {
  id: string;
  title: string;
  coverId: string | null;
  tracks: Track[];
  onPlayback?: (event: PlaybackEvent) => void;
  initialPosition?: number;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  function emit(type: PlaybackEvent["type"]) {
    const element = video.current;
    if (element && Number.isFinite(element.duration)) {
      const played = Array.from({ length: element.played.length }, (_, index) => ({ start: element.played.start(index), end: element.played.end(index) })).filter(item => item.end > item.start);
      onPlayback?.({ type, position: element.currentTime, duration: element.duration, played });
    }
  }
  return (
    <div className="media-player">
      <video ref={video} aria-label={title} controls playsInline preload="metadata" src={assetUrl(id)}
        poster={coverId ? assetUrl(coverId) : undefined}
        onPlay={() => emit("play")} onPause={() => emit("pause")} onTimeUpdate={() => emit("progress")}
        onEnded={() => emit("ended")} onError={() => setFailed(true)} onLoadedMetadata={() => { setFailed(false); if (video.current && initialPosition > 0 && initialPosition < video.current.duration) video.current.currentTime = initialPosition; }}>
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

/** Cerrado hasta que exista información aprobada y un control operativo de consentimiento. */
export function ExternalVideo({ item }: { item: MediaItem; onPlayback?: (event: PlaybackEvent) => void; initialPosition?: number }) {
  const privacyState = externalMediaPrivacyState(item.provider, item.externalId);
  if (privacyState === "BLOQUEADO") return <p role="alert" data-privacy-state={privacyState}>El proveedor no está disponible para este vídeo.</p>;
  const name = item.provider === "YOUTUBE" ? "YouTube" : "Vimeo";
  return <div className="media-player" data-privacy-state={privacyState} aria-label={`Vídeo de ${name} no disponible`}>
    {item.coverId && <Image className="media-preview-image" src={assetUrl(item.coverId)} alt="" width={640} height={360} unoptimized />}
    <p>El vídeo de {name} no está disponible mientras se revisa la información de privacidad de este proveedor.</p>
    <p>Este vídeo no puede completarse en la plataforma por ahora. Si hay materiales asociados, puedes consultarlos; su equivalencia está pendiente de revisión. Contacta con la asociación para solicitar una alternativa.</p>
    <p><a href="/cuenta/privacidad">Consultar privacidad y derechos</a></p>
  </div>;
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
