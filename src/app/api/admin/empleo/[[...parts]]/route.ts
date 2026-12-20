import { z } from "zod";
import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { settings } from "@/modules/auth/config";
import { failure, json } from "@/modules/auth/http";
import { limit } from "@/modules/auth/limits";
import { AccessError } from "@/modules/auth/policy";
import { employmentAction, employmentOfferId, employmentOfferInput } from "@/modules/employment/contracts";
import { changeOfferStatus, listOffers, offerDetail, saveOffer } from "@/modules/employment/manage";

type Context = RouteContext<"/api/admin/empleo/[[...parts]]">;

async function requestBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new AccessError(400, "Falta el contenido del formulario.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 65536) {
      await reader.cancel();
      throw new AccessError(413, "El formulario es demasiado grande.");
    }
    chunks.push(value);
  }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))) as unknown; }
  catch { throw new AccessError(400, "El formulario no tiene un formato válido."); }
}

async function handle(request: Request, context: Context) {
  try {
    const parts = (await context.params).parts ?? [];
    const url = new URL(request.url);
    if (request.headers.get("sec-fetch-site") === "cross-site") throw new AccessError(403, "Origen no permitido.");
    if (request.method === "GET") {
      await requireAdmin(request.headers, database());
      if (!parts.length) return json(await listOffers(request.headers, url.searchParams));
      if (parts.length === 1) return json(await offerDetail(request.headers, employmentOfferId.parse(parts[0])));
      throw new AccessError(404, "Operación no disponible.");
    }

    if (request.headers.get("origin") !== settings().origin) throw new AccessError(403, "Origen no permitido.");
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") throw new AccessError(400, "Formato de solicitud inválido.");
    const actor = await requireAdmin(request.headers, database());
    await limit("employment.write", actor.id, 60);
    const input = await requestBody(request);
    if (!parts.length) return json(await saveOffer(request.headers, employmentOfferInput.parse(input)), 201);
    const id = employmentOfferId.parse(parts[0]);
    if (parts.length === 1) return json(await saveOffer(request.headers, employmentOfferInput.parse(input), id));
    if (parts.length === 2) {
      z.strictObject({}).parse(input);
      return json(await changeOfferStatus(request.headers, id, employmentAction.parse(parts[1])));
    }
    throw new AccessError(404, "Operación no disponible.");
  } catch (error) {
    return failure(error);
  }
}

export { handle as GET, handle as POST };
