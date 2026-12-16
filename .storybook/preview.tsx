import type { Preview } from "@storybook/nextjs-vite";
import { NextProvider } from "fumadocs-core/framework/next";
import { Geist, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ComponentProps, ReactNode } from "react";
import { useEffect } from "react";

import { ThemeProvider, useTheme } from "@/components/theme-provider";
import en from "@/shared/i18n/en.json";
import ja from "@/shared/i18n/ja.json";
import ko from "@/shared/i18n/ko.json";

import "../app/globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  weight: ["400", "500", "600"],
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

const BODY_FONT_CLASSES = [
  ...geist.variable.split(/\s+/u),
  ...geistMono.variable.split(/\s+/u),
  "font-[family-name:var(--font-body)]",
  "antialiased",
].filter(Boolean);

type IntlMessages = ComponentProps<typeof NextIntlClientProvider>["messages"];
type StoryLocale = "en" | "ja" | "ko";

const MESSAGES: Record<StoryLocale, IntlMessages> = {
  en: en as unknown as IntlMessages,
  ja: ja as unknown as IntlMessages,
  ko: ko as unknown as IntlMessages,
};

const SITE_VIEWPORTS = {
  desktop: {
    name: "Desktop (1280px)",
    styles: {
      height: "800px",
      width: "1280px",
    },
  },
  mobile: {
    name: "Mobile (375px)",
    styles: {
      height: "812px",
      width: "375px",
    },
  },
  reading: {
    name: "Reading Column (640px)",
    styles: {
      height: "840px",
      width: "640px",
    },
  },
  tablet: {
    name: "Tablet (768px)",
    styles: {
      height: "1024px",
      width: "768px",
    },
  },
};

function resolveStoryLocale(value: unknown): StoryLocale {
  if (value === "en" || value === "ja" || value === "ko") {
    return value;
  }
  return "ko";
}

function ThemeSync({
  children,
  theme,
}: {
  children: ReactNode;
  theme: "light" | "dark";
}) {
  const { setTheme } = useTheme();

  useEffect(() => {
    setTheme(theme);
  }, [setTheme, theme]);

  useEffect(() => {
    document.body.classList.add(...BODY_FONT_CLASSES);
    return () => {
      document.body.classList.remove(...BODY_FONT_CLASSES);
    };
  }, []);

  return children;
}

const preview: Preview = {
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme === "dark" ? "dark" : "light";
      const locale = resolveStoryLocale(context.globals.locale);

      return (
        <NuqsTestingAdapter>
          <NextProvider>
            <ThemeProvider defaultTheme={theme}>
              <ThemeSync theme={theme}>
                <NextIntlClientProvider
                  locale={locale}
                  messages={MESSAGES[locale]}
                >
                  <div
                    className={`${geist.variable} ${geistMono.variable} bg-background text-foreground font-[family-name:var(--font-body)] antialiased`}
                    lang={locale}
                  >
                    <Story />
                  </div>
                </NextIntlClientProvider>
              </ThemeSync>
            </ThemeProvider>
          </NextProvider>
        </NuqsTestingAdapter>
      );
    },
  ],
  globalTypes: {
    locale: {
      description: "Active site locale",
      toolbar: {
        dynamicTitle: true,
        icon: "globe",
        items: [
          { right: "KO", title: "한국어", value: "ko" },
          { right: "EN", title: "English", value: "en" },
          { right: "JA", title: "日本語", value: "ja" },
        ],
        title: "Locale",
      },
    },
    theme: {
      description: "Global color theme",
      toolbar: {
        dynamicTitle: true,
        icon: "mirror",
        items: [
          { icon: "sun", title: "Light", value: "light" },
          { icon: "moon", title: "Dark", value: "dark" },
        ],
        title: "Theme",
      },
    },
  },
  initialGlobals: {
    locale: "ko",
    theme: "light",
  },
  parameters: {
    a11y: {
      test: "todo",
    },
    backgrounds: {
      disable: true,
    },
    controls: {
      matchers: {
        color: /(?:background|color)$/iu,
        date: /Date$/iu,
      },
    },
    nextjs: {
      appDirectory: true,
    },
    options: {
      storySort: {
        order: [
          "Design System",
          "UI",
          "Shell",
          "Navigation",
          "Blog",
          "Showcase",
          "Store",
          "Events",
          "Feedback",
          "*",
        ],
      },
    },
    viewport: {
      options: SITE_VIEWPORTS,
    },
  },
};

export default preview;
