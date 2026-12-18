import type { NextApiRequest, NextApiResponse } from "next";
import { pipeline } from "node:stream/promises";
import { failure, json } from "@/modules/auth/http";
import { mediaId } from "@/modules/media/contracts";
import { deliverMedia } from "@/modules/media/delivery";

export const config = { api: { bodyParser: false, responseLimit: false } };

async function respond(req: NextApiRequest) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    const response = json({ error: "Método no permitido." }, 405);
    response.headers.set("Allow", "GET, HEAD");
    return response;
  }
  if (req.headers["sec-fetch-site"] === "cross-site") return json({ error: "Origen no permitido." }, 403);
  const id = mediaId.safeParse(req.query.id);
  if (!id.success) return json({ error: "Archivo no disponible." }, 404);
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(name, value);
  }
  try { return await deliverMedia(headers, req.method, id.data, req.query.preview === "1"); }
  catch (problem) { return failure(problem); }
}

export default async function mediaRoute(req: NextApiRequest, res: NextApiResponse) {
  const controller = new AbortController();
  function disconnect() {
    if (!res.writableFinished) controller.abort();
  }
  res.once("close", disconnect);
  try {
    const response = await respond(req);
    if (res.destroyed) {
      if (!(response instanceof Response)) response.stream?.destroy();
      return;
    }
    res.statusCode = response.status;
    for (const [name, value] of response.headers) res.setHeader(name, value);
    // Node envía el tamaño validado del archivo o rango, sin reenmarcar el cuerpo con App Router.
    if (req.method === "HEAD") res.end();
    else if (response instanceof Response) res.end(await response.text());
    else if (response.stream) await pipeline(response.stream, res, { signal: controller.signal });
    else res.end();
  } catch {
    if (!res.destroyed) res.destroy();
  } finally {
    res.removeListener("close", disconnect);
  }
}
