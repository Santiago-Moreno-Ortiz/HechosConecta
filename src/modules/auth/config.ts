import { z } from "zod";

export const localNavigationHeader = "x-hechos-local-navigation";

const loopbackHosts = ["127.0.0.1", "localhost", "[::1]"];

export function canonicalLocalUrl(host: string | null) {
  const target = URL.parse(process.env.BETTER_AUTH_URL ?? "");
  if (!target || target.protocol !== "http:" || target.href !== target.origin + "/"
      || !loopbackHosts.includes(target.hostname) || host === target.host) return null;

  const port = target.port ? ":" + target.port : "";
  return loopbackHosts.some(alias => host === alias + port) ? target : null;
}

export function settings() {
  const origin = new URL(z.url().parse(process.env.BETTER_AUTH_URL));
  const local = loopbackHosts.includes(origin.hostname);
  if (origin.href !== origin.origin + "/" || !(origin.protocol === "https:" || (local && origin.protocol === "http:"))) {
    throw new Error("Origen de identidad inválido.");
  }
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32 || new Set(secret).size < 10) throw new Error("Secreto de identidad inválido.");
  return { origin: origin.origin, local, secret, temporaryHours: z.coerce.number().int().min(1).max(168).parse(process.env.TEMP_PASSWORD_HOURS) };
}
