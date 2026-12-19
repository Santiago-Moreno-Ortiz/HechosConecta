import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
const id = z.uuidv4();
export const categoryInput = z.strictObject({ name: text(100), description: z.string().trim().max(1000).nullable(), active: z.boolean() });
export const courseInput = z.strictObject({ title: text(160), slug: text(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), summary: text(500), description: text(10000), objectives: z.array(text(500)).max(30), categoryId: id.nullable(), coverId: id.nullable() });
export const lessonInput = z.strictObject({ title: text(160), description: z.string().trim().max(5000).nullable(), videoId: id.nullable(), documentIds: z.array(id).max(30).refine(ids => new Set(ids).size === ids.length) });
export const uuid = id;
export function slugify(value: string) { return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
