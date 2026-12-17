import { getPathname } from "@/i18n/navigation";
import { nextPath } from "@/lib/next-path";
import { auth } from "@/server/auth";

/**
 * Where Google sends the browser after signing in (src/lib/google-sign-in.ts): opens `?next=` in the account's language,
 * as the email form does. Signed out, it opens the home page, which picks the visitor's language
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const session = await auth.api.getSession({ headers: request.headers });
  const next = nextPath(searchParams, origin);

  const path = session
    ? getPathname({ locale: session.user.locale, href: next })
    : "/";
  // Relative, so the browser stays on the address it's on: behind ngrok, `origin` here is `https://localhost:3000`
  return new Response(null, { status: 302, headers: { Location: path } });
}
