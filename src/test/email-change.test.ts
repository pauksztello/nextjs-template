import { afterEach, expect, mock, test } from "bun:test";

// Emails are faked: each one sent is recorded here instead, so a test can read the code out of it
type SentCode = { to: string; code: string; locale: string; purpose: string };
const sentCodes: SentCode[] = [];
mock.module("@/server/email/code-email", () => ({
  sendCodeEmail: async (email: SentCode) => {
    sentCodes.push(email);
  },
}));

type SentNotice = { to: string; newEmail: string; locale: string };
const sentNotices: SentNotice[] = [];
mock.module("@/server/email/email-changed-email", () => ({
  sendEmailChangedEmail: async (email: SentNotice) => {
    sentNotices.push(email);
  },
}));

// Imported after the fakes, so they see them
const { auth } = await import("@/server/auth");
const { confirmEmailChange, requestEmailChange } = await import(
  "@/server/auth/email-change"
);
const { emailUserCode } = await import("@/server/auth/user-code");
const { signIn } = await import("@/test/sign-in");
const { deleteUsers } = await import("@/test/users");

const ORIGIN = "http://localhost:3000";

// Each test signs in as its own account, deleted afterwards with everything that hangs off it
const emails: string[] = [];
function newEmail() {
  const email = `email-change-test-${crypto.randomUUID()}@example.com`;
  emails.push(email);
  return email;
}
afterEach(() => {
  sentCodes.length = 0;
  sentNotices.length = 0;
  return deleteUsers(emails.splice(0));
});

/** Starts the change from `session`: a code to its user's current address */
async function sendCurrentCode(session: Headers) {
  const current = await auth.api.getSession({ headers: session });
  if (!current) throw new Error("Not signed in");
  return emailUserCode(current.user, "confirm-email-change");
}

/** The code in the last email sent to `to` */
function lastCodeTo(to: string) {
  const code = sentCodes.findLast((sent) => sent.to === to)?.code;
  if (!code) throw new Error(`No code was sent to ${to}`);
  return code;
}

/** A code that isn't the last one sent to `to` */
const wrongCodeFor = (to: string) =>
  lastCodeTo(to) === "000000" ? "111111" : "000000";

const sessionEmail = async (session: Headers) =>
  (await auth.api.getSession({ headers: session }))?.user.email;

test("the email address changes with a code from the current address, then one from the pending email address", async () => {
  const current = newEmail();
  const pending = newEmail();
  const session = await signIn(current);

  await sendCurrentCode(session);
  expect(
    await requestEmailChange(session, pending, lastCodeTo(current)),
  ).toEqual({});
  expect(
    await confirmEmailChange(session, pending, lastCodeTo(pending)),
  ).toEqual({});

  expect(await sessionEmail(session)).toBe(pending);
});

test("a wrong code from the current address sends nothing to the pending email address", async () => {
  const current = newEmail();
  const pending = newEmail();
  const session = await signIn(current);

  await sendCurrentCode(session);
  const wrong = wrongCodeFor(current);

  expect(await requestEmailChange(session, pending, wrong)).toEqual({
    error: "wrongCode",
  });
  expect(sentCodes.filter((sent) => sent.to === pending)).toEqual([]);
});

test("once the current address's code is right, an address that already has an account is refused, with no code sent", async () => {
  const current = newEmail();
  const taken = newEmail();
  await signIn(taken);
  const session = await signIn(current);

  await sendCurrentCode(session);

  expect(await requestEmailChange(session, taken, lastCodeTo(current))).toEqual(
    { error: "taken" },
  );
  expect(sentCodes.filter((sent) => sent.to === taken)).toHaveLength(0);
});

test("another spelling of a Gmail address that has an account is taken too, with no code sent to it", async () => {
  const name = `email.change.${crypto.randomUUID().slice(0, 8)}`;
  const taken = `${name}@gmail.com`;
  const respelled = `${name.replaceAll(".", "")}@googlemail.com`;
  emails.push(taken, respelled);
  const current = newEmail();
  await signIn(taken);
  const session = await signIn(current);

  await sendCurrentCode(session);

  expect(
    await requestEmailChange(session, respelled, lastCodeTo(current)),
  ).toEqual({ error: "taken" });
  expect(sentCodes.filter((sent) => sent.to === respelled)).toHaveLength(0);
});

test("a mailbox another account takes between the two codes is answered as taken, not thrown", async () => {
  const name = `email.change.${crypto.randomUUID().slice(0, 8)}`;
  const pending = `${name}@gmail.com`;
  const otherSpelling = `${name.replaceAll(".", "")}@gmail.com`;
  emails.push(pending, otherSpelling);
  const current = newEmail();
  const session = await signIn(current);

  await sendCurrentCode(session);
  expect(
    await requestEmailChange(session, pending, lastCodeTo(current)),
  ).toEqual({});
  // Another spelling of the pending mailbox signs up before its code is entered
  await signIn(otherSpelling);

  expect(
    await confirmEmailChange(session, pending, lastCodeTo(pending)),
  ).toEqual({ error: "spellingTaken" });
  expect(await sessionEmail(session)).toBe(current);
});

test("a Gmail address can be changed to another spelling of itself", async () => {
  const name = `email.change.${crypto.randomUUID().slice(0, 8)}`;
  const current = `${name}@gmail.com`;
  const respelled = `${name.replaceAll(".", "")}@gmail.com`;
  emails.push(current, respelled);
  const session = await signIn(current);

  expect(await changeEmail(session, current, respelled)).toEqual({});
  expect(await sessionEmail(session)).toBe(respelled);
});

test("whether an address has an account stays hidden behind a wrong code", async () => {
  const current = newEmail();
  const taken = newEmail();
  await signIn(taken);
  const session = await signIn(current);

  await sendCurrentCode(session);
  const wrong = wrongCodeFor(current);

  expect(await requestEmailChange(session, taken, wrong)).toEqual({
    error: "wrongCode",
  });
});

/** Goes through the whole change, from `session` to `pending` */
async function changeEmail(session: Headers, current: string, pending: string) {
  await sendCurrentCode(session);
  await requestEmailChange(session, pending, lastCodeTo(current));
  return confirmEmailChange(session, pending, lastCodeTo(pending));
}

test("after the change, the old address gets a notice naming the new email address", async () => {
  const current = newEmail();
  const pending = newEmail();
  const session = await signIn(current);

  await changeEmail(session, current, pending);

  expect(sentNotices).toEqual([
    expect.objectContaining({ to: current, newEmail: pending }),
  ]);
});

test("a wrong code from the pending email address leaves the email address as it was, and tells no one", async () => {
  const current = newEmail();
  const pending = newEmail();
  const session = await signIn(current);

  await sendCurrentCode(session);
  await requestEmailChange(session, pending, lastCodeTo(current));
  const wrong = wrongCodeFor(pending);

  expect(await confirmEmailChange(session, pending, wrong)).toEqual({
    error: "wrongCode",
  });
  expect(await sessionEmail(session)).toBe(current);
  expect(sentNotices).toEqual([]);
});

test("every email about the change is in the account's language", async () => {
  const current = newEmail();
  const pending = newEmail();
  const session = await signIn(current, { locale: "pl" });

  await changeEmail(session, current, pending);

  expect([...sentCodes, ...sentNotices]).toEqual([
    expect.objectContaining({ to: current, locale: "pl" }),
    expect.objectContaining({ to: pending, locale: "pl" }),
    expect.objectContaining({ to: current, locale: "pl" }),
  ]);
});

test("asking over HTTP for another code for the current address doesn't replace the one sent", async () => {
  const current = newEmail();
  const pending = newEmail();
  const session = await signIn(current);
  await sendCurrentCode(session);

  const response = await auth.handler(
    new Request(`${ORIGIN}/api/auth/email-otp/send-verification-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN },
      body: JSON.stringify({ email: current, type: "email-verification" }),
    }),
  );

  expect(response.ok).toBe(false);
  expect(
    await requestEmailChange(session, pending, lastCodeTo(current)),
  ).toEqual({});
});

test("an account is emailed at most 10 codes an hour, so a session alone can't keep asking and guessing", async () => {
  const current = newEmail();
  const session = await signIn(current);

  for (let sent = 1; sent <= 10; sent++) {
    expect(await sendCurrentCode(session)).toEqual({ codeSent: true });
  }
  const emailed = sentCodes.length;

  expect(await sendCurrentCode(session)).toEqual({ error: "tooManyCodes" });
  expect(sentCodes).toHaveLength(emailed);
});
