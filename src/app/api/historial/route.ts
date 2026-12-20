import { z } from "zod";
import { learningHistory } from "@/modules/learning/history";
import { failure, json } from "@/modules/auth/http";
export async function GET(request: Request) {
  try {
    const page = z.coerce.number().int().min(1).max(10000).parse(new URL(request.url).searchParams.get("pagina") ?? 1);
    return json(await learningHistory(request.headers, page));
  } catch (error) { return failure(error); }
}
