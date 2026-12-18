import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { settings } from "@/modules/auth/config";
import { failure, json } from "@/modules/auth/http";
import { limit } from "@/modules/auth/limits";
import { AccessError } from "@/modules/auth/policy";
import { editMedia, externalInput, kindSchema, mediaId, mediaQuery, mediaTitle } from "@/modules/media/contracts";
import { addExternal, archiveMedia, mediaDirectory, updateMedia } from "@/modules/media/library";
import { mediaLimits } from "@/modules/media/storage";
import { reconcileUploads, uploadMedia } from "@/modules/media/upload";

type Context = RouteContext<"/api/admin/media/[[...parts]]">;

async function readJson(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" || !request.body) {
    throw new AccessError(400, "Formato de solicitud inválido.");
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 32 * 1024) {
      await reader.cancel();
      throw new AccessError(413, "El formulario supera el tamaño permitido.");
    }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown; }
  catch { throw new AccessError(400, "Formato de solicitud inválido."); }
}

function uploadTitle(value: string | null) {
  try { return mediaTitle.parse(decodeURIComponent(value ?? "")); }
  catch { throw new AccessError(400, "Introduce un título de entre 1 y 120 caracteres."); }
}

async function handle(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (request.headers.get("sec-fetch-site") === "cross-site" ||
        ((request.method !== "GET" || origin !== null) && origin !== settings().origin)) {
      throw new AccessError(403, "Origen no permitido.");
    }
    const actor = await requireAdmin(request.headers, database());
    const parts = (await context.params).parts ?? [];
    const params = new URL(request.url).searchParams;
    if (request.method === "GET" && !parts.length) {
      await reconcileUploads().catch(() => undefined);
      return json({ ...await mediaDirectory(mediaQuery.parse(Object.fromEntries(params))), limits: mediaLimits() });
    }

    if (request.method === "POST" && parts.join("/") === "upload") {
      await limit("media.upload", actor.id, 15);
      await reconcileUploads();
      const kind = kindSchema.parse(params.get("kind"));
      return json(await uploadMedia(request, kind, uploadTitle(request.headers.get("x-media-title"))), 201);
    }

    await limit("media.write", actor.id, 30);
    if (request.method === "POST" && !parts.length) {
      return json(await addExternal(request.headers, externalInput.parse(await readJson(request))), 201);
    }
    if (request.method === "PATCH" && parts.length === 1) {
      const data = editMedia.safeParse(await readJson(request));
      if (!data.success) {
        const issue = data.error.issues.find(item => item.code === "custom");
        throw new AccessError(400, issue?.message ?? "Revisa el título, la descripción y los subtítulos.");
      }
      return json(await updateMedia(request.headers, mediaId.parse(parts[0]), data.data));
    }
    if (request.method === "POST" && parts.length === 2 && parts[1] === "archive") {
      return json(await archiveMedia(request.headers, mediaId.parse(parts[0])));
    }
    return json({ error: "Operación no disponible." }, 404);
  } catch (problem) {
    return failure(problem);
  }
}

export { handle as GET, handle as POST, handle as PATCH };
