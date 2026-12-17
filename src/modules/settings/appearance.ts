export const themes = ["system", "light", "dark"] as const;
export type Theme = (typeof themes)[number];

export const appearanceCookie = "hc-appearance";

export function themeValue(value: unknown): Theme {
  return themes.find(theme => theme === value) ?? "system";
}
