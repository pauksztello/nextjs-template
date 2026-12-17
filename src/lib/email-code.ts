/**
 * When "Send a new code" works again, as a `Date.now()` time: in 20 seconds. Only a guard against clicking it over
 * and over. On sign-in, abuse is up to Better Auth's rate limit (src/server/auth/index.ts)
 */
export function nextResendAt() {
  return Date.now() + 20 * 1000;
}

/** Why a code didn't work, or couldn't be sent, as keys of the `EmailCode` messages */
export type CodeError =
  "wrongCode" | "newCodeNeeded" | "tooManyCodes" | "error";

/**
 * Maps a Better Auth error from sending or entering a code. 429 is its rate limit, in production.
 * Codes last 5 minutes and allow 3 tries, after which a new one is needed
 */
export function toCodeError(error: {
  status?: number;
  code?: string;
}): CodeError {
  if (error.status === 429) return "tooManyCodes";
  switch (error.code) {
    case "INVALID_OTP":
      return "wrongCode";
    case "OTP_EXPIRED":
    case "TOO_MANY_ATTEMPTS":
      return "newCodeNeeded";
    default:
      return "error";
  }
}
