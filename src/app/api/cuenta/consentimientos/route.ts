import { listConsents, recordChoice } from "@/modules/consent/service";
import { choiceInput } from "@/modules/consent/contracts";
import { settings } from "@/modules/auth/config";
import { failure, json } from "@/modules/auth/http";
import { limit } from "@/modules/auth/limits";
import { requirePasswordChanged } from "@/modules/auth/access";
import { database } from "@/lib/database";
import { AccessError } from "@/modules/auth/policy";

async function readBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new AccessError(400, "Petición inválida.");
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 2048) { await reader.cancel(); throw new AccessError(413, "Petición demasiado grande."); }
    chunks.push(value);
  }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))) as unknown; }
  catch { throw new AccessError(400, "Petición inválida."); }
}

export async function GET(request: Request) {
  try { return json({ purposes: await listConsents(request.headers) }); }
  catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== settings().origin || request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "Origen no permitido." }, 403);
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return json({ error: "Petición inválida." }, 400);
    const actor = await requirePasswordChanged(request.headers, database());
    await limit("consent.write", actor.id, 60);
    const value = await readBody(request);
    return json(await recordChoice(request.headers, choiceInput.parse(value)));
  } catch (error) { return failure(error); }
}
