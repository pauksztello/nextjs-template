import { afterEach, expect, mock, setSystemTime, test } from "bun:test";

// Emails are faked: each one sent is recorded here instead, so a test can read the code out of it
type SentCode = { to: string; code: string; locale: string; purpose: string };
const sentCodes: SentCode[] = [];
mock.module("@/server/email/code-email", () => ({
  sendCodeEmail: async (email: SentCode) => {
    sentCodes.push(email);
  },
}));

// Server Actions read the request from Next, and there's none here: `browser` stands in for its headers
let browser = new Headers();
mock.module("next/headers", () => ({
  headers: async () => browser,
  cookies: async () => ({ set: () => {} }),
}));

// `refresh()` and `updateTag()` need a request Next is serving too
const nextCache = await import("next/cache");
mock.module("next/cache", () => ({
  ...nextCache,
  refresh: () => {},
  updateTag: () => {},
}));

// Imported after the fakes, so they see them
const { auth } = await import("@/server/auth");
const {
  deleteAccountWithCode,
  disconnectGoogle,
  disconnectGoogleWithCode,
  sendDeletionCode,
} = await import("@/server/auth/actions");
const { listSessions } = await import("@/server/auth/sessions");
const { signInWithGoogle } = await import("@/test/google");
const { signIn, signInResponse } = await import("@/test/sign-in");
const { deleteUsers } = await import("@/test/users");

const ORIGIN = "http://localhost:3000";

// Each test signs in as its own account, deleted afterwards with everything that hangs off it
const emails: string[] = [];
function newEmail() {
  const email = `settings-codes-test-${crypto.randomUUID()}@example.com`;
  emails.push(email);
  return email;
}
afterEach(() => {
  setSystemTime();
  sentCodes.length = 0;
  browser = new Headers();
  return deleteUsers(emails.splice(0));
});

/** The code in the last email sent to `to` */
function lastCodeTo(to: string) {
  const code = sentCodes.findLast((sent) => sent.to === to)?.code;
  if (!code) throw new Error(`No code was sent to ${to}`);
  return code;
}

/** A code that isn't the last one sent to `to` */
const wrongCodeFor = (to: string) =>
  lastCodeTo(to) === "000000" ? "111111" : "000000";

const signedIn = async () =>
  (await auth.api.getSession({ headers: browser })) !== null;

const hasGoogle = async () =>
  (await auth.api.listUserAccounts({ headers: browser })).some(
    (account) => account.providerId === "google",
  );

/** Signs the browser in with Google, as a new account */
async function signInBrowserWithGoogle(email: string) {
  const { cookie } = await signInWithGoogle({
    sub: crypto.randomUUID(),
    email,
  });
  browser = new Headers({ cookie });
}

test("an account is deleted with the code from its inbox, however long ago it signed in", async () => {
  const email = newEmail();
  browser = await signIn(email);
  setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);

  expect(await sendDeletionCode()).toEqual({ codeSent: true });
  expect(sentCodes).toEqual([
    expect.objectContaining({ to: email, purpose: "delete-account" }),
  ]);
  expect(await deleteAccountWithCode(lastCodeTo(email))).toEqual({});

  expect(await signedIn()).toBe(false);
});

test("a wrong code deletes nothing", async () => {
  const email = newEmail();
  browser = await signIn(email);
  await sendDeletionCode();

  expect(await deleteAccountWithCode(wrongCodeFor(email))).toEqual({
    error: "wrongCode",
  });
  expect(await signedIn()).toBe(true);
});

test("a sign-in code doesn't delete the account", async () => {
  const email = newEmail();
  browser = await signIn(email);
  const signInCode = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });

  const { error } = await deleteAccountWithCode(signInCode);

  expect(error).toBeDefined();
  expect(await signedIn()).toBe(true);
});

test("the code to delete an account doesn't sign in", async () => {
  const email = newEmail();
  browser = await signIn(email);
  await sendDeletionCode();

  const response = await auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/email-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN },
      body: JSON.stringify({ email, otp: lastCodeTo(email) }),
    }),
  );

  expect(response.ok).toBe(false);
});

test("disconnecting Google asks for a code, even right after signing in", async () => {
  const email = newEmail();
  await signInBrowserWithGoogle(email);

  expect(await disconnectGoogle()).toEqual({ codeSent: true });
  expect(sentCodes).toEqual([
    expect.objectContaining({ to: email, purpose: "disconnect-google" }),
  ]);
  expect(await hasGoogle()).toBe(true);
});

test("Google is disconnected with the code, and this browser stays signed in once", async () => {
  const email = newEmail();
  await signInBrowserWithGoogle(email);
  await disconnectGoogle();

  expect(await disconnectGoogleWithCode(lastCodeTo(email))).toEqual({});

  expect(await hasGoogle()).toBe(false);
  expect(await listSessions(browser)).toHaveLength(1);
});

test("a wrong code leaves Google connected", async () => {
  const email = newEmail();
  await signInBrowserWithGoogle(email);
  await disconnectGoogle();

  expect(await disconnectGoogleWithCode(wrongCodeFor(email))).toEqual({
    error: "wrongCode",
  });
  expect(await hasGoogle()).toBe(true);
});

test("with Google already disconnected, from another tab, say, there's nothing to confirm", async () => {
  browser = await signIn(newEmail());

  expect(await disconnectGoogle()).toEqual({});
  expect(sentCodes).toEqual([]);
});

test("after its account is deleted, an email address signs up as a new account", async () => {
  const email = newEmail();
  browser = await signIn(email);
  await sendDeletionCode();
  await deleteAccountWithCode(lastCodeTo(email));

  expect((await signInResponse(email)).ok).toBe(true);
});
