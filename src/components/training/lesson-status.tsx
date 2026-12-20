"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalVideo, LocalVideo, type PlaybackEvent } from "@/components/media/player";
import type { MediaItem } from "@/modules/media/contracts";
import { PendingIntervals } from "@/modules/learning/pending-intervals";

type State = { contentType: "LOCAL_VIDEO" | "EXTERNAL_VIDEO" | "DOCUMENT"; positionMs: number; durationMs: number | null; percent: number; completed: boolean; assessment: "NOT_CONFIGURED" | "AVAILABLE" | "LOCKED" };

export function LessonStatus({ courseId, lessonId, video }: { courseId: string; lessonId: string; video: MediaItem | null }) {
  const [state, setState] = useState<State | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const latest = useRef<PlaybackEvent | null>(null);
  const sending = useRef(false);
  const savePlayback = useRef<() => void>(() => {});
  const queue = useRef<PendingIntervals | null>(null);
  const savedPosition = useRef<number | null>(null);
  const trackedDuration = useRef<number | null>(null);
  const initializing = useRef(false);
  const durationConflict = useRef(false);
  const retryProvider = useRef<() => void>(() => {});
  const url = `/api/formacion/${courseId}/${lessonId}/progreso`;
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error();
      const value = await response.json() as State;
      if (value.contentType === "LOCAL_VIDEO" && video) {
        const start = await fetch(url, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ videoId: video.id, position: value.positionMs / 1000, intervals: [] }), signal: controller.signal });
        if (!start.ok) throw new Error();
        if (!video.durationMs) throw new Error();
        queue.current = new PendingIntervals(video.durationMs / 1000);
        trackedDuration.current = video.durationMs / 1000;
        savedPosition.current = value.positionMs / 1000;
      }
      setState(value); setReady(true);
    }).catch(() => { if (!controller.signal.aborted) setMessage("No se pudo consultar el estado de la lección."); });
    return () => controller.abort();
  }, [url, video]);
  useEffect(() => {
    if (!video) return;
    async function save() {
      const event = latest.current;
      if (!event || sending.current || !video || durationConflict.current) return;
      if (!queue.current) { if (video.origin === "EXTERNAL") retryProvider.current(); return; }
      sending.current = true;
      const duration = trackedDuration.current ?? 0;
      const batch = queue.current.batch();
      const position = Math.min(event.position, duration);
      if (!batch.length && savedPosition.current === position) { sending.current = false; return; }
      const payload = { videoId: video.id, position, intervals: batch, ...(video.origin === "EXTERNAL" && { reportedDuration: duration }) };
      try {
        const response = await fetch(url, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), keepalive: true });
        if (!response.ok) throw new Error();
        const result = await response.json() as Pick<State, "percent" | "completed" | "assessment">;
        queue.current?.acknowledge(batch);
        savedPosition.current = position;
        setState(previous => previous && { ...previous, ...result }); setMessage("");
      } catch { setMessage("No se ha podido guardar el progreso; se volverá a intentar."); }
      finally {
        sending.current = false;
        if (latest.current !== event && (latest.current?.type === "pause" || latest.current?.type === "ended")) void save();
      }
    }
    const interval = window.setInterval(() => { void save(); }, 5000);
    const leave = () => { void save(); };
    savePlayback.current = leave;
    window.addEventListener("pagehide", leave);
    return () => { window.clearInterval(interval); window.removeEventListener("pagehide", leave); savePlayback.current = () => {}; void save(); };
  }, [url, video]);
  async function confirm() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(url, { method: "POST" });
      if (!response.ok) throw new Error();
      const result = await response.json() as Pick<State, "completed" | "assessment">;
      setState(previous => previous && { ...previous, ...result });
      setMessage("Confirmación de lectura registrada.");
    } catch { setMessage("No se pudo guardar la confirmación. Inténtalo de nuevo."); }
    finally { setBusy(false); }
  }
  function onPlayback(event: PlaybackEvent) {
    latest.current = event;
    if (!video || !Number.isFinite(event.duration) || event.duration <= 0 || event.duration > 28800) { setMessage("El proveedor no ha facilitado una duración válida."); return; }
    if (video.origin === "EXTERNAL" && trackedDuration.current && Math.abs(event.duration - trackedDuration.current) > 1) {
      durationConflict.current = true; setMessage("La duración comunicada por el proveedor ha cambiado; no se guardará más progreso."); return;
    }
    const observe = () => {
      const duration = trackedDuration.current ?? event.duration;
      try { queue.current?.observe((latest.current?.played ?? []).map(part => ({ start: Math.min(part.start, duration), end: Math.min(part.end, duration) })).filter(part => part.end > part.start)); }
      catch { setMessage("Hay demasiados fragmentos pendientes. Pausa el vídeo y espera a que se guarden."); }
      if (latest.current?.type === "pause" || latest.current?.type === "ended") savePlayback.current();
    };
    if (video.origin === "EXTERNAL" && !queue.current) {
      if (initializing.current) return;
      initializing.current = true;
      const duration = state?.durationMs ? state.durationMs / 1000 : event.duration;
      void fetch(url, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ videoId: video.id, position: Math.min(event.position, duration), reportedDuration: event.duration, intervals: [] }) }).then(async response => {
        if (!response.ok) throw new Error();
        const result = await response.json() as Pick<State, "percent" | "completed" | "assessment">;
        trackedDuration.current = duration; queue.current = new PendingIntervals(duration); savedPosition.current = Math.min(event.position, duration);
        setState(previous => previous && { ...previous, ...result }); observe();
      }).catch(() => setMessage("No se ha podido iniciar el seguimiento; se intentará de nuevo con el siguiente evento."))
        .finally(() => { initializing.current = false; });
    } else observe();
  }
  useEffect(() => { retryProvider.current = () => { if (latest.current) onPlayback(latest.current); }; });
  return <section aria-label="Estado de la lección">
    {video && ready && state && (video.origin === "LOCAL" ? <LocalVideo {...video} initialPosition={state.positionMs / 1000} onPlayback={onPlayback} /> : <ExternalVideo item={video} initialPosition={state.positionMs / 1000} onPlayback={onPlayback} />)}
    <h3>Estado de la lección</h3>
    {!state && !message && <p role="status">Consultando estado…</p>}
    {state && <>
      <p>{state.completed ? "Contenido finalizado." : "Contenido pendiente."}</p>
      {state.contentType === "DOCUMENT" && !state.completed && <><p>Confirma que has revisado los documentos de la lección.</p><button type="button" disabled={busy} onClick={confirm}>Confirmar lectura</button></>}
      {state.contentType === "EXTERNAL_VIDEO" && <p>Progreso comunicado por el proveedor: {Math.floor(state.percent)} %. La duración no está verificada de forma independiente. Este dato no acredita que hayas completado el vídeo.</p>}
      {state.contentType === "LOCAL_VIDEO" && <p>Vídeo visualizado: {Math.floor(state.percent)} %.</p>}
    </>}
    {message && <p role="status">{message}</p>}
    {!state && message && <button type="button" onClick={() => window.location.reload()}>Volver a intentar</button>}
  </section>;
}
