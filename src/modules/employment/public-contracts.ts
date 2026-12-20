import { z } from "zod";

const modeSchema = z.enum(["ONSITE", "HYBRID", "REMOTE"]);
const scheduleSchema = z.enum(["FULL_TIME", "PART_TIME", "OTHER"]);

export type EmploymentCatalogParams = {
  q?: string | string[];
  modalidad?: string | string[];
  jornada?: string | string[];
  orden?: string | string[];
  pagina?: string | string[];
};

export function parseEmploymentCatalogParams(params: EmploymentCatalogParams) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const rawMode = typeof params.modalidad === "string" ? params.modalidad : "";
  const rawSchedule = typeof params.jornada === "string" ? params.jornada : "";
  const mode = modeSchema.safeParse(rawMode).success ? rawMode : "";
  const schedule = scheduleSchema.safeParse(rawSchedule).success ? rawSchedule : "";
  const sort = params.orden === "antiguas" ? "antiguas" : "recientes";
  const requested = typeof params.pagina === "string" && /^\d{1,5}$/.test(params.pagina) ? Math.max(1, Number(params.pagina)) : 1;
  return { q, mode, schedule, sort, requested } as const;
}

export function madridToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return new Date(`${values.year}-${values.month}-${values.day}T00:00:00.000Z`);
}
