import { createHmac } from "node:crypto";
import { database } from "../../lib/database";
import { settings } from "./config";
import { AccessError } from "./policy";

// Una fila por clave. La ventana comienza con la primera petición y no se prolonga al fallar.
export async function limit(action: string, principal: string, maximum: number, seconds = 60) {
  const key = createHmac("sha256", settings().secret).update(JSON.stringify([action, principal])).digest("hex");
  const now = BigInt(Date.now());
  const since = now - BigInt(seconds * 1000);
  const rows = await database().$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" (id, key, count, "lastRequest") VALUES (${key}, ${key}, 1, ${now})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN "RateLimit"."lastRequest" <= ${since} THEN 1 ELSE "RateLimit".count + 1 END,
      "lastRequest" = CASE WHEN "RateLimit"."lastRequest" <= ${since} THEN ${now} ELSE "RateLimit"."lastRequest" END
    WHERE "RateLimit".count < ${maximum} OR "RateLimit"."lastRequest" <= ${since}
    RETURNING count`;
  if (!rows.length) throw new AccessError(429, "Demasiados intentos. Espera un momento.");
}
