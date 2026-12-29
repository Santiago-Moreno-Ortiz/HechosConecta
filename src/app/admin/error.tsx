"use client";

import { ErrorState } from "../../components/ui/elements";

export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState message="No se pudieron consultar los indicadores. Vuelve a intentarlo." retry={reset} />;
}
