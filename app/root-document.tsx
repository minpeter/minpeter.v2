import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { NextProvider } from "fumadocs-core/framework/next";
import { Geist, Geist_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next";
import type { ReactNode } from "react";
import { preload } from "react-dom";

import { AiReferralTracker } from "@/components/ai-referral-tracker";
import Footer from "@/components/footer";
import { ThemeFavicon } from "@/components/theme-favicon";
import { ThemeProvider } from "@/components/theme-provider";
import { env } from "@/shared/env";
import { THEME_BOOTSTRAP_SCRIPT } from "@/shared/theme-init";
import { cn } from "@/shared/utils/tailwind";

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  weight: ["400", "500", "600"],
});

interface RootDocumentProps {
  readonly children: ReactNode;
  readonly lang: string;
}

export function RootDocument({ children, lang }: RootDocumentProps) {
  const isProduction = env.NODE_ENV === "production";
  const isVercel = !!env.VERCEL_ENV;

  preload("/fonts/deferred-fonts.css", { as: "style" });

  return (
    <html data-scroll-behavior="smooth" lang={lang} suppressHydrationWarning>
      <head>
        {/* Native theme (class on <html>). Tell Dark Reader not to inject. */}
        <meta name="darkreader-lock" />
        {/* Parser-blocking on purpose: sets the theme class before first paint. */}
        <script>{THEME_BOOTSTRAP_SCRIPT}</script>
        <link
          href="/assets/favicon-light.svg"
          media="(prefers-color-scheme: light)"
          rel="icon"
          type="image/svg+xml"
        />
        <link
          href="/assets/favicon-dark.svg"
          media="(prefers-color-scheme: dark)"
          rel="icon"
          type="image/svg+xml"
        />
        <noscript>
          <link href="/fonts/deferred-fonts.css" rel="stylesheet" />
          {lang === "ko" ? (
            <link href="/fonts/pretendard.css" rel="stylesheet" />
          ) : null}
        </noscript>
      </head>
      <body
        className={cn(
          geistMono.variable,
          geist.variable,
          "flex min-h-screen flex-col antialiased"
        )}
        suppressHydrationWarning
      >
        <NextProvider>
          <ThemeProvider defaultTheme="light">
            <ThemeFavicon />
            <NuqsAdapter>
              <main className="relative mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 font-sans sm:px-8 lg:px-12">
                {children}
              </main>

              <Footer locale={lang} />
            </NuqsAdapter>
          </ThemeProvider>
        </NextProvider>
        {isProduction && isVercel ? (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        ) : null}
        <AiReferralTracker />
      </body>
      <GoogleAnalytics gaId="G-8L34G6HSJS" />
    </html>
  );
}
