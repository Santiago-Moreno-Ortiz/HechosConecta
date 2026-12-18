import { z } from "zod";
import { settings } from "@/modules/auth/config";
import { json, failure } from "@/modules/auth/http";
import { themes } from "@/modules/settings/appearance";
import { saveAccountTheme } from "@/modules/settings/preferences";

const preference = z.strictObject({ theme: z.enum(themes) });

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== settings().origin) {
      return json({ error: "Origen no permitido." }, 403);
    }
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
      return json({ error: "Petición inválida." }, 400);
    }
    const input = preference.safeParse(await request.json().catch(() => null));
    if (!input.success) return json({ error: "Preferencia inválida." }, 400);
    await saveAccountTheme(request.headers, input.data.theme);
    return json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
