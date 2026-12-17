"use server";

import { isAPIError } from "better-auth/api";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import * as z from "zod";
import { emailAddress } from "@/lib/email-address";
import type { CodeError } from "@/lib/email-code";
import { glyphUrl, isGlyphSeed } from "@/lib/glyph";
import { auth } from "@/server/auth";
import { deletePhotos, savePhoto } from "@/server/auth/avatar-photos";
import {
  confirmEmailChange,
  type EmailChangeError,
  requestEmailChange,
  sendCurrentEmailCode,
} from "@/server/auth/email-change";
import { signOutOtherSessions, signOutSession } from "@/server/auth/sessions";
import { codeErrorFor, emailUserCode } from "@/server/auth/user-code";
import type { CodeEmailPurpose } from "@/server/email/code-email";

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

/** What starting an action that may need a code returns: `codeSent` when it emailed one, nothing when it's done */
type CodeStart = { codeSent?: true; error?: CodeError };

/**
 * Emails the signed-in user a code, in their account's language. A sign-in code: Better Auth has no type for deleting
 * or unlinking, and signing in with it (signInAgain) makes the fresh session they need
 */
async function emailCode(
  { user }: CurrentSession,
  purpose: CodeEmailPurpose,
): Promise<CodeStart> {
  await emailUserCode(user, "sign-in", purpose);
  return { codeSent: true };
}

/** Emails the signed-in user a code to confirm deleting their account */
export async function sendDeletionCode(): Promise<CodeStart> {
  const session = await currentSession();
  if (!session) return { error: "error" };
  return emailCode(session, "delete-account");
}

/**
 * Signs in again with a code from an email, for what Better Auth does only from a fresh session: deleting, unlinking.
 * Uses up the code, and returns the new session's cookie as headers, as this request still carries the old one.
 * The browser gets the new cookie too
 */
async function signInAgain(
  { user, requestHeaders }: CurrentSession,
  code: string,
): Promise<{ headers: Headers } | { error: CodeError }> {
  try {
    const signIn = await auth.api.signInEmailOTP({
      body: { email: user.email, otp: code },
      headers: requestHeaders,
      returnHeaders: true,
    });
    const cookie = signIn.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
    return { headers: new Headers({ cookie }) };
  } catch (error) {
    return { error: codeErrorFor(error) };
  }
}

/**
 * Deletes the signed-in user with the code from sendDeletionCode, in one request, so nothing deletes without a code.
 * Their sessions go too, and our tables' rows that cascade from them. Then renders the page again, signed out
 */
export async function deleteAccountWithCode(
  code: string,
): Promise<{ error?: CodeError }> {
  const session = await currentSession();
  if (!session) return { error: "error" };
  const fresh = await signInAgain(session, code);
  if ("error" in fresh) return fresh;

  try {
    await auth.api.deleteUser({ body: {}, headers: fresh.headers });
  } catch (error) {
    if (!isAPIError(error)) throw error;
    // The code is used up by now, so trying again needs a new one
    return { error: "newCodeNeeded" };
  }

  refresh();
  return {};
}

// Disconnecting Google is like deleting: Better Auth unlinks only from a fresh session. So disconnectGoogle tries,
// and when the sign-in is older than a day it emails a code instead, and disconnectGoogleWithCode finishes with it.
// Neither renders the page again itself: unlinking drops the cached Google check, which does (forgetGoogleSignIn)

/** Unlinks Google with these headers' session, or says it needs a fresh one */
async function unlinkGoogle(
  sessionHeaders: Headers,
): Promise<"done" | "notFresh"> {
  const accounts = await auth.api.listUserAccounts({ headers: sessionHeaders });
  // Unlinking names the record by its own ID, not Google's. None when it's already gone, from another tab, say
  const google = accounts.find((account) => account.providerId === "google");
  if (!google) return "done";

  try {
    await auth.api.unlinkAccount({
      body: { accountId: google.id },
      headers: sessionHeaders,
    });
  } catch (error) {
    if (isAPIError(error) && error.body?.code === "SESSION_NOT_FRESH") {
      return "notFresh";
    }
    throw error;
  }
  return "done";
}

/**
 * Disconnects Google from the signed-in account, which can still sign in with an email code.
 * Signed in more than a day ago, it emails a sign-in code instead and returns `codeSent`: see disconnectGoogleWithCode
 */
export async function disconnectGoogle(): Promise<CodeStart> {
  const session = await currentSession();
  if (!session) return { error: "error" };
  if ((await unlinkGoogle(session.requestHeaders)) === "done") return {};
  return emailCode(session, "sign-in");
}

/** Disconnects Google with the code disconnectGoogle sent, which signs in again to make the fresh session it needs */
export async function disconnectGoogleWithCode(
  code: string,
): Promise<{ error?: CodeError }> {
  const session = await currentSession();
  if (!session) return { error: "error" };
  const fresh = await signInAgain(session, code);
  if ("error" in fresh) return fresh;

  if ((await unlinkGoogle(fresh.headers)) !== "done") {
    return { error: "newCodeNeeded" };
  }
  return {};
}

/** Signs out another of the signed-in user's sessions, named by ID, then renders the page again without it */
export async function endSession(id: string): Promise<{ ok: boolean }> {
  if (typeof id !== "string") return { ok: false };

  let ended: boolean;
  try {
    ended = await signOutSession(await headers(), id);
  } catch (error) {
    if (!isAPIError(error)) throw error;
    return { ok: false };
  }

  refresh();
  return { ok: ended };
}

/** Signs out every session of the signed-in user but this one, then renders the page again */
export async function endOtherSessions(): Promise<{ ok: boolean }> {
  try {
    await signOutOtherSessions(await headers());
  } catch (error) {
    if (!isAPIError(error)) throw error;
    return { ok: false };
  }

  refresh();
  return { ok: true };
}

// Changing the email address takes three calls from its dialog: sendEmailChangeCode, sendPendingEmailCode with the
// code from the current address, then changeEmailWithCode with the code from the pending email address
// (src/server/auth/email-change.ts)

/** The pending email address and a code, as the dialog sends them, or null when they aren't */
function parseChange(pendingEmail: string, code: string) {
  const parsed = emailAddress.safeParse(pendingEmail);
  return parsed.success && typeof code === "string" ? parsed.data : null;
}

/** Emails the signed-in user a code to their current address, to start changing it */
export async function sendEmailChangeCode(): Promise<CodeStart> {
  const session = await currentSession();
  if (!session) return { error: "error" };
  await sendCurrentEmailCode(session.user);
  return { codeSent: true };
}

/** Checks the code from the current address, then emails one to `pendingEmail`, or says it already has an account */
export async function sendPendingEmailCode(
  pendingEmail: string,
  currentCode: string,
): Promise<{ error?: EmailChangeError }> {
  const email = parseChange(pendingEmail, currentCode);
  if (!email) return { error: "error" };
  return requestEmailChange(await headers(), email, currentCode);
}

/** Changes the email address with the code from the pending email address, then renders the page again with it */
export async function changeEmailWithCode(
  pendingEmail: string,
  code: string,
): Promise<{ error?: CodeError }> {
  const email = parseChange(pendingEmail, code);
  if (!email) return { error: "error" };

  const result = await confirmEmailChange(await headers(), email, code);
  if (!result.error) refresh();
  return result;
}
