import { pingDatabase } from "@/lib/database";
import { isReady } from "@/modules/health/readiness";

export const dynamic = "force-dynamic";

export async function GET() {
  const ready = await isReady(pingDatabase);
  return Response.json(
    { status: ready ? "ready" : "unavailable" },
    { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
