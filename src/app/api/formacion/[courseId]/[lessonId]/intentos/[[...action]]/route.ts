import { z } from "zod";
import { database } from "@/lib/database";
import { requirePasswordChanged } from "@/modules/auth/access";
import { settings } from "@/modules/auth/config";
import { failure, json } from "@/modules/auth/http";
import { limit } from "@/modules/auth/limits";
import { AccessError } from "@/modules/auth/policy";
import { attemptOperation, listAttempts, startAttempt } from "@/modules/assessments/attempts";

type Context = RouteContext<"/api/formacion/[courseId]/[lessonId]/intentos/[[...action]]">;
async function body(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" || !request.body) throw new AccessError(400, "Formato inválido.");
  const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let length = 0;
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    length += value.length;
    if (length > 1048576) { await reader.cancel(); throw new AccessError(413, "Solicitud demasiado grande."); }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown; }
  catch { throw new AccessError(400, "Formato inválido."); }
}
async function handle(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (request.headers.get("sec-fetch-site") === "cross-site" || ((request.method !== "GET" || origin !== null) && origin !== settings().origin)) throw new AccessError(403, "Origen no permitido.");
    const params = await context.params;
    const courseId = z.uuid().parse(params.courseId), lessonId = z.uuid().parse(params.lessonId);
    const action = params.action ?? [];
    const user = await requirePasswordChanged(request.headers, database());
    if (request.method !== "GET") await limit("assessment.participant", user.id, 60);
    if (!action.length) {
      if (request.method === "GET") return json(await listAttempts(request.headers, courseId, lessonId, z.coerce.number().int().min(1).max(10000).parse(new URL(request.url).searchParams.get("page") ?? 1)));
      if (request.method === "POST") return json(await startAttempt(request.headers, courseId, lessonId, await body(request)));
    } else if (action.length <= 2) {
      const id = z.uuid().parse(action[0]);
      if (action.length === 1 && request.method === "GET") return json(await attemptOperation(request.headers, courseId, lessonId, id, "read"));
      if (action.length === 1 && request.method === "PATCH") return json(await attemptOperation(request.headers, courseId, lessonId, id, "save", await body(request)));
      if (action.length === 2 && action[1] === "entregar" && request.method === "POST") {
        z.strictObject({}).parse(await body(request));
        return json(await attemptOperation(request.headers, courseId, lessonId, id, "submit"));
      }
    }
    throw new AccessError(405, "Operación no disponible.");
  } catch (error) { return failure(error); }
}
export { handle as GET, handle as POST, handle as PATCH };
