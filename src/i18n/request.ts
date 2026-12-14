import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";
import { hasLocale, type Locale, type Messages } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "@/i18n/routing";

// Typed against English, so a key missing from another language is a type error
const messages: Record<Locale, () => Promise<{ default: Messages }>> = {
  en: () => import("@/i18n/messages/en.json"),
  pl: () => import("@/i18n/messages/pl.json"),
};

export default getRequestConfig(async (params) => {
  // Route Handlers and Server Actions can't read root params, so they must pass
  // the locale themselves: `getTranslations({ locale, namespace })`
  const locale = params.locale ?? (await rootParams.locale());
  if (!hasLocale(routing.locales, locale)) notFound();

  return { locale, messages: (await messages[locale]()).default };
});
