"use server";

import { isAPIError } from "better-auth/api";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import * as z from "zod";
import { type CodeError, toCodeError } from "@/lib/email-code";
import { glyphUrl, isGlyphSeed } from "@/lib/glyph";
import { auth } from "@/server/auth";
import { deletePhotos, savePhoto } from "@/server/auth/avatar-photos";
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

/** The signed-in session and the request's headers, which Better Auth's calls need back */
async function currentSession() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  return session && { ...session, requestHeaders };
}

type CurrentSession = NonNullable<Awaited<ReturnType<typeof currentSession>>>;

/**
 * Sets the user's avatar `image`, deletes their other photos in the background, and renders the page again.
 * Our Server Actions are the only way to change `image`: see the hooks in src/server/auth/index.ts
 */
async function replaceAvatar(
  { user, requestHeaders }: CurrentSession,
  image: string | null,
) {
  try {
    await auth.api.updateUser({ body: { image }, headers: requestHeaders });
  } catch (error) {
    if (!isAPIError(error)) throw error;
    return false;
  }

  // A promise, not a callback: it starts now, and the response doesn't wait for it
  after(deletePhotos(user.id, image));
  refresh();
  return true;
}

/** Sets the signed-in user's avatar to the glyph with this seed, or removes it with `null`, so initials show */
export async function setAvatar(
  glyphSeed: string | null,
): Promise<{ ok: boolean }> {
  const session = await currentSession();
  if (!session || (glyphSeed !== null && !isGlyphSeed(glyphSeed))) {
    return { ok: false };
  }

  return { ok: await replaceAvatar(session, glyphSeed && glyphUrl(glyphSeed)) };
}

/**
 * Sets the signed-in user's avatar to the photo in `formData`'s `photo`, cropped by the avatar menu.
 * Next caps a Server Action's body at 1 MB, which bounds the photo's size
 */
export async function uploadPhoto(
  formData: FormData,
): Promise<{ ok: boolean }> {
  const session = await currentSession();
  const photo = formData.get("photo");
  if (!session || !(photo instanceof Blob)) return { ok: false };

  let url: string;
  try {
    url = await savePhoto(session.user.id, photo);
  } catch {
    // Not a JPEG, PNG or WebP, or the store failed
    return { ok: false };
  }

  const saved = await replaceAvatar(session, url);
  if (!saved) after(deletePhotos(session.user.id, session.user.image));
  return { ok: saved };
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
