"use server";

import { isAPIError } from "better-auth/api";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import * as z from "zod";
import { auth } from "@/server/auth";

/** Deleting the session cookie makes Next render the current page again, now signed out */
export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
}

// One field per call, as the profile saves each on its own. `name` is the first name, `username` the handle.
// The username plugin checks handles itself, so only their type is checked here
const profileUpdate = z.union([
  z.strictObject({ name: z.string().trim().min(1).max(100) }),
  z.strictObject({ lastName: z.string().trim().max(100) }),
  z.strictObject({ username: z.string() }),
]);

/** Why a handle can't be had: someone has it, it breaks the rules or the word check, or the server failed */
export type HandleRefusal = "taken" | "invalid" | "failed";

export type ProfileUpdateResult =
  { ok: true } | { ok: false; error: HandleRefusal };

/** Better Auth's error, as one of ours. Anything that isn't Better Auth's is a real error and goes on up */
function refusalFor(error: unknown): HandleRefusal {
  if (!isAPIError(error)) throw error;
  switch (error.body?.code) {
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

/**
 * Saves one profile field for the signed-in user, then renders the page again with it, in the same response.
 * Better Auth reads the session from the request's cookies, so a signed-out call fails
 */
export async function updateProfile(
  update: z.input<typeof profileUpdate>,
): Promise<ProfileUpdateResult> {
  const parsed = profileUpdate.safeParse(update);
  if (!parsed.success) return { ok: false, error: "invalid" };

  try {
    await auth.api.updateUser({ body: parsed.data, headers: await headers() });
  } catch (error) {
    return { ok: false, error: refusalFor(error) };
  }

  refresh();
  return { ok: true };
}

/** Whether a handle can be had, as the handle field asks while typing. Reads only, so no refresh */
export async function checkHandle(
  username: string,
): Promise<"available" | HandleRefusal> {
  try {
    const { available } = await auth.api.isUsernameAvailable({
      body: { username },
    });
    return available ? "available" : "taken";
  } catch (error) {
    return refusalFor(error);
  }
}
