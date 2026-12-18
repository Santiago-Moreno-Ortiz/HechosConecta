import { z } from "zod";
import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { settings } from "@/modules/auth/config";
import { failure, json } from "@/modules/auth/http";
import { limit } from "@/modules/auth/limits";
import { AccessError } from "@/modules/auth/policy";
import { imageResponse, readImage, uploadInstitutionalAsset } from "@/modules/settings/assets";
import { assetField, assetId, restoreInput, settingsInput } from "@/modules/settings/institution";
import { editorState, institutionHistory, publishInstitution } from "@/modules/settings/manage";

type Context = RouteContext<"/api/admin/settings/[[...parts]]">;

async function inputOf(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    throw new AccessError(400, "Formato de solicitud inválido.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new AccessError(400, "Faltan los datos del formulario.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 64 * 1024) {
      await reader.cancel();
      throw new AccessError(413, "El formulario supera el tamaño permitido.");
    }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown; }
  catch { throw new AccessError(400, "Formato de solicitud inválido."); }
}

async function handle(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (((request.method !== "GET" || origin !== null) && origin !== settings().origin) ||
        request.headers.get("sec-fetch-site") === "cross-site") {
      return json({ error: "Origen no permitido." }, 403);
    }
    const db = database();
    const actor = await requireAdmin(request.headers, db);
    const parts = (await context.params).parts ?? [];
    const params = new URL(request.url).searchParams;

    if (request.method === "GET") {
      if (!parts.length) return json(await editorState());
      if (parts.join("/") === "history") {
        const before = z.coerce.number().int().positive().optional().parse(params.get("before") ?? undefined);
        return json(await institutionHistory(before));
      }
      if (parts.length === 2 && parts[0] === "assets") {
        const id = assetId.safeParse(parts[1]);
        if (!id.success) return json({ error: "Imagen no disponible." }, 404);
        const asset = await db.institutionalAsset.findUnique({ where: { id: id.data } });
        if (!asset || (!asset.publishedAt && actor.id !== asset.uploadedById)) {
          return json({ error: "Imagen no disponible." }, 404);
        }
        return await imageResponse(id.data, asset);
      }
    }

    if (request.method === "POST" && parts.join("/") === "assets") {
      await limit("institution.upload", actor.id, 12);
      const slot = assetField.parse(params.get("slot"));
      return json(await uploadInstitutionalAsset(request.headers, slot, await readImage(request, slot)), 201);
    }

    if ((request.method === "PATCH" && !parts.length) || (request.method === "POST" && parts.join("/") === "restore")) {
      await limit("institution.publish", actor.id, 15);
      const input = await inputOf(request);
      if (request.method === "PATCH") {
        const parsed = settingsInput.parse(input);
        return json(await publishInstitution(request.headers, { version: parsed.version, operation: "publish", data: parsed.settings }));
      }
      const { version, target } = restoreInput.parse(input);
      return json(await publishInstitution(request.headers, target === "defaults"
        ? { version, operation: "defaults" } : { version, operation: "restore", target }));
    }
    return json({ error: "Operación no disponible." }, 404);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return json({ error: issue?.code === "custom" ? issue.message : "Revisa los valores del formulario." }, 400);
    }
    return failure(error);
  }
}

export { handle as GET, handle as PATCH, handle as POST };
