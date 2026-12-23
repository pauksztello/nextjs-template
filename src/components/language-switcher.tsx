"use client";

import { LanguagesIcon } from "@hugeicons/core-free-icons";
// biome-ignore lint/style/noRestrictedImports: next-intl has no useLinkStatus, and it only reads the state of the link around it
import { useLinkStatus } from "next/link";
import { useSearchParams } from "next/navigation";
import { type Locale, useLocale } from "next-intl";
import { Suspense } from "react";
import { Icon } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { languages } from "@/i18n/languages";
import { Link, usePathname } from "@/i18n/navigation";
import { saveLocale } from "@/lib/save-locale";

/** The header's link to the other language, staying on the same page */
export function LanguageSwitcher() {
  return (
    // The page is prerendered, so its query, like the sign-in page's `?next=`, joins the link only in the browser
    <Suspense fallback={<LanguageLink />}>
      <LanguageLinkWithQuery />
    </Suspense>
  );
}

function LanguageLinkWithQuery() {
  return <LanguageLink query={useSearchParams().toString()} />;
}

function LanguageLink({ query }: { query?: string }) {
  const target: Locale = useLocale() === "en" ? "pl" : "en";
  const pathname = usePathname();

  return (
    <Link
      href={{ pathname, query }}
      locale={target}
      lang={target}
      onClick={() => saveLocale(target)}
      className={buttonVariants({ variant: "ghost" })}
    >
      <LanguageIcon />
      {languages[target]}
    </Link>
  );
}

/** A spinner while the other language loads. A component of its own, as `useLinkStatus` works only inside the link */
function LanguageIcon() {
  const { pending } = useLinkStatus();
  return pending ? <Spinner /> : <Icon icon={LanguagesIcon} />;
}
