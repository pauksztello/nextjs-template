"use client";

import { LanguagesIcon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { type Locale, useLocale } from "next-intl";
import { Icon } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useSwitchingLanguage } from "@/hooks/use-switching-language";
import { languages } from "@/i18n/languages";
import { getPathname, usePathname } from "@/i18n/navigation";

/** Switches to the other language, staying on the same page */
export function LanguageSwitcher() {
  const target: Locale = useLocale() === "en" ? "pl" : "en";
  const pathname = usePathname();
  const [switchingTo, startSwitching] = useSwitchingLanguage();
  const switching = switchingTo !== null;

  return (
    // A full page load: each language has its own layout, so <Link> would start consent
    // and analytics again, and the cookie banner could come back after it was answered.
    // TODO: switch to next-intl's <Link href={pathname} locale={target}> once c15t stops rendering
    // an executable <script> on the client (.scratch/c15t-script-warning/upstream-issue.md).
    // Show its spinner with useLinkStatus. The switch then keeps the settings dialog on screen, with no flash
    <a
      href={getPathname({ href: pathname, locale: target })}
      hrefLang={target}
      lang={target}
      // Screen readers would spell the short code out letter by letter
      aria-label={languages[target]}
      aria-disabled={switching || undefined}
      onClick={(event) => {
        if (switching) {
          event.preventDefault();
          return;
        }
        // The page is prerendered, so its query, like the sign-in page's `?next=`, joins the link only now
        event.currentTarget.search = window.location.search;
        startSwitching(target, {
          // A modifier opens the page in a new tab or window, and this one stays as it is
          inThisTab: !(
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          ),
        });
      }}
      className={cn(
        buttonVariants({ variant: "ghost" }),
        "aria-disabled:pointer-events-none aria-disabled:opacity-50",
      )}
    >
      {switching ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <Icon icon={LanguagesIcon} data-icon="inline-start" />
      )}
      <span className="sm:hidden">{target}</span>
      <span className="hidden sm:inline">{languages[target]}</span>
    </a>
  );
}
