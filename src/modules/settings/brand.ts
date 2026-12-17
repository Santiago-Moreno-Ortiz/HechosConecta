import { cache } from "react";
import { database } from "@/lib/database";
import { initialSettings } from "./defaults";

const institution = {
  platformName: initialSettings.platformName,
  slogan: null as string | null,
  organisation: "Asociación Hechos",
  location: "Burgos",
  welcome: "Formación y empleo",
};

export const brand = cache(async () => {
  const settings = await database().siteSettings.findUnique({
    where: { id: initialSettings.id },
    select: { platformName: true, slogan: true },
  }).catch(() => null);
  return { ...institution, ...settings };
});
