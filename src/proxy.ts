import { NextResponse, type NextRequest } from "next/server";
import { canonicalLocalUrl, localNavigationHeader } from "./modules/auth/config";

export function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();
  const target = canonicalLocalUrl(request.headers.get("host"));
  if (!target) return NextResponse.next();

  target.pathname = request.nextUrl.pathname;
  target.search = request.nextUrl.search;
  // El adaptador de Proxy puede convertir un Location al host de escucha en una ruta relativa.
  // App Router emite la redirección desde el layout para conservar el cambio de host.
  const headers = new Headers(request.headers);
  headers.set(localNavigationHeader, target.href);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    "/", "/login", "/cambiar-contrasena", "/recuperar-contrasena", "/restablecer-contrasena",
    "/inicio", "/cuenta/:path*", "/admin/:path*",
  ],
};
