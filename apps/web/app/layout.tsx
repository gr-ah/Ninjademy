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

// Runs before paint: applies the saved/OS theme class so there is no flash.
const THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )theme=([^;]+)/);var t=m?m[1]:null;var d=document.documentElement;if(t==='light'||t==='dark'){d.classList.add(t);}else{d.classList.add(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}}catch(e){}})();`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [profile, cookieStore] = await Promise.all([getProfile(), cookies()]);
  const preference: ThemePreference =
    profile?.theme ?? (cookieStore.get("theme")?.value as ThemePreference) ?? "system";
  // Explicit light/dark can be set server-side (no flash). 'system' resolves client-side.
  const serverClass = preference === "light" || preference === "dark" ? preference : undefined;

  return (
    <html lang="en" className={serverClass} suppressHydrationWarning>
      <head>
        {!serverClass && (
          <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        )}
      </head>
      <body>
        <ThemeInit initialPreference={preference} />
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
