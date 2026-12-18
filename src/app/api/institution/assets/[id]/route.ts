import { failure, json } from "@/modules/auth/http";
import { publishedImage } from "@/modules/settings/assets";
import { assetId } from "@/modules/settings/institution";

export async function GET(_request: Request, context: RouteContext<"/api/institution/assets/[id]">) {
  const id = assetId.safeParse((await context.params).id);
  if (!id.success) return json({ error: "Imagen no disponible." }, 404);
  try { return await publishedImage(id.data); }
  catch (error) { return failure(error); }
}
