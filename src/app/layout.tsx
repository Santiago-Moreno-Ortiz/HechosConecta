import type { Metadata } from "next";
import type { ReactNode } from "react";
import { initialSettings } from "@/modules/settings/defaults";
import "./globals.css";

export const metadata: Metadata = { title: initialSettings.platformName };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang={initialSettings.language}><body>{children}</body></html>;
}
