import { protectedView } from "@/modules/auth/http";

export function GET(req: Request) { return protectedView(req, false); }
