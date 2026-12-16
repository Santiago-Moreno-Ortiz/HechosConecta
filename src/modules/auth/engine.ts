import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import type { Prisma } from "../../generated/prisma/client";
import { settings } from "./config";


export type Store = Prisma.TransactionClient;

export function engine(db: Store, captureReset?: (to: string, token: string) => void) {
  const { origin, secret } = settings();
  return betterAuth({
    baseURL: origin, secret, trustedOrigins: [origin],
    database: prismaAdapter(db, { provider: "postgresql" }),
    logger: { disabled: true },
    plugins: [admin()],
    emailAndPassword: {
      enabled: true, disableSignUp: true, minPasswordLength: 12, maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 900, revokeSessionsOnPasswordReset: true,
      sendResetPassword: captureReset ? async ({ user, token }) => captureReset(user.email, token) : undefined,
    },
    verification: { storeIdentifier: "hashed" },
    session: { expiresIn: 8 * 3600, disableSessionRefresh: true, cookieCache: { enabled: false } },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production" || origin.startsWith("https:"),
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax", path: "/" },
      ipAddress: { ipAddressHeaders: [] },
    },
    rateLimit: { enabled: true, storage: "database", max: 200, window: 60,
      customRules: { "/sign-in/email": { window: 60, max: 120 }, "/request-password-reset": { window: 60, max: 60 } } },
  });
}
