import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { settings } from "@/modules/auth/config";
import { failure, json } from "@/modules/auth/http";
import { limit } from "@/modules/auth/limits";
import { AccessError } from "@/modules/auth/policy";
import { uuid } from "@/modules/training/contracts";
import { changeQuestionnaire, createQuestionnaire, readQuestionnaire } from "@/modules/assessments/manage";

type Context = RouteContext<"/api/admin/evaluaciones/[courseId]/[lessonId]/[[...action]]">;
async function body(request: Request): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" || !request.body) throw new AccessError(400, "Formato de solicitud inválido.");
  const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { value, done } = await reader.read(); if (done) break;
    size += value.length; if (size > 262144) { await reader.cancel(); throw new AccessError(413, "Formulario demasiado grande."); }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown; } catch { throw new AccessError(400, "Formato de solicitud inválido."); }
}
async function handle(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (request.headers.get("sec-fetch-site") === "cross-site" || ((request.method !== "GET" || origin !== null) && origin !== settings().origin)) throw new AccessError(403, "Origen no permitido.");
    const actor = await requireAdmin(request.headers, database());
    const params = await context.params; const courseId = uuid.parse(params.courseId), lessonId = uuid.parse(params.lessonId);
    const action = params.action ?? [];
    if (request.method === "GET" && action.length === 0) return json(await readQuestionnaire(request.headers, courseId, lessonId));
    if (request.method !== "POST" || action.length > 1) throw new AccessError(404, "Operación no disponible.");
    await limit("assessment.write", actor.id, 60);
    if (!action.length) return json(await createQuestionnaire(request.headers, courseId, lessonId, await body(request)));
    if (action[0] === "save") return json(await changeQuestionnaire(request.headers, courseId, lessonId, "save", await body(request)));
    if (action[0] === "publish" || action[0] === "new-version") return json(await changeQuestionnaire(request.headers, courseId, lessonId, action[0]));
    throw new AccessError(404, "Operación no disponible.");
  } catch (error) { return failure(error); }
}
export { handle as GET, handle as POST };
