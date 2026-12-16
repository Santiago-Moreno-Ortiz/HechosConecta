"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";

const forms = {
  login: ["Iniciar sesión", "sign-in/email", "Entrar"],
  change: ["Cambiar contraseña", "change-password", "Guardar contraseña"],
  recover: ["Recuperar contraseña", "request-password-reset", "Enviar instrucciones"],
  reset: ["Restablecer contraseña", "reset-password", "Guardar contraseña"],
  logout: ["Cerrar sesión", "sign-out", "Cerrar sesión"],
} as const;

export function AuthForm({ mode }: { mode: keyof typeof forms }) {
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, notify] = useState("");
  const [title, action, submit] = forms[mode];
  const renewal = mode === "change" || mode === "reset";
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (mode === "reset") data.token = window.location.hash.slice(1);
    setBusy(true);
    notify("");
    try {
      const response = await fetch("/api/auth/" + action, { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (response.ok && ["/inicio", "/login", "/cambiar-contrasena"].includes(result.next)) window.location.replace(result.next);
      else notify(result.error ?? result.message ?? "No se pudo completar la operación.");
    } catch { notify("No se pudo conectar. Vuelve a intentarlo."); }
    finally { setBusy(false); }
  }
  function field(label: string, key: string, auto: string) {
    const mail = key === "email";
    return <label>{label}<input name={key} type={mail ? "email" : visible ? "text" : "password"}
      autoComplete={auto} required minLength={auto === "new-password" ? 12 : 1} maxLength={mail ? 254 : 128} /></label>;
  }
  return <form className="identity-form" onSubmit={send}>
    {mode !== "logout" && <h1>{title}</h1>}
    {(mode === "login" || mode === "recover") && field("Correo electrónico", "email", "username")}
    {mode === "login" && field("Contraseña", "password", "current-password")}
    {mode === "change" && field("Contraseña actual", "currentPassword", "current-password")}
    {renewal && <><p>Utiliza una frase de entre 12 y 128 caracteres, difícil de adivinar.</p>
      {field("Contraseña nueva", "newPassword", "new-password")}
      {field("Repite la contraseña nueva", "confirmation", "new-password")}</>}
    {(mode === "login" || renewal) && <label className="show-password"><input type="checkbox" checked={visible}
      onChange={event => show(event.target.checked)} /> Mostrar contraseña</label>}
    <button disabled={busy}>{busy ? "Procesando…" : submit}</button>
    <p role="status" aria-live="polite">{message}</p>
    {mode === "login" && <Link href="/recuperar-contrasena">He olvidado mi contraseña</Link>}
    {(mode === "recover" || mode === "reset") && <Link href="/login">Volver al inicio de sesión</Link>}
  </form>;
}
