"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/elements";
import { providerUrls, type MediaItem, type Track } from "@/modules/media/contracts";
import { youtubeEvent, vimeoEvent, type PlaybackEvent } from "@/modules/learning/provider-events";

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

type YoutubePlayer = { getCurrentTime(): number; getDuration(): number; seekTo(seconds: number, allowSeekAhead: boolean): void; destroy(): void };
type YoutubeEvent = { data: number; target: YoutubePlayer };
type YoutubeWindow = Window & { YT?: { Player: new (element: HTMLIFrameElement, options: { events: { onReady: (event: YoutubeEvent) => void; onStateChange: (event: YoutubeEvent) => void; onPlaybackRateChange: (event: YoutubeEvent) => void; onError: () => void } }) => YoutubePlayer }; onYouTubeIframeAPIReady?: () => void };
let youtubeLoading: Promise<void> | undefined;
function loadYoutube() {
  const win = window as YoutubeWindow;
  if (win.YT?.Player) return Promise.resolve();
  if (!youtubeLoading) youtubeLoading = new Promise<void>((resolve, reject) => {
    const prior = win.onYouTubeIframeAPIReady;
    const timer = window.setTimeout(() => reject(new Error("No se pudo cargar YouTube.")), 15000);
    win.onYouTubeIframeAPIReady = () => { window.clearTimeout(timer); prior?.(); resolve(); };
    const script = document.createElement("script"); script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => { window.clearTimeout(timer); reject(new Error("No se pudo cargar YouTube.")); };
    document.head.appendChild(script);
  }).catch(error => { youtubeLoading = undefined; throw error; });
  return youtubeLoading;
}

export function ExternalVideo({ item, onPlayback, initialPosition = 0 }: { item: MediaItem; onPlayback?: (event: PlaybackEvent) => void; initialPosition?: number }) {
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState(false);
  const iframe = useRef<HTMLIFrameElement>(null);
  const callback = useRef(onPlayback);
  const tracking = Boolean(onPlayback);
  useEffect(() => { callback.current = onPlayback; }, [onPlayback]);
  useEffect(() => {
    if (!loaded || !iframe.current || !tracking) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    const element = iframe.current;
    if (item.provider === "VIMEO") {
      void import("@vimeo/player").then(async ({ default: Player }) => {
        if (disposed) return;
        const player = new Player(element); cleanup = () => { void player.destroy(); };
        let lastSample = 0;
        const report = async (type: string, seconds: number, duration: number) => {
          try {
            const played = await player.getPlayed();
            const event = vimeoEvent(type, seconds, duration, played);
            if (!disposed && event) callback.current?.(event);
            else if (!disposed && duration > 0) setFailure(true);
          } catch { if (!disposed) setFailure(true); }
        };
        player.on("play", value => { void report("play", value.seconds, value.duration); });
        player.on("pause", value => { void report("pause", value.seconds, value.duration); });
        player.on("ended", value => { void report("ended", value.seconds, value.duration); });
        player.on("seeked", value => { void report("seeked", value.seconds, value.duration); });
        player.on("playbackratechange", () => { void Promise.all([player.getCurrentTime(), player.getDuration()]).then(([seconds, duration]) => report("playbackratechange", seconds, duration)).catch(() => { if (!disposed) setFailure(true); }); });
        player.on("timeupdate", value => { if (performance.now() - lastSample >= 4000) { lastSample = performance.now(); void report("timeupdate", value.seconds, value.duration); } });
        player.on("error", () => setFailure(true));
        await player.ready();
        if (!disposed && initialPosition > 0 && initialPosition < await player.getDuration()) await player.setCurrentTime(initialPosition);
      }).catch(() => { if (!disposed) setFailure(true); });
    } else if (item.provider === "YOUTUBE") {
      void loadYoutube().then(() => {
        if (disposed || !(window as YoutubeWindow).YT) return;
        let restored = initialPosition <= 0;
        let playing = false;
        const player = new (window as YoutubeWindow).YT!.Player(element, { events: {
          onReady: event => { const duration = event.target.getDuration(); if (!restored && duration > 0) { if (initialPosition < duration) event.target.seekTo(initialPosition, true); restored = true; } },
          onStateChange: event => {
            playing = event.data === 1;
            const duration = event.target.getDuration();
            if (!restored && duration > 0) { if (initialPosition < duration) event.target.seekTo(initialPosition, true); restored = true; return; }
            const result = youtubeEvent(event.data, event.target.getCurrentTime(), duration);
            if (result) callback.current?.(result);
          }, onPlaybackRateChange: event => { const result = youtubeEvent(-2, event.target.getCurrentTime(), event.target.getDuration()); if (result) callback.current?.(result); }, onError: () => setFailure(true),
        } });
        // Poll only for resume position while the SDK reports PLAYING; no interval is inferred.
        const poll = window.setInterval(() => { if (playing) { const result = youtubeEvent(-2, player.getCurrentTime(), player.getDuration()); if (result) callback.current?.(result); } }, 5000);
        cleanup = () => { window.clearInterval(poll); player.destroy(); };
      }).catch(() => { if (!disposed) setFailure(true); });
    }
    return () => { disposed = true; cleanup?.(); };
  }, [loaded, item.provider, initialPosition, tracking]);
  const urls = item.provider && item.externalId ? providerUrls(item.provider, item.externalId) : null;
  if (!urls) return <p role="alert">El proveedor no está disponible para este vídeo.</p>;
  const name = item.provider === "YOUTUBE" ? "YouTube" : "Vimeo";
  return (
    <div className="media-player">
      {loaded ? (
        <iframe ref={iframe} className="media-embed" title={`${item.title} en ${name}`} src={item.provider === "YOUTUBE" && onPlayback ? `${urls.embed}?enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}` : urls.embed}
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
      {failure && <p role="alert">No se pueden obtener los eventos del proveedor. El cuestionario seguirá bloqueado.</p>}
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
