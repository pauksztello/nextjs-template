import type messages from "@/i18n/messages/en.json";
import type { routing } from "@/i18n/routing";

declare module "next-intl" {
  // biome-ignore lint/style/useConsistentTypeDefinitions: only an interface can extend the library's own
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
