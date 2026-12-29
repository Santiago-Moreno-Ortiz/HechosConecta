import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { settings } from "@/modules/auth/config";
import { failure, json } from "@/modules/auth/http";
import { limit } from "@/modules/auth/limits";
import { AccessError } from "@/modules/auth/policy";
import { legalCreate, legalEdit, legalId, legalTransition } from "@/modules/legal/contracts";
import { createDocument, editDocument, overview, transition } from "@/modules/legal/manage";
import { createMandate, mandateInput, revokeMandate } from "@/modules/legal/authority";

type Context = RouteContext<"/api/admin/cumplimiento-legal/[[...parts]]">;
async function body(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new AccessError(400, "Falta el contenido.");
  const chunks: Uint8Array[] = []; let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > 200000) { await reader.cancel(); throw new AccessError(413, "Contenido demasiado grande."); }
    chunks.push(value);
  }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))) as unknown; }
  catch { throw new AccessError(400, "Formato inválido."); }
}
async function handle(request: Request, context: Context) {
  try {
    const parts = (await context.params).parts ?? [];
    if (request.headers.get("sec-fetch-site") === "cross-site") throw new AccessError(403, "Origen no permitido.");
    if (request.method === "GET") {
      if (parts.length) throw new AccessError(404, "Operación no disponible.");
      return json(await overview(request.headers));
    }
    if (request.headers.get("origin") !== settings().origin) throw new AccessError(403, "Origen no permitido.");
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") throw new AccessError(400, "Formato inválido.");
    const actor = await requireAdmin(request.headers, database());
    await limit("legal.write", actor.id, 60);
    const input = await body(request);
    if (parts[0] === "designaciones" && parts.length === 1) return json(await createMandate(request.headers, mandateInput.parse(input)), 201);
    if (parts[0] === "designaciones" && parts.length === 3 && parts[2] === "revocar") {
      if (Object.keys(input as object).length !== 0) throw new AccessError(400, "Formato inválido.");
      return json(await revokeMandate(request.headers, legalId.parse(parts[1])));
    }
    if (parts.length === 0) return json(await createDocument(request.headers, legalCreate.parse(input)), 201);
    const id = legalId.parse(parts[0]);
    if (parts.length === 1) return json(await editDocument(request.headers, id, legalEdit.parse(input)));
    if (parts.length === 2 && parts[1] === "transition") return json(await transition(request.headers, id, legalTransition.parse(input)));
    throw new AccessError(404, "Operación no disponible.");
  } catch (error) { return failure(error); }
}
export { handle as GET, handle as POST };
