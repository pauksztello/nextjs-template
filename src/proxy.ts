import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { hasLocale } from "next-intl";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { nextPath } from "@/lib/next-path";

const handleI18nRouting = createMiddleware(routing);

/** Pages for signed-out visitors only, without the language. Signed-in visitors go to `?next=` or the home page instead */
const guestOnlyPages = ["/sign-in"];

export default async function proxy(request: NextRequest) {
  const { pathname, searchParams, origin } = request.nextUrl;
  const [, locale, ...rest] = pathname.split("/");

  if (
    hasLocale(routing.locales, locale) &&
    guestOnlyPages.includes(`/${rest.join("/")}`) &&
    getSessionCookie(request) &&
    // The cookie outlives a session ended elsewhere, and trusting it would keep its visitor away from sign-in.
    // `auth.api.getSession` would bundle App-only code into the proxy, so this asks its endpoint
    (await isSignedIn(request))
  ) {
    // `next` has no language, so it opens in this URL's. `/en/` would redirect again to `/en`
    const next = nextPath(searchParams, origin);
    return NextResponse.redirect(
      new URL(`/${locale}${next === "/" ? "" : next}`, origin),
    );
  }

  return handleI18nRouting(request);
}

async function isSignedIn(request: NextRequest) {
  const response = await fetch(
    new URL(
      "/api/auth/get-session?disableRefresh=true",
      request.nextUrl.origin,
    ),
    { headers: { Cookie: request.headers.get("Cookie") ?? "" } },
  );
  return response.ok && (await response.json()) !== null;
}

export const config = {
  // Skips API routes (including Better Auth), Next.js internals and files with an extension
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
