import { dispatch } from "@/modules/auth/http";

export async function POST(req: Request, ctx: RouteContext<"/api/auth/[...path]">) {
  return dispatch(req, (await ctx.params).path.join("/"));
}
