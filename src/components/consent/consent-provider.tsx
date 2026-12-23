"use client";

import { ConsentRoot } from "c15t/next";
import type { Locale } from "next-intl";
import { type ComponentProps, useLayoutEffect, useRef, useState } from "react";

/** The language of the page last shown */
let shownLanguage: Locale | undefined;

/**
 * c15t's provider, started over when the visitor comes back to a language. Next keeps the page of the other language
 * hidden, and c15t stops for good when its page is hidden: its banner and the link to the privacy settings would be
 * dead. Started over, it reads the choice as saved now.
 * It can't sit above the languages instead, as c15t's docs suggest: `<html lang>` and next-intl need the root layout in `[locale]`.
 * TODO: Remove when resolved, and use ConsentRoot in consent.tsx: https://github.com/c15t/c15t/issues/1764
 */
export function ConsentProvider({
  language,
  state,
  children,
}: Pick<ComponentProps<typeof ConsentRoot>, "state" | "children"> & {
  language: Locale;
}) {
  const [returns, setReturns] = useState(0);
  const wasShown = useRef<boolean>(false);

  // Before the browser paints, so the old banner never shows
  useLayoutEffect(() => {
    if (wasShown.current && shownLanguage !== language)
      setReturns((returns) => returns + 1);
    wasShown.current = true;
    shownLanguage = language;
  }, [language]);

  return (
    <ConsentRoot
      key={returns}
      // Only for the first start: Next shows a kept page with a promise that never settles, and c15t doesn't take the
      // one that follows. Without it, c15t asks the backend from the browser
      state={returns === 0 ? state : undefined}
      options={{
        overrides: { language },
        legalLinks: { privacyPolicy: { href: `/${language}/legal/privacy` } },
      }}
    >
      {children}
    </ConsentRoot>
  );
}
