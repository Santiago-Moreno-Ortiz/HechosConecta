import { z } from "zod";
import { requireAdmin } from "@/modules/auth/access";
import { createMember, deactivate } from "@/modules/auth/accounts";
import { settings } from "@/modules/auth/config";
import { limit } from "@/modules/auth/limits";
import { json, failure } from "@/modules/auth/http";
import { AccessError } from "@/modules/auth/policy";
import { database } from "@/lib/database";
import { detail, directory, stats } from "@/modules/users/query";
import { modify, importFile } from "@/modules/users/manage";

type Context = RouteContext<"/api/admin/users/[[...parts]]">;
function download(text: string, name: string) {
  return new Response(text, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="' + name + '"',
      "cache-control": "private, no-store",
    },
  });
}
async function body(req: Request, max: number) {
  const reader = req.body?.getReader();
  if (!reader) throw new AccessError(400, "Falta el contenido.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new AccessError(400, "Archivo o formulario demasiado grande.");
    }
    chunks.push(value);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(
      Buffer.concat(chunks),
    );
  } catch {
    throw new AccessError(400, "Guarda el archivo en UTF-8.");
  }
}
async function handle(req: Request, ctx: Context) {
  try {
    const actor = await requireAdmin(req.headers, database());
    const parts = (await ctx.params).parts ?? [];
    const [id, action] = parts;
    const params = new URL(req.url).searchParams;
    if (req.method === "GET") {
      if (!id) return json(await directory(req.headers, params));
      if (parts.join("/") === "import/template")
        return download("\uFEFFnombre;email\r\n", "plantilla.csv");
      if (parts.length === 1) {
        if (id === "stats") return json(await stats(req.headers));
        if (
          id === "export" &&
          req.headers.get("sec-fetch-site") === "cross-site"
        )
          throw new AccessError(403, "Origen no permitido.");
        if (id === "export")
          return download(
            String(await directory(req.headers, params, true)),
            "participantes.csv",
          );
        return json(await detail(req.headers, id));
      }
    } else {
      if (req.headers.get("origin") !== settings().origin)
        throw new AccessError(403, "Origen no permitido.");
      if (
        id === "import" &&
        parts.length === 2 &&
        req.method === "POST" &&
        ["preview", "confirm"].includes(action)
      ) {
        if (req.headers.get("content-type") !== "text/csv")
          throw new AccessError(400, "Selecciona un archivo CSV.");
        await limit("users.import", actor.id, 90);
        const offset =
          action === "confirm"
            ? z
                .strictObject({
                  offset: z.coerce.number().int().min(0).max(499),
                })
                .parse(Object.fromEntries(params)).offset
            : undefined;
        return json(
          await importFile(req.headers, await body(req, 1048576), offset),
        );
      }
      if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
        throw new AccessError(400, "Formato inválido.");
      await limit("users.write", actor.id, 30);
      const text = await body(req, 4096);
      let input: unknown;
      try {
        input = JSON.parse(text);
      } catch {
        throw new AccessError(400, "Formulario inválido.");
      }
      if (req.method === "POST" && !id)
        return json(await createMember(req.headers, input), 201);
      if (
        req.method === "POST" &&
        parts.length === 2 &&
        action === "deactivate"
      ) {
        z.strictObject({}).parse(input);
        await deactivate(req.headers, { id });
        return json({ ok: true });
      }
      if (
        (req.method === "PATCH" && parts.length === 1) ||
        (req.method === "POST" &&
          parts.length === 2 &&
          ["reactivate", "reset-temporary-password"].includes(action))
      ) {
        await limit("users.credential", actor.id, 10);
        return json(await modify(req.headers, id, action ?? "edit", input));
      }
    }
    throw new AccessError(404, "Operación no disponible.");
  } catch (e) {
    return failure(e);
  }
}
export { handle as GET, handle as POST, handle as PATCH };
