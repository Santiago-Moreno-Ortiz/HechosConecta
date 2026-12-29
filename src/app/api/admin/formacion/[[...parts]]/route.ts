import { database } from "@/lib/database";
import { requireAdmin } from "@/modules/auth/access";
import { settings } from "@/modules/auth/config";
import { failure, json } from "@/modules/auth/http";
import { limit } from "@/modules/auth/limits";
import { AccessError } from "@/modules/auth/policy";
import { categoryInput, courseInput, lessonInput, uuid } from "@/modules/training/contracts";
import { changeCourse, continuityReport, directory, moveLesson, saveCategory, saveCourse, saveLesson } from "@/modules/training/manage";

type Context = RouteContext<"/api/admin/formacion/[[...parts]]">;
async function readJson(request: Request): Promise<unknown> {
  if (!request.body) throw new AccessError(400, "Formato de solicitud inválido.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 65536) { await reader.cancel(); throw new AccessError(413, "Formulario demasiado grande."); }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown; }
  catch { throw new AccessError(400, "Formato de solicitud inválido."); }
}
async function handle(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (request.headers.get("sec-fetch-site") === "cross-site" || ((request.method !== "GET" || origin !== null) && origin !== settings().origin)) throw new AccessError(403, "Origen no permitido.");
    const actor = await requireAdmin(request.headers, database());
    const parts = (await context.params).parts ?? [];
    if (request.method === "GET" && parts.length === 0) return json(await directory());
    if (request.method === "GET" && parts.length === 1 && parts[0] === "continuidad") return json({ lessons: await continuityReport() });
    if (request.method !== "POST") return json({ error: "Operación no disponible." }, 404);
    await limit("training.write", actor.id, 60);
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") throw new AccessError(400, "Formato de solicitud inválido.");
    const input = await readJson(request);
    if (parts[0] === "cursos" && parts[1] && parts[2] === "lecciones" && parts[3] && parts.length === 5 && ["up", "down"].includes(parts[4])) return json(await moveLesson(request.headers, uuid.parse(parts[1]), uuid.parse(parts[3]), parts[4] as "up" | "down"));
    if (parts[0] === "categorias" && parts.length <= 2) return json(await saveCategory(request.headers, categoryInput.parse(input), parts[1] && uuid.parse(parts[1])));
    if (parts[0] === "cursos" && parts.length <= 2) return json(await saveCourse(request.headers, courseInput.parse(input), parts[1] && uuid.parse(parts[1])));
    if (parts[0] === "cursos" && parts[1] && parts[2] === "lecciones" && parts.length <= 4) return json(await saveLesson(request.headers, uuid.parse(parts[1]), lessonInput.parse(input), parts[3] && uuid.parse(parts[3])));
    if (parts[0] === "cursos" && parts[1] && parts.length === 3 && ["publish", "draft", "archive"].includes(parts[2])) return json(await changeCourse(request.headers, uuid.parse(parts[1]), parts[2] as "publish" | "draft" | "archive"));
    return json({ error: "Operación no disponible." }, 404);
  } catch (error) { return failure(error); }
}
export { handle as GET, handle as POST };
