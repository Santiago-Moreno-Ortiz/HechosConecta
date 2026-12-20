import { z } from "zod";

const shortText = (max: number) => z.string().trim().min(1).max(max);
const applicationUrl = z.string().trim().max(2048).refine(value => {
  if (!/^https:\/\//i.test(value) || /[\s\\<>\u0000-\u001f\u007f]/.test(value)) return false;
  const url = URL.parse(value);
  return Boolean(url?.hostname && !url.username && !url.password && url.protocol === "https:");
}, "Introduce una dirección HTTPS completa, sin credenciales ni HTML.");

export const employmentOfferInput = z.strictObject({
  title: shortText(160),
  organization: shortText(160),
  location: shortText(160),
  mode: z.enum(["ONSITE", "HYBRID", "REMOTE"]),
  schedule: z.enum(["FULL_TIME", "PART_TIME", "OTHER"]),
  contractType: z.string().trim().max(120).nullable(),
  description: shortText(12000),
  requirements: shortText(12000),
  benefits: z.string().trim().max(8000).nullable(),
  applicationUrl,
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const date = new Date(value + "T00:00:00.000Z");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Introduce una fecha válida.").nullable(),
});

export const employmentOfferFilters = z.strictObject({
  q: z.string().trim().max(120).default(""),
  status: z.enum(["", "DRAFT", "PUBLISHED", "ARCHIVED"]).default(""),
  mode: z.enum(["", "ONSITE", "HYBRID", "REMOTE"]).default(""),
  schedule: z.enum(["", "FULL_TIME", "PART_TIME", "OTHER"]).default(""),
  sort: z.enum(["updatedAt", "createdAt", "publishedAt", "title", "deadline"]).default("updatedAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  size: z.coerce.number().pipe(z.union([z.literal(20), z.literal(50), z.literal(100)])).default(20),
});

export const employmentOfferId = z.uuidv4();
export const employmentAction = z.enum(["publish", "withdraw", "archive"]);

export function dateValue(value: string | null): Date | null {
  return value ? new Date(value + "T00:00:00.000Z") : null;
}
