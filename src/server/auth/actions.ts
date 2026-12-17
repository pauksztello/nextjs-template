"use server";

import { isAPIError } from "better-auth/api";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import * as z from "zod";
import { type CodeError, toCodeError } from "@/lib/email-code";
import { glyphUrl, isGlyphSeed } from "@/lib/glyph";
import { auth } from "@/server/auth";
import { sendCodeEmail } from "@/server/email/code-email";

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

/**
 * Sets the signed-in user's avatar to the glyph with this seed, or removes the avatar with `null`, so initials show.
 * Then renders the page again with it. The Better Auth hook checks the URL too, as `/update-user` can set it directly
 */
export async function setAvatar(
  glyphSeed: string | null,
): Promise<{ ok: true } | { ok: false }> {
  if (glyphSeed !== null && !isGlyphSeed(glyphSeed)) {
    return { ok: false };
  }

  try {
    await auth.api.updateUser({
      body: { image: glyphSeed === null ? null : glyphUrl(glyphSeed) },
      headers: await headers(),
    });
  } catch (error) {
    if (!isAPIError(error)) throw error;
    return { ok: false };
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

// Deleting the account takes two calls from its dialog: sendDeletionCode, then deleteAccountWithCode.
// Better Auth deletes only from a fresh session, and signing in with the code makes one, so deleting needs the inbox
// as well as the session. Both are called from the server, which Better Auth's rate limit doesn't cover

/** Emails the signed-in user a code to confirm deleting their account, in their account's language */
export async function sendDeletionCode(): Promise<{ error?: CodeError }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "error" };

  const { email, locale } = session.user;
  // A sign-in code: Better Auth has no type for deleting, and signing in with it makes the fresh session deleting needs
  const code = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });
  await sendCodeEmail({ to: email, code, locale, purpose: "delete-account" });
  return {};
}

/**
 * Deletes the signed-in user with the code from sendDeletionCode, in one request, so nothing deletes without a code.
 * Their sessions go too, and our tables' rows that cascade from them. Then renders the page again, signed out
 */
export async function deleteAccountWithCode(
  code: string,
): Promise<{ error?: CodeError }> {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return { error: "error" };

  let freshCookies: string;
  try {
    // Uses up the code and makes a fresh session. This request still carries the old session's cookie,
    // so the new one is handed to deleteUser below, which would otherwise refuse the old one as not fresh
    const signIn = await auth.api.signInEmailOTP({
      body: { email: session.user.email, otp: code },
      headers: requestHeaders,
      returnHeaders: true,
    });
    freshCookies = signIn.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
  } catch (error) {
    if (!isAPIError(error)) throw error;
    return {
      error: toCodeError({ status: error.statusCode, code: error.body?.code }),
    };
  }

  try {
    await auth.api.deleteUser({
      body: {},
      headers: new Headers({ cookie: freshCookies }),
    });
  } catch (error) {
    if (!isAPIError(error)) throw error;
    // The code is used up by now, so trying again needs a new one
    return { error: "newCodeNeeded" };
  }

  refresh();
  return {};
}
