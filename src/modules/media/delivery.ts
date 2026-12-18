import type { Readable } from "node:stream";
import { database } from "../../lib/database";
import { requireAdmin } from "../auth/access";
import { AccessError } from "../auth/policy";
import { byteRange } from "./range";
import { mediaStorage } from "./storage";

export async function deliverMedia(headers: Headers, method: string, id: string, preview: boolean): Promise<{
  status: number; headers: Headers; stream?: Readable;
}> {
  const db = database();
  await requireAdmin(headers, db);
  const asset = await db.mediaResource.findFirst({
    where: { id, status: "READY", origin: "LOCAL" },
    select: { mime: true, bytes: true, kind: true, previewBytes: true },
  });
  const size = preview ? asset?.previewBytes : asset?.bytes;
  if (!size || !asset?.mime || preview && asset.kind !== "PDF") throw new AccessError(404, "Archivo no disponible.");

  const etag = `"${id}-${size}${preview ? "-preview" : ""}"`;
  const ifRange = headers.get("if-range");
  const range = method === "HEAD" || ifRange && ifRange !== etag ? null : byteRange(headers.get("range"), size);
  const responseHeaders = new Headers({
    "Accept-Ranges": "bytes", "Cache-Control": "private, no-store, no-transform", "Content-Type": preview ? "image/png" : asset.mime,
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin", "X-Content-Type-Options": "nosniff", "ETag": etag,
  });
  if (asset.kind === "PDF" && !preview) responseHeaders.set("Content-Disposition", 'attachment; filename="documento.pdf"');
  if (range === false) {
    responseHeaders.set("Content-Range", "bytes */" + size);
    return { headers: responseHeaders, status: 416 };
  }
  if (range) responseHeaders.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
  responseHeaders.set("Content-Length", String(range ? range.end - range.start + 1 : size));
  const stream = await (await mediaStorage()).open(id, preview, size, range ?? undefined);
  if (method === "HEAD") {
    stream.destroy();
    return { headers: responseHeaders, status: 200 };
  }
  return { stream, headers: responseHeaders, status: range ? 206 : 200 };
}
