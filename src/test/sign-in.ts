import { applySetCookies } from "better-auth/cookies";
import { auth } from "@/server/auth";

const ORIGIN = "http://localhost:3000";

type SignInOptions = { headers?: Record<string, string>; locale?: string };

/** Asks for a code and enters it, as the sign-in form does, and returns Better Auth's response, refused or not */
export async function signInResponse(
  email: string,
  { headers = {}, locale }: SignInOptions = {},
) {
  const otp = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/email-otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: ORIGIN,
        ...headers,
      },
      body: JSON.stringify({ email, otp, locale }),
    }),
  );
}

/**
 * Signs in with an email code the way the sign-in form does, from a browser sending `headers`, signing up in
 * `locale` when the account is new. Returns the session's cookie as headers
 */
export async function signIn(email: string, options?: SignInOptions) {
  const response = await signInResponse(email, options);
  if (!response.ok) throw new Error(`Sign-in failed: ${response.status}`);
  const session = new Headers();
  applySetCookies(session, response.headers.getSetCookie());
  return session;
}
