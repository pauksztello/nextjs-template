import { afterEach, expect, test } from "bun:test";
import { auth } from "@/server/auth";
import { signIn } from "@/test/sign-in";
import { deleteUsers } from "@/test/users";

// What Better Auth answers over HTTP, where anyone can ask. Our Server Actions call `auth.api`, which these
// refusals don't touch (docs/adr/0007-a-code-gates-sensitive-settings-actions.md)

const ORIGIN = "http://localhost:3000";

// Each test signs in as its own account, deleted afterwards with everything that hangs off it
const emails: string[] = [];
function newEmail() {
  const email = `http-paths-test-${crypto.randomUUID()}@example.com`;
  emails.push(email);
  return email;
}
afterEach(() => deleteUsers(emails.splice(0)));

/** A request to Better Auth as a browser would send it, signed in when `session` is given */
function request(path: string, body?: object, session?: Headers) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Origin: ORIGIN,
        Cookie: session?.get("cookie") ?? "",
      },
      body: body && JSON.stringify(body),
    }),
  );
}

test("a session can't list its account's sessions, with their tokens, over HTTP", async () => {
  const session = await signIn(newEmail());

  expect((await request("/list-sessions", undefined, session)).status).toBe(
    404,
  );
});

test("a session can't disconnect a sign-in method over HTTP", async () => {
  const session = await signIn(newEmail());

  const response = await request(
    "/unlink-account",
    { providerId: "google" },
    session,
  );
  expect(response.status).toBe(404);
});

test("a code for a settings action can't be used up over HTTP", async () => {
  const email = newEmail();
  await signIn(email);
  const otp = await auth.api.createVerificationOTP({
    body: { email, type: "email-verification" },
  });

  const response = await request("/email-otp/verify-email", { email, otp });
  expect(response.status).toBe(404);
});

test("only a sign-in code can be checked over HTTP", async () => {
  const email = newEmail();
  await signIn(email);

  const settingsCode = await auth.api.createVerificationOTP({
    body: { email, type: "email-verification" },
  });
  const refused = await request("/email-otp/check-verification-otp", {
    email,
    type: "email-verification",
    otp: settingsCode,
  });
  expect(refused.ok).toBe(false);

  const signInCode = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });
  const checked = await request("/email-otp/check-verification-otp", {
    email,
    type: "sign-in",
    otp: signInCode,
  });
  expect(checked.ok).toBe(true);
});
