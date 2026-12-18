"use client";

import { ErrorState } from "@/components/ui/elements";

export default function RouteError({ reset }: { reset: () => void }) {
  return <main id="contenido" tabIndex={-1} className="canvas"><ErrorState message="No se pudo cargar esta página." retry={reset} /></main>;
}
