import { EMAIL_SPELLING_TAKEN } from "@/lib/canonical-email";

/**
 * When "Send a new code" works again, as a `Date.now()` time: in 20 seconds. Only a guard against clicking it over
 * and over. The server limits abuse itself (src/server/auth/code-limit.ts)
 */
export function nextResendAt() {
  return Date.now() + 20 * 1000;
}

/**
 * Why a code didn't work, or couldn't be sent, as keys of the `EmailCode` messages. `spellingTaken`: the code was
 * right, but another spelling of the address, like a Gmail address with other dots, has an account
 */
export type CodeError =
  "wrongCode" | "newCodeNeeded" | "tooManyCodes" | "spellingTaken" | "error";

/**
 * Maps a Better Auth error from sending or entering a code. 429 is its rate limit, in production, or ours
 * (src/server/auth/code-limit.ts). Codes last 5 minutes and allow 3 tries, after which a new one is needed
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
    case EMAIL_SPELLING_TAKEN:
      return "spellingTaken";
    default:
      return "error";
  }
}
