import { adminReport } from "@/modules/reports/admin";
import { failure } from "@/modules/auth/http";
import { requireAdmin } from "@/modules/auth/access";
import { database } from "@/lib/database";
import { limit } from "@/modules/auth/limits";
import { AccessError } from "@/modules/auth/policy";

const filenames = { users: "informe-usuarios.csv", training: "informe-formacion.csv", media: "informe-multimedia.csv", employment: "informe-empleo.csv" } as const;

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    if (url.searchParams.get("format") !== "csv") throw new AccessError(400, "Selecciona un formato de exportación válido.");
    if (request.headers.get("sec-fetch-site") === "cross-site") throw new AccessError(403, "Origen no permitido.");
    const actor = await requireAdmin(request.headers, database());
    await limit("admin.reports.export", actor.id, 12, 60);
    const output = await adminReport(request.headers, url.searchParams, true);
    const report = url.searchParams.get("type") as keyof typeof filenames;
    if (!(report in filenames)) throw new AccessError(400, "Selecciona un informe válido.");
    return new Response(output, { headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filenames[report]}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-length": String(Buffer.byteLength(output, "utf8")),
    } });
  } catch (error) { return failure(error); }
}
