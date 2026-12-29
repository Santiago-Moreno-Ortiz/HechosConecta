"use client";
import { useCallback, useEffect, useState } from "react";
import { ThemePreference } from "@/components/theme/switcher";
import { Button } from "@/components/ui/elements";

type Purpose = { id: string; title: string; description: string; consequences: string; enabled: boolean; noticeVersion: number; revision: number; granted: boolean; withdrawable: boolean; history: { id: string; action: "GRANT" | "WITHDRAW"; revision: number; date: string; noticeVersion: number | null }[] };
export function PreferencesSection() {
  const [purposes, setPurposes] = useState<Purpose[] | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch("/api/cuenta/consentimientos", { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudieron cargar tus consentimientos.");
    const data = await response.json() as { purposes: Purpose[] };
    setPurposes(data.purposes);
  }, []);
  useEffect(() => {
    let active = true;
    fetch("/api/cuenta/consentimientos", { cache: "no-store" })
      .then(response => { if (!response.ok) throw new Error(); return response.json() as Promise<{ purposes: Purpose[] }>; })
      .then(data => { if (active) setPurposes(data.purposes); })
      .catch(() => { if (active) setError("No se pudieron cargar tus consentimientos."); });
    return () => { active = false; };
  }, []);
  async function choose(purpose: Purpose, action: "GRANT" | "WITHDRAW") {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/cuenta/consentimientos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ purposeId: purpose.id, action, expectedRevision: purpose.revision, noticeVersion: purpose.noticeVersion }) });
      if (response.status === 409) { await load(); throw new Error("La información o tu elección han cambiado. Revísalas y vuelve a intentarlo."); }
      if (!response.ok) throw new Error("No se pudo guardar tu elección.");
      await load(); setMessage(action === "GRANT" ? "Tu elección se ha guardado." : "Has retirado tu consentimiento.");
    } catch (problem) { setError(problem instanceof Error ? problem.message : "No se pudo guardar tu elección."); }
    finally { setBusy(false); }
  }
  return <section className="privacy-card" aria-labelledby="privacy-preferences"><h2 id="privacy-preferences">Mis preferencias y consentimientos</h2>
    <ThemePreference />
    <h3>Consentimientos opcionales</h3>
    <p>Puedes retirar cualquier consentimiento opcional sin perder el acceso a la formación.</p>
    {error && <p role="alert">{error} <Button type="button" onClick={() => { setError(""); void load().catch(() => setError("No se pudieron cargar tus consentimientos.")); }}>Reintentar</Button></p>}
    {message && <p role="status">{message}</p>}
    {!purposes && !error && <p role="status">Cargando opciones…</p>}
    {purposes && purposes.length === 0 && <p>Actualmente no hay consentimientos opcionales disponibles.</p>}
    {purposes?.map(purpose => <article key={purpose.id} className="privacy-consent"><h4>{purpose.title}</h4><p>{purpose.description}</p><p>{purpose.consequences}</p>
      <p>Información versión {purpose.noticeVersion}. Estado: {purpose.granted ? "Consentimiento otorgado" : purpose.withdrawable ? "La información cambió o la finalidad está deshabilitada" : "No otorgado"}.</p>
      {purpose.enabled && !purpose.granted && <Button type="button" disabled={busy} onClick={() => void choose(purpose, "GRANT")}>Otorgar consentimiento para {purpose.title}</Button>}
      {purpose.withdrawable && <Button type="button" disabled={busy} onClick={() => void choose(purpose, "WITHDRAW")}>Retirar consentimiento para {purpose.title}</Button>}
      {purpose.history.length > 0 && <details><summary>Historial de elecciones</summary><ol>{purpose.history.map(item => <li key={item.id}>{item.action === "GRANT" ? "Otorgado" : "Retirado"} · versión {item.noticeVersion} · {new Date(item.date).toLocaleString("es-ES")}</li>)}</ol></details>}
    </article>)}
  </section>;
}
