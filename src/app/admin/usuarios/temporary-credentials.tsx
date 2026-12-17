"use client";

import { useState } from "react";
import { Button } from "@/components/ui/elements";

export function TemporaryCredentials({ email, password, expires }: {
  email: string;
  password: string;
  expires: string;
}) {
  const [copy, setCopy] = useState<"idle" | "pending" | "done" | "failed">("idle");

  async function copyPassword() {
    if (copy === "pending") return;
    setCopy("pending");
    try {
      await navigator.clipboard.writeText(password);
      setCopy("done");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <>
      <p>Comunica estas credenciales por un canal privado. Solo se muestran una vez.</p>
      <p>{email}<br /><code className="credential">{password}</code></p>
      <p>Caducan el {expires}</p>
      <Button type="button" onClick={copyPassword} aria-disabled={copy === "pending"}>
        {copy === "pending" ? "Copiando…" : "Copiar contraseña"}
      </Button>
      <p className="credential-feedback" role="status">{copy === "done" ? "Contraseña copiada" : ""}</p>
      <p className="credential-feedback field-error" role="alert">
        {copy === "failed" ? "No se pudo acceder al portapapeles. Selecciona y copia la contraseña manualmente." : ""}
      </p>
    </>
  );
}
