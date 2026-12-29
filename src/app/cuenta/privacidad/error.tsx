"use client";
import { ErrorState } from "../../../components/ui/elements";
export default function PrivacyError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState message="No se pudo cargar la información de privacidad. Vuelve a intentarlo." retry={reset} />;
}
