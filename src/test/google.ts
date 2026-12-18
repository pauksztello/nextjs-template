import { afterEach } from "bun:test";
import { applySetCookies } from "better-auth/cookies";
import type { Locale } from "next-intl";
import { googleSignInOptions } from "@/lib/google-sign-in";
import { auth } from "@/server/auth";

const ORIGIN = "http://localhost:3000";

/** The claims Google puts in its ID token, as much as these tests need */
export type GoogleProfile = {
  sub: string;
  email: string;
  email_verified?: boolean;
  given_name?: string;
  family_name?: string;
  picture?: string;
};

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Fakes Google's token endpoint, answering with an ID token for `profile` */
function fakeGoogle(profile: GoogleProfile) {
  const claims = {
    iss: "https://accounts.google.com",
    aud: process.env.GOOGLE_CLIENT_ID,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    email_verified: true,
    name: [profile.given_name, profile.family_name].filter(Boolean).join(" "),
    ...profile,
  };
  // Better Auth only decodes the ID token from the token endpoint, which it reached over TLS, so no signature is needed
  const encode = (part: object) =>
    Buffer.from(JSON.stringify(part)).toString("base64url");
  const idToken = `${encode({ alg: "none" })}.${encode(claims)}.`;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.href === "https://oauth2.googleapis.com/token") {
      return Response.json({
        access_token: "fake-access-token",
        id_token: idToken,
        expires_in: 3599,
        token_type: "Bearer",
        scope: "openid email profile",
      });
    }
    return realFetch(input, init);
  }) as typeof fetch;
}

/**
 * Signs in with Google the way the "Continue with Google" button does, with Google faked, from a page in `locale`.
 * `cancel` answers like Google does when the person backs out. Returns where the browser is sent and its cookies
 */
export async function signInWithGoogle(
  profile: GoogleProfile,
  { locale = "en", next = "/", cancel = false } = {} as {
    locale?: Locale;
    next?: string;
    cancel?: boolean;
  },
) {
  fakeGoogle(profile);

  const start = await auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN },
      body: JSON.stringify({
        provider: "google",
        disableRedirect: true,
        ...googleSignInOptions({ locale, next }),
      }),
    }),
  );
  if (!start.ok) throw new Error(`Sign-in didn't start: ${start.status}`);
  const { url } = (await start.json()) as { url: string };
  const state = new URL(url).searchParams.get("state") ?? "";

  // The browser's cookies, as each response sets them
  const browser = new Headers();
  applySetCookies(browser, start.headers.getSetCookie());

  const answer = new URLSearchParams(
    cancel ? { error: "access_denied", state } : { code: "fake-code", state },
  );
  const callback = await auth.handler(
    new Request(`${ORIGIN}/api/auth/callback/google?${answer}`, {
      headers: browser,
    }),
  );
  applySetCookies(browser, callback.headers.getSetCookie());

  return {
    location: callback.headers.get("Location"),
    cookie: browser.get("cookie") ?? "",
  };
}

/** The signed-in user for these cookies, or `null` */
export async function sessionUser(cookie: string) {
  const session = await auth.api.getSession({
    headers: new Headers({ Cookie: cookie }),
  });
  return session?.user ?? null;
}
