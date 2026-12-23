/** The username plugin's limits for a handle, in one place for the server (src/server/auth/index.ts)
 * and the handle field, which checks them first to say what's wrong without asking */
export const HANDLE_MIN_LENGTH = 3;
export const HANDLE_MAX_LENGTH = 20;
/** Lowercase, as the plugin stores handles */
export const HANDLE_PATTERN = /^[a-z0-9_.]+$/;

/** Why a handle can't be had: someone has it, it breaks the rules or the word check, or the server failed */
export type HandleRefusal = "taken" | "invalid" | "failed";

/** Maps the code of a Better Auth error from checking or saving a handle */
export function toHandleRefusal(code?: string): HandleRefusal {
  switch (code) {
    case "USERNAME_IS_ALREADY_TAKEN":
      return "taken";
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
    case "INVALID_USERNAME":
      return "invalid";
    default:
      return "failed";
  }
}
