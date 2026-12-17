import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { hasLocale } from "next-intl";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { nextPath } from "@/lib/next-path";
import { trustedOrigins } from "@/server/trusted-origins";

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
    return NextResponse.redirect(
      new URL(
        `/${locale}${signedInPath(searchParams, origin)}`,
        browserOrigin(request),
      ),
    );
  }

  return handleI18nRouting(request);
}

/**
 * Where a signed-in visitor goes instead, without the language: `?next=`, or the home page. `/` gives `""`, as `/en/`
 * would redirect again to `/en`. With an `?error=` from Better Auth, like an expired link to Google, they were
 * connecting Google, so the Account tab opens, where the Google row says it failed
 */
function signedInPath(searchParams: URLSearchParams, origin: string) {
  const error = searchParams.get("error");
  if (error) return `?${new URLSearchParams({ settings: "account", error })}`;

  const next = nextPath(searchParams, origin);
  return next === "/" ? "" : next;
}

/**
 * The address the browser opened, so a redirect keeps it there. `request.nextUrl.origin` is wrong behind ngrok
 * (`https://localhost:3000`), but the forwarded headers are right. They can be forged, so only a trusted origin counts
 */
function browserOrigin(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host");
  const protocol = request.headers.get("x-forwarded-proto");
  const origin = `${protocol}://${host}`;

  return trustedOrigins.includes(origin)
    ? origin
    : process.env.NEXT_PUBLIC_ORIGIN;
}

async function isSignedIn(request: NextRequest) {
  // The site's own address, not `request.nextUrl.origin`, which behind ngrok is `https://localhost:3000`, where nothing speaks https
  const response = await fetch(
    new URL(
      "/api/auth/get-session?disableRefresh=true",
      process.env.NEXT_PUBLIC_ORIGIN,
    ),
    { headers: { Cookie: request.headers.get("Cookie") ?? "" } },
  );
  return response.ok && (await response.json()) !== null;
}

export const config = {
  // Skips API routes (including Better Auth), Next.js internals and files with an extension
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
