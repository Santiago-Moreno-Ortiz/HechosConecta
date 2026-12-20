import { database } from "@/lib/database";
import { requirePasswordChanged } from "@/modules/auth/access";
import { settings } from "@/modules/auth/config";
import { failure, json } from "@/modules/auth/http";
import { limit } from "@/modules/auth/limits";
import { AccessError } from "@/modules/auth/policy";
import { uuid } from "@/modules/training/contracts";
import { confirmDocumentRead, getLessonEligibility, updateVideoProgress } from "@/modules/learning/eligibility";
import { z } from "zod";

const playbackInput = z.strictObject({ videoId: uuid, position: z.number().finite().nonnegative(), reportedDuration: z.number().finite().positive().max(28800).optional(), intervals: z.array(z.strictObject({ start: z.number().finite().nonnegative(), end: z.number().finite().nonnegative() })).max(128) });

type Context = RouteContext<"/api/formacion/[courseId]/[lessonId]/progreso">;
async function handle(request: Request, context: Context) {
  try {
    const origin = request.headers.get("origin");
    if (request.headers.get("sec-fetch-site") === "cross-site" || ((request.method !== "GET" || origin !== null) && origin !== settings().origin)) throw new AccessError(403, "Origen no permitido.");
    const { courseId, lessonId } = await context.params;
    const course = uuid.parse(courseId), lesson = uuid.parse(lessonId);
    if (request.method === "GET") return json(await getLessonEligibility(request.headers, course, lesson));
    const user = await requirePasswordChanged(request.headers, database());
    if (request.method === "PATCH") {
      await limit("learning.playback", user.id, 60);
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json" || !request.body) throw new AccessError(400, "Formato inválido.");
      const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let length = 0;
      while (true) { const { done, value } = await reader.read(); if (done) break; length += value.length; if (length > 32768) { await reader.cancel(); throw new AccessError(413, "Solicitud demasiado grande."); } chunks.push(value); }
      let input: unknown;
      try { input = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw new AccessError(400, "Formato inválido."); }
      return json(await updateVideoProgress(request.headers, course, lesson, playbackInput.parse(input)));
    }
    await limit("learning.confirm", user.id, 30);
    return json(await confirmDocumentRead(request.headers, course, lesson));
  } catch (error) { return failure(error); }
}
export { handle as GET, handle as POST, handle as PATCH };
