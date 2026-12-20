import { z } from "zod";
import { initialSettings } from "./defaults";

export const assetFields = ["logoId", "faviconId", "loginBackgroundId", "welcomeImageId"] as const;
export const assetField = z.enum(assetFields);
export type AssetField = z.infer<typeof assetField>;
export const assetId = z.uuidv4();

export const defaultInstitution = {
  platformName: initialSettings.platformName,
  slogan: null,
  welcomeTitle: "Formación y empleo",
  welcomeText: null,
  trainingTitle: "Formación",
  trainingText: null,
  employmentTitle: "Empleo",
  employmentText: null,
  footerText: null,
  primaryColor: "#69b2e6",
  secondaryColor: "#17628f",
  accentColor: "#eaf5fc",
  contactEmail: null,
  contactPhone: null,
  contactAddress: null,
  officialUrl: null,
  socialLinks: [],
  legalLinks: [],
  logoId: null,
  faviconId: null,
  loginBackgroundId: null,
  welcomeImageId: null,
} satisfies Institution;

const title = z.string().trim().min(1).max(100);
const optionalText = (max: number) => z.string().trim().min(1).max(max).nullable();
const hex = z.string().trim().regex(/^#[0-9a-f]{6}$/i).transform(value => value.toLowerCase());
const webUrl = z.string().trim().max(500).refine(value => {
  if (!/^https?:\/\//i.test(value) || /[\s\\]/.test(value)) return false;
  const url = URL.parse(value);
  return Boolean(url?.hostname && !url.username && !url.password);
}, "Usa un enlace web completo, con http:// o https:// y sin credenciales.");
const links = z.array(z.strictObject({ label: z.string().trim().min(1).max(55), url: webUrl })).max(6);
const colorKeys = ["primaryColor", "secondaryColor", "accentColor"] as const;

const institutionShape = z.strictObject({
  platformName: title,
  slogan: optionalText(140),
  welcomeTitle: title,
  welcomeText: optionalText(450),
  trainingTitle: title,
  trainingText: optionalText(450),
  employmentTitle: title,
  employmentText: optionalText(450),
  footerText: optionalText(450),
  primaryColor: hex,
  secondaryColor: hex,
  accentColor: hex,
  contactEmail: z.email().trim().max(254).nullable(),
  contactPhone: z.string().trim().regex(/^\+?[\d() .-]{3,35}$/).refine(value => /\d/.test(value)).nullable(),
  contactAddress: optionalText(200),
  officialUrl: webUrl.nullable(),
  socialLinks: links,
  legalLinks: links,
  logoId: assetId.nullable(),
  faviconId: assetId.nullable(),
  loginBackgroundId: assetId.nullable(),
  welcomeImageId: assetId.nullable(),
});

export type Institution = z.infer<typeof institutionShape>;
type Colors = Pick<Institution, (typeof colorKeys)[number]>;

function channels(hex: string) {
  return [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const light = luminance(a);
  const dark = luminance(b);
  return (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05);
}

function mix(a: string, b: string, fraction: number) {
  const destination = channels(b);
  return "#" + channels(a).map((channel, i) =>
    Math.round(channel + (destination[i] - channel) * fraction).toString(16).padStart(2, "0"),
  ).join("");
}

function textOn(color: string) {
  return contrast(color, "#ffffff") >= 4.5 ? "#ffffff" : "#000000";
}

export function palette(colors: Colors) {
  const { primaryColor, secondaryColor, accentColor } = colors;
  // Las superficies actuales son el contrato compartido con tokens.css y la vista previa.
  // La marca publicada permanece intacta; solo se adaptan los colores funcionales derivados.
  let darkAction = mix(secondaryColor, "#eaf5fc", 0.65);
  let lightAction = secondaryColor;
  for (let step = 1; (contrast(lightAction, "#dceaf1") < 4.5 || contrast(lightAction, "#ffffff") < 4.5) && step <= 100; step++) {
    lightAction = mix(secondaryColor, "#000000", step / 100);
  }
  for (let step = 1; contrast(darkAction, "#324c60") < 4.5 && step <= 100; step++) {
    darkAction = mix(mix(secondaryColor, "#eaf5fc", 0.65), "#ffffff", step / 100);
  }
  const darkText = textOn(darkAction);
  const selectionTarget = contrast(primaryColor, "#000000") >= contrast(primaryColor, "#ffffff") ? "#000000" : "#ffffff";
  let selection = secondaryColor;
  for (let step = 1; contrast(selection, primaryColor) < 3 && step <= 100; step++) {
    selection = mix(secondaryColor, selectionTarget, step / 100);
  }
  return {
    "--brand-primary": primaryColor,
    "--brand-secondary": secondaryColor,
    "--brand-accent": accentColor,
    "--hero": primaryColor,
    "--on-hero": contrast(primaryColor, "#142b40") >= 4.5 ? "#142b40" : textOn(primaryColor),
    "--hero-line": secondaryColor,
    "--hero-selected": selection,
    "--on-hero-selected": textOn(selection),
    "--action-light": lightAction,
    "--action-dark": darkAction,
    "--on-action-light": "#ffffff",
    "--on-action-dark": darkText,
    "--action-hover-light": mix(lightAction, "#000000", 0.18),
    "--action-hover-dark": mix(darkAction, "#ffffff", 0.18),
  };
}

export function colorIssues(colors: Colors) {
  if (colorKeys.some(key => !/^#[0-9a-f]{6}$/i.test(colors[key]))) return [];
  const result: { field: keyof Colors; message: string }[] = [];
  // Accent is decorative, never text or a sole status indicator on the primary color.
  const dark = palette(colors)["--action-dark"];
  if (contrast(colors.secondaryColor, "#dceaf1") < 3 || contrast(dark, "#324c60") < 4.5) {
    result.push({ field: "secondaryColor", message: "Elige un color secundario distinguible en claro y oscuro. Los tonos de enlaces y botones se ajustan para mantener 4,5:1." });
  }
  return result;
}

export const institutionSchema = institutionShape.superRefine((data, ctx) => {
  for (const issue of colorIssues(data)) ctx.addIssue({ code: "custom", path: [issue.field], message: issue.message });
});

export const settingsInput = z.strictObject({ version: z.int().positive(), settings: institutionSchema });
export const restoreInput = z.strictObject({ version: z.int().positive(), target: z.union([z.literal("defaults"), z.int().positive()]) });
export const institutionFields = Object.keys(institutionShape.shape) as (keyof Institution)[];

export const assetLabels: Record<AssetField, string> = {
  logoId: "Logotipo", faviconId: "Favicon", loginBackgroundId: "Fondo del login", welcomeImageId: "Imagen de bienvenida",
};

export function publicAsset(id: string | null) {
  return id ? "/api/institution/assets/" + id : undefined;
}
