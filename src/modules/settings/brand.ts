import { cache } from "react";
import { database } from "../../lib/database";
import { initialSettings } from "./defaults";
import { defaultInstitution, institutionFields, institutionSchema } from "./institution";

export function snapshotOf(row: object) {
  return institutionSchema.parse(Object.fromEntries(
    institutionFields.map(key => [key, Reflect.get(row, key)]),
  ));
}

export const brand = cache(async () => {
  try {
    const row = await database().siteSettings.findUnique({ where: { id: initialSettings.id } });
    return row ? snapshotOf(row) : defaultInstitution;
  } catch {
    return defaultInstitution;
  }
});
