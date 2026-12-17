import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionCookie } from "better-auth/cookies";
import { getCurrentUser } from "@/modules/auth/access";
import { canonicalLocalUrl, localNavigationHeader } from "@/modules/auth/config";
import { initialSettings } from "@/modules/settings/defaults";
import { brand } from "@/modules/settings/brand";
import { Appearance } from "@/components/theme/switcher";
import { appearanceCookie, themeValue } from "@/modules/settings/appearance";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await brand()).platformName };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const canonical = canonicalLocalUrl(requestHeaders.get("host"));
  const destination = URL.parse(requestHeaders.get(localNavigationHeader) ?? "");
  if (canonical && destination?.origin === canonical.origin) {
    canonical.pathname = destination.pathname;
    canonical.search = destination.search;
    redirect(canonical.href);
  }

  const user = getSessionCookie(requestHeaders)
    ? await getCurrentUser(requestHeaders).catch(() => null)
    : null;
  const account = user && !user.temporaryUntil && !user.banned ? user : null;
  const theme = themeValue(account ? account.theme : (await cookies()).get(appearanceCookie)?.value);
  return (
    <html lang={initialSettings.language} data-theme={theme}>
      <body>
        <Appearance initial={theme} account={Boolean(account)}>
          <a className="skip" href="#contenido">Saltar al contenido principal</a>
          {children}
        </Appearance>
      </body>
    </html>
  );
}
