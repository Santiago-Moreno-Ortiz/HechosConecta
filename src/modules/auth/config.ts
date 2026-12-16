import { z } from "zod";

export function settings() {
  const origin = new URL(z.url().parse(process.env.BETTER_AUTH_URL));
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname);
  if (origin.href !== origin.origin + "/" || !(origin.protocol === "https:" || (local && origin.protocol === "http:"))) {
    throw new Error("Origen de identidad inválido.");
  }
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32 || new Set(secret).size < 10) throw new Error("Secreto de identidad inválido.");
  return { origin: origin.origin, local, secret, temporaryHours: z.coerce.number().int().min(1).max(168).parse(process.env.TEMP_PASSWORD_HOURS) };
}
