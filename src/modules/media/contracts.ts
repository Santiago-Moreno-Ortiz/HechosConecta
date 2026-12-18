import { z } from "zod";

export const kinds = ["VIDEO", "IMAGE", "PDF", "SUBTITLE"] as const;
export const statuses = ["UPLOADING", "PROCESSING", "READY", "FAILED", "ARCHIVED"] as const;
export const kindSchema = z.enum(kinds);
export const mediaId = z.uuidv4();
export type Kind = z.infer<typeof kindSchema>;
export type Status = (typeof statuses)[number];
export type Provider = "YOUTUBE" | "VIMEO";

const youtubeId = /^[\w-]{11}$/;
const vimeoId = /^[1-9]\d{0,11}$/;

export function externalVideo(value: string): { provider: Provider; externalId: string } | null {
  if (!/^https:\/\//i.test(value) || /[\s\\]/.test(value)) return null;
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const path = url.pathname.split("/").slice(1);
  if (path.at(-1) === "") path.pop();
  if (["www.youtube.com", "youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com"].includes(url.hostname)) {
    const short = url.hostname === "youtu.be" && path.length === 1;
    const watch = url.hostname !== "youtu.be" && path.length === 1 && path[0] === "watch";
    const embed = url.hostname !== "youtu.be" && path.length === 2 && ["embed", "shorts"].includes(path[0]);
    const id = short ? path[0] : watch ? url.searchParams.get("v") : embed ? path[1] : null;
    return id && youtubeId.test(id) ? { provider: "YOUTUBE", externalId: id } : null;
  }
  if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(url.hostname)) {
    const player = url.hostname === "player.vimeo.com";
    const id = player && path.length === 2 && path[0] === "video" ? path[1] : !player && path.length === 1 ? path[0] : "";
    return vimeoId.test(id) ? { provider: "VIMEO", externalId: id } : null;
  }
  return null;
}

export function providerUrls(provider: Provider, id: string) {
  if (provider === "YOUTUBE" && youtubeId.test(id)) {
    return { embed: "https://www.youtube-nocookie.com/embed/" + id, external: "https://www.youtube.com/watch?v=" + id };
  }
  if (provider === "VIMEO" && vimeoId.test(id)) {
    return { embed: "https://player.vimeo.com/video/" + id + "?dnt=1", external: "https://vimeo.com/" + id };
  }
  return null;
}

export const mediaTitle = z.string().trim().min(1).max(120).refine(value => !/[\r\n]/.test(value));
const description = z.string().trim().max(1600).nullable();
export const externalInput = z.strictObject({
  title: mediaTitle, description, url: z.string().trim().max(1000), coverId: mediaId.nullable().optional(),
});

const track = z.strictObject({
  resourceId: mediaId, label: z.string().trim().min(1).max(50),
  language: z.string().trim().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/i).transform(value => value.toLowerCase()),
  isDefault: z.boolean(),
});

export const editMedia = z.strictObject({
  title: mediaTitle, description, coverId: mediaId.nullable(), tracks: z.array(track).max(12),
}).refine(data => new Set(data.tracks.map(item => item.language)).size === data.tracks.length &&
  data.tracks.filter(item => item.isDefault).length <= 1,
{ message: "Utiliza un idioma distinto por pista y elige como máximo una pista predeterminada." });

export const mediaQuery = z.strictObject({
  q: z.string().trim().max(120).default(""),
  kind: z.union([kindSchema, z.literal("")]).default(""),
  origin: z.enum(["", "LOCAL", "EXTERNAL"]).default(""),
  status: z.enum(["", "active", ...statuses]).default("active"),
  sort: z.enum(["recent", "title", "size"]).default("recent"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  size: z.coerce.number().int().min(1).max(40).default(12),
});

export type Track = z.infer<typeof track>;
export type MediaItem = {
  id: string;
  title: string;
  description: string | null;
  kind: Kind;
  origin: "LOCAL" | "EXTERNAL";
  status: Status;
  provider: Provider | null;
  externalId: string | null;
  mime: string | null;
  bytes: number | null;
  previewBytes: number | null;
  durationMs: number | null;
  width: number | null;
  height: number | null;
  pages: number | null;
  coverId: string | null;
  failure: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  tracks: Track[];
};

export type MediaDirectory = {
  entries: MediaItem[]; page: number; size: number; total: number;
  summary: { localVideos: number; externalVideos: number; images: number; documents: number; storedBytes: number };
};

export const kindLabels: Record<Kind, string> = {
  VIDEO: "Vídeo", IMAGE: "Imagen", PDF: "Documento PDF", SUBTITLE: "Subtítulos",
};

export const statusLabels: Record<Status, string> = {
  UPLOADING: "Cargando", PROCESSING: "Validando", READY: "Disponible",
  FAILED: "Carga fallida", ARCHIVED: "Archivado",
};
