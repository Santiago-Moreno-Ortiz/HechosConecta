import Link from "next/link";

export function DevelopmentNotice({ name }: { name: string }) {
  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col justify-center px-6 py-12">
      <p className="mb-5 text-sm font-medium text-stone-600">Asociación Hechos · Burgos</p>
      <h1 className="text-5xl font-semibold tracking-tight sm:text-7xl">{name}</h1>
      <p className="mt-6 max-w-lg text-lg leading-relaxed">
        La plataforma de formación y empleo está en desarrollo.
      </p>
      <Link className="mt-6 w-fit underline" href="/login">Iniciar sesión</Link>
    </main>
  );
}
