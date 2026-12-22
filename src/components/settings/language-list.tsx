"use client";

import { type Locale, useLocale, useTranslations } from "next-intl";
import { ListButtonRow, ListGroup } from "@/components/list-group";
import { useSwitchingLanguage } from "@/hooks/use-switching-language";
import { languages } from "@/i18n/languages";
import { getPathname, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** The languages, the page's own checked */
export function LanguageList() {
  const t = useTranslations("LanguageSettings");
  const locale = useLocale();
  const pathname = usePathname();
  const [switchingTo, startSwitching] = useSwitchingLanguage();

  const switchLanguage = (next: Locale) => {
    startSwitching(next);
    // A full page load, as in the header's LanguageSwitcher. The query keeps settings open.
    // TODO: switch with next-intl's router once the header's LanguageSwitcher can (see its TODO)
    window.location.assign(
      getPathname({ href: pathname, locale: next }) + window.location.search,
    );
  };

  return (
    <ListGroup footer={t("description")}>
      {routing.locales.map((option) => (
        <ListButtonRow
          key={option}
          lang={option}
          label={languages[option]}
          aria-current={option === locale}
          checked={option === locale && !switchingTo}
          pending={option === switchingTo}
          // The page is already in it
          disabled={option === locale || switchingTo !== null}
          onClick={() => switchLanguage(option)}
        />
      ))}
    </ListGroup>
  );
}
