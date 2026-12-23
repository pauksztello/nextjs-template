"use client";

import { type Locale, useLocale, useTranslations } from "next-intl";
import { startTransition, useOptimistic } from "react";
import { ListButtonRow, ListGroup } from "@/components/list-group";
import { forgetTrail } from "@/components/settings/settings-place";
import { languages } from "@/i18n/languages";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { saveLocale } from "@/lib/save-locale";

/** The languages, the page's own checked */
export function LanguageList() {
  const t = useTranslations("LanguageSettings");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  // The page's own language again once the switch ends
  const [target, setTarget] = useOptimistic(locale);
  const isSwitching = target !== locale;

  const switchLanguage = (next: Locale) => {
    saveLocale(next);
    forgetTrail();
    startTransition(() => {
      setTarget(next);
      // The query keeps settings open
      router.replace(pathname + window.location.search, { locale: next });
    });
  };

  return (
    <ListGroup footer={t("description")}>
      {routing.locales.map((option) => (
        <ListButtonRow
          key={option}
          lang={option}
          label={languages[option]}
          aria-current={option === locale}
          checked={option === locale && !isSwitching}
          pending={isSwitching && option === target}
          // The page is already in it
          disabled={option === locale || isSwitching}
          onClick={() => switchLanguage(option)}
        />
      ))}
    </ListGroup>
  );
}
