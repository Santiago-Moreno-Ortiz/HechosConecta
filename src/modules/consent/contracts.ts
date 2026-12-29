import { z } from "zod";
export const choiceInput = z.strictObject({ purposeId: z.string().min(1).max(80), action: z.enum(["GRANT", "WITHDRAW"]), expectedRevision: z.number().int().nonnegative(), noticeVersion: z.number().int().positive() });
