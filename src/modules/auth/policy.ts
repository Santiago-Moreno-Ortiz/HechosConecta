import { z } from "zod";

export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const name = z.string().trim().min(1).max(100);
const common = /^(?:password|contrase[nñ]a|qwerty|letmein|admin|welcome|123456|azerty)[\d!@#$._ -]*$/i;
export const password = z.string().min(12).max(128).refine(value => {
  const text = value.normalize("NFKC").trim();
  return text.length >= 12 && !common.test(text) && !/^(.+)\1+$/su.test(text)
    && !"01234567890123456789abcdefghijklmnopqrstuvwxyz".includes(text.toLowerCase());
});
export class AccessError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
