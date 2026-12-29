import { providerUrls, type Provider } from "./contracts";

/** Solo estados implementados: no se concede autorización mediante un valor del cliente. */
export type ExternalMediaPrivacyState = "BLOQUEADO" | "INFORMACION_PENDIENTE";
export function externalMediaPrivacyState(provider: Provider | null, externalId: string | null): ExternalMediaPrivacyState {
  return provider && externalId && providerUrls(provider, externalId) ? "INFORMACION_PENDIENTE" : "BLOQUEADO";
}
