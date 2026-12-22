"use server";

import { isAPIError } from "better-auth/api";
import { refresh, updateTag } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import * as z from "zod";
import { emailAddress } from "@/lib/email-address";
import type { CodeError } from "@/lib/email-code";
import { glyphUrl, isGlyphSeed } from "@/lib/glyph";
import { auth } from "@/server/auth";
import { deletePhoto, savePhoto } from "@/server/auth/avatar-photos";
import { CURRENT_USER_TAG } from "@/server/auth/current-user";
import {
  confirmEmailChange,
  type EmailChangeError,
  requestEmailChange,
} from "@/server/auth/email-change";
import { signOutOtherSessions, signOutSession } from "@/server/auth/sessions";
import { confirmUserCode, emailUserCode } from "@/server/auth/user-code";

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
 * Better Auth reads the session from the request's cookies, so a signed-out call fails.
 *
 * The actions here resolve with what Better Auth refuses, and reject for anything else, as any call over
 * the network can. Callers catch, and treat a rejection as a failure of their own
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

  // Renders the page again, like refresh(), and keeps the next load from showing the user from before
  updateTag(CURRENT_USER_TAG);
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
 * Sets the user's avatar `image`, deletes the photo it replaces in the background, and renders the page again.
 * Our Server Actions are the only way to change `image`: see `httpBodyKeys` in src/server/auth/index.ts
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
  after(deletePhoto(user.id, user.image));
  updateTag(CURRENT_USER_TAG);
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
  // The photo just stored is no one's avatar
  if (!saved) after(deletePhoto(session.user.id, url));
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

// Deleting the account takes two calls from its dialog: sendDeletionCode, then deleteAccountWithCode. So deleting
// needs the inbox as well as the session. Both are called from the server, which Better Auth's rate limit doesn't
// cover, so emailUserCode counts the codes it sends (src/server/auth/user-code.ts)

/** What starting an action that needs a code returns: `codeSent` when it emailed one, nothing when it's done */
type CodeStart = { codeSent?: true; error?: CodeError };

/** Emails the signed-in user a code to confirm deleting their account */
export async function sendDeletionCode(): Promise<CodeStart> {
  const session = await currentSession();
  if (!session) return { error: "error" };
  return emailUserCode(session.user, "delete-account");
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
  const confirmed = await confirmUserCode(session.user, code);
  if (confirmed.error) return confirmed;

  try {
    await auth.api.deleteUser({ body: {}, headers: session.requestHeaders });
  } catch (error) {
    if (!isAPIError(error)) throw error;
    // The code is used up by now, so trying again needs a new one
    return { error: "newCodeNeeded" };
  }

  refresh();
  return {};
}

// Disconnecting Google is like deleting: disconnectGoogle emails a code, and disconnectGoogleWithCode finishes with
// it. Each renders the page again once Google is gone, so the Sign-in methods row shows it

/** The signed-in user's Google sign-in method, if one is connected. Unlinking names it by its own ID, not Google's */
async function googleAccount(sessionHeaders: Headers) {
  const accounts = await auth.api.listUserAccounts({ headers: sessionHeaders });
  return accounts.find((account) => account.providerId === "google");
}

/**
 * Emails the signed-in user a code to confirm disconnecting Google: see disconnectGoogleWithCode.
 * Done, with no code, when Google is disconnected already, from another tab, say
 */
export async function disconnectGoogle(): Promise<CodeStart> {
  const session = await currentSession();
  if (!session) return { error: "error" };
  if (await googleAccount(session.requestHeaders)) {
    return emailUserCode(session.user, "disconnect-google");
  }
  refresh();
  return {};
}

/**
 * Disconnects Google from the signed-in account with the code disconnectGoogle sent. The account can still sign in
 * with an email code
 */
export async function disconnectGoogleWithCode(
  code: string,
): Promise<{ error?: CodeError }> {
  const session = await currentSession();
  if (!session) return { error: "error" };
  const confirmed = await confirmUserCode(session.user, code);
  if (confirmed.error) return confirmed;

  const google = await googleAccount(session.requestHeaders);
  if (google) {
    try {
      await auth.api.unlinkAccount({
        body: { accountId: google.id },
        headers: session.requestHeaders,
      });
    } catch (error) {
      if (!isAPIError(error)) throw error;
      // The code is used up by now, so trying again needs a new one
      return { error: "newCodeNeeded" };
    }
  }

  refresh();
  return {};
}

/**
 * Signs out another of the signed-in user's sessions, named by ID. The page is rendered again by the caller, once its
 * window has closed, or here when it failed, as when this device was itself signed out from another one
 */
export async function endSession(id: string): Promise<{ ok: boolean }> {
  if (typeof id !== "string") return { ok: false };

  let ended: boolean;
  try {
    ended = await signOutSession(await headers(), id);
  } catch (error) {
    if (!isAPIError(error)) throw error;
    return { ok: false };
  }

  if (!ended) refresh();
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

/** Emails the signed-in user a code to their current address, to start changing it */
export async function sendEmailChangeCode(): Promise<CodeStart> {
  const session = await currentSession();
  if (!session) return { error: "error" };
  // Better Auth checks the current address's code as the same type emailUserCode makes, with `verifyCurrentEmail`
  return emailUserCode(session.user, "confirm-email-change");
}

/** Checks the code from the current address, then emails one to `pendingEmail`, or says it already has an account */
export async function sendPendingEmailCode(
  pendingEmail: string,
  currentCode: string,
): Promise<{ error?: EmailChangeError }> {
  // Better Auth checks the code itself
  const email = emailAddress.safeParse(pendingEmail);
  if (!email.success) return { error: "error" };
  return requestEmailChange(await headers(), email.data, currentCode);
}

/** Changes the email address with the code from the pending email address, then renders the page again with it */
export async function changeEmailWithCode(
  pendingEmail: string,
  code: string,
): Promise<{ error?: CodeError }> {
  const email = emailAddress.safeParse(pendingEmail);
  if (!email.success) return { error: "error" };

  const result = await confirmEmailChange(await headers(), email.data, code);
  if (!result.error) updateTag(CURRENT_USER_TAG);
  return result;
}
