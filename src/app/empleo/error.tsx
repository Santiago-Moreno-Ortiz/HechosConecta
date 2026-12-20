"use client";

export default function EmploymentError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section role="alert" className="employment-error">
    <h1>No se pudieron cargar las ofertas</h1>
    <p>La información no está disponible en este momento. Vuelve a intentarlo.</p>
    <button className="button" type="button" onClick={reset}>Reintentar</button>
  </section>;
}
