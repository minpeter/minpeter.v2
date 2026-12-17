import type messages from "@/shared/i18n/ko.json";
import type { routing } from "@/shared/i18n/routing";

declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
