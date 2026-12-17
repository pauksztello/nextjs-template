import { auth } from "@/server/auth";

const ORIGIN = "http://localhost:3000";

/**
 * Signs in with an email code the way the sign-in form does, from a browser sending `headers`, signing up in
 * `locale` when the account is new. Returns the session's cookie as headers
 */
export async function signIn(
  email: string,
  {
    headers = {},
    locale,
  }: { headers?: Record<string, string>; locale?: string } = {},
) {
  const otp = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });
  const response = await auth.handler(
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
  if (!response.ok) throw new Error(`Sign-in failed: ${response.status}`);
  const cookie = response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
  return new Headers({ cookie });
}
