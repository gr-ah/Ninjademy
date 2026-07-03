import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { cookies } from "next/headers";
import type { ThemePreference } from "@ninjademy/types";
import { getProfile } from "@/lib/auth";
import { ThemeInit } from "@/components/theme-init";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ninjademy",
  description: "Adaptive learning game for kids",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [profile, cookieStore] = await Promise.all([getProfile(), cookies()]);
  // Anything other than an explicit "light" (a stale "system" cookie from
  // before this option was removed, or no cookie at all) falls back to dark.
  const preference: ThemePreference =
    profile?.theme ?? (cookieStore.get("theme")?.value === "light" ? "light" : "dark");

  return (
    <html lang="en" className={preference} suppressHydrationWarning>
      <body>
        <ThemeInit initialPreference={preference} />
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
