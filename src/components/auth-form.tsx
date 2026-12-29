"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { Button } from "./ui/elements";

const forms = {
  login: ["Iniciar sesión", "sign-in/email", "Entrar"],
  change: ["Cambiar contraseña", "change-password", "Guardar contraseña"],
  recover: ["Recuperar contraseña", "request-password-reset", "Enviar instrucciones"],
  reset: ["Restablecer contraseña", "reset-password", "Guardar contraseña"],
  logout: ["Cerrar sesión", "sign-out", "Cerrar sesión"],
} as const;

type Feedback = { text: string; error: boolean; field?: string };

export function AuthForm({ mode }: { mode: keyof typeof forms }) {
  const statusId = useId();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const [title, action, submit] = forms[mode];
  const renewal = mode === "change" || mode === "reset";

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (renewal && data.newPassword !== data.confirmation) {
      setFeedback({ text: "Las contraseñas no coinciden.", error: true, field: "confirmation" });
      form.querySelector<HTMLInputElement>('[name="confirmation"]')?.focus();
      return;
    }
    if (mode === "reset") data.token = window.location.hash.slice(1);
    setBusy(true);
    setFeedback(undefined);
    try {
      const response = await fetch("/api/auth/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (response.ok && ["/inicio", "/admin", "/login", "/cambiar-contrasena"].includes(result.next)) {
        window.location.replace(result.next);
        return;
      }
      setFeedback({
        text: result.error ?? result.message ?? "No se pudo completar la operación.",
        error: !response.ok || !result.message,
      });
      if (response.ok) form.reset();
    } catch {
      setFeedback({ text: "No se pudo conectar. Vuelve a intentarlo.", error: true });
    } finally {
      setBusy(false);
    }
  }

  function field(label: string, name: string, autoComplete: string) {
    const email = name === "email";
    const invalid = feedback?.field === name;
    const describedBy = [
      invalid ? statusId : undefined,
      autoComplete === "new-password" ? statusId + "-hint" : undefined,
    ].filter(Boolean).join(" ");
    return (
      <label className="field">
        {label}
        <input
          name={name}
          type={email ? "email" : visible ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy || undefined}
          required
          minLength={autoComplete === "new-password" ? 12 : 1}
          maxLength={email ? 254 : 128}
          onChange={() => { if (invalid) setFeedback(undefined); }}
        />
      </label>
    );
  }

  return (
    <form className={mode === "logout" ? "logout-form" : "identity-form"} onSubmit={send}>
      {mode !== "logout" && <h1>{title}</h1>}
      {mode === "recover" && <p>Introduce el correo de tu cuenta para recibir las instrucciones.</p>}
      {(mode === "login" || mode === "recover") && field("Correo electrónico", "email", "username")}
      {mode === "login" && field("Contraseña", "password", "current-password")}
      {mode === "change" && field("Contraseña actual", "currentPassword", "current-password")}
      {renewal && (
        <>
          <p id={statusId + "-hint"}>Utiliza una frase de entre 12 y 128 caracteres, difícil de adivinar.</p>
          {field("Contraseña nueva", "newPassword", "new-password")}
          {field("Repite la contraseña nueva", "confirmation", "new-password")}
        </>
      )}
      {(mode === "login" || renewal) && (
        <label className="show-password">
          <input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} />
          Mostrar contraseña
        </label>
      )}
      <Button variant={mode === "logout" ? undefined : "primary"} aria-disabled={busy}>
        {busy ? "Procesando…" : submit}
      </Button>
      <div id={statusId} className="field-error" role="alert">{feedback?.error && feedback.text}</div>
      <div role="status">{busy ? "Procesando…" : !feedback?.error && feedback?.text}</div>
      {mode === "login" && <Link href="/recuperar-contrasena">He olvidado mi contraseña</Link>}
      {(mode === "recover" || mode === "reset") && <Link href="/login">Volver al inicio de sesión</Link>}
    </form>
  );
}
