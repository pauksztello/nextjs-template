import { afterEach, expect, mock, test } from "bun:test";

// Emails are faked: each one sent is recorded here instead, so a test can read the code out of it
type SentCode = { to: string; code: string };
const sentCodes: SentCode[] = [];
mock.module("@/server/email/code-email", () => ({
  sendCodeEmail: async (email: SentCode) => {
    sentCodes.push(email);
  },
}));

// Imported after the fake, so they see it
const { auth } = await import("@/server/auth");
const { emailUserCode } = await import("@/server/auth/user-code");
const { signIn } = await import("@/test/sign-in");
const { deleteUsers } = await import("@/test/users");

const ORIGIN = "http://localhost:3000";

// Each test uses its own mailbox, and the account it may get is deleted afterwards
const emails: string[] = [];
function newEmail(domain = "example.com") {
  const email = `signincodes${crypto.randomUUID().replaceAll("-", "")}@${domain}`;
  emails.push(email);
  return email;
}
afterEach(() => {
  sentCodes.length = 0;
  return deleteUsers(emails.splice(0));
});

const post = (path: string, body: object) =>
  auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN },
      body: JSON.stringify(body),
    }),
  );

/** Asks for a sign-in code, as the sign-in form does. Better Auth's limit per IP is off in tests, leaving ours */
const askForCode = async (email: unknown) =>
  (await post("/email-otp/send-verification-otp", { email, type: "sign-in" }))
    .status;

async function askForAllCodes(email: string) {
  for (let sent = 1; sent <= 10; sent++) {
    expect(await askForCode(email)).toBe(200);
  }
}

test("a mailbox is sent at most 10 sign-in codes an hour, and the last one still signs in", async () => {
  const email = newEmail();
  await askForAllCodes(email);

  expect(await askForCode(email)).toBe(429);
  expect(sentCodes).toHaveLength(10);

  const otp = sentCodes.at(-1)?.code;
  expect((await post("/sign-in/email-otp", { email, otp })).status).toBe(200);
});

test("another spelling of a Gmail address doesn't start the count over", async () => {
  const email = newEmail("gmail.com");
  await askForAllCodes(email);

  const [local = ""] = email.split("@");
  const dotted = `${local[0]}.${local.slice(1)}`;
  expect(await askForCode(`${dotted}@gmail.com`)).toBe(429);
  expect(await askForCode(`${local}+tag@googlemail.com`)).toBe(429);
  expect(await askForCode(email.toUpperCase())).toBe(429);
});

test("one mailbox running out of codes doesn't affect another", async () => {
  await askForAllCodes(newEmail());

  expect(await askForCode(newEmail())).toBe(200);
});

test("running out of sign-in codes doesn't stop codes for settings actions", async () => {
  const email = newEmail();
  const session = await auth.api.getSession({ headers: await signIn(email) });
  if (!session) throw new Error("Not signed in");
  await askForAllCodes(email);

  expect(await emailUserCode(session.user, "delete-account")).toEqual({});
});

test("something that isn't an email address is refused", async () => {
  expect(await askForCode("not an email")).toBe(400);
  expect(await askForCode(["a@example.com"])).toBe(400);
  expect(sentCodes).toEqual([]);
});
