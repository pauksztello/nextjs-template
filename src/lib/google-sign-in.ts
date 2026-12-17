import type { Locale } from "next-intl";

/**
 * What "Continue with Google" sends with `signIn.social`, from a page in `locale`, to open `next` (without the language) after.
 * Google sends the browser back to `/api/signed-in`, which opens `next` in the account's language like the email form does.
 * On an error it goes back to the sign-in page, with `?error=` added. `locale` is saved for new users only
 */
export function googleSignInOptions({
  locale,
  next,
}: {
  locale: Locale;
  next: string;
}) {
  const query = next === "/" ? "" : `?${new URLSearchParams({ next })}`;

  return {
    callbackURL: `/api/signed-in${query}`,
    errorCallbackURL: `/${locale}/sign-in${query}`,
    additionalData: { locale },
  };
}
