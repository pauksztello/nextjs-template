import { afterEach, expect, test } from "bun:test";
import { APIError } from "better-auth/api";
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

const sessionUser = async (session: Headers) =>
  (await auth.api.getSession({ headers: session }))?.user;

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

test("a code can't be checked over HTTP", async () => {
  const email = newEmail();
  const otp = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });

  const response = await request("/email-otp/check-verification-otp", {
    email,
    type: "sign-in",
    otp,
  });
  expect(response.status).toBe(404);
});

test.each([
  "/delete-user",
  "/email-otp/change-email",
  "/email-otp/reset-password",
  "/get-access-token",
  "/revoke-sessions",
])(
  "%s, which nothing here calls over HTTP, is closed to a session",
  async (path) => {
    const session = await signIn(newEmail());

    expect((await request(path, {}, session)).status).toBe(404);
    expect(await sessionUser(session)).toBeDefined();
  },
);

test("anyone can ask whether a handle is free, and a reserved one is refused", async () => {
  const check = (username: string) =>
    request("/is-username-available", { username });
  const session = await signIn(newEmail());
  const taken = (await sessionUser(session))?.username ?? "";

  expect(await (await check(taken)).json()).toEqual({ available: false });
  expect(await (await check(`free_${Date.now()}`)).json()).toEqual({
    available: true,
  });
  expect(await (await check("admin")).json()).toMatchObject({
    code: "INVALID_USERNAME",
  });
});

test("over HTTP a session can change its account's language, and nothing else", async () => {
  const session = await signIn(newEmail(), { locale: "en" });
  const before = await sessionUser(session);

  for (const body of [
    { name: "Maria" },
    { lastName: "Kowalska" },
    { username: `new_${Date.now()}` },
    { image: "https://example.com/any.png" },
    { locale: "pl", name: "Maria" },
  ]) {
    expect((await request("/update-user", body, session)).status).toBe(400);
  }
  expect(await sessionUser(session)).toEqual(before);

  const saved = await request("/update-user", { locale: "pl" }, session);
  expect(saved.status).toBe(200);
  expect(await sessionUser(session)).toMatchObject({ locale: "pl" });
});

test("our own server saves names, trimmed, and a handle", async () => {
  const session = await signIn(newEmail());
  const username = `new_${Date.now()}`;

  await auth.api.updateUser({
    body: { name: "  Maria ", lastName: "Kowalska", username },
    headers: session,
  });
  expect(await sessionUser(session)).toMatchObject({
    name: "Maria",
    lastName: "Kowalska",
    username,
  });

  // A last name is optional
  await auth.api.updateUser({ body: { lastName: "" }, headers: session });
  expect(await sessionUser(session)).toMatchObject({ lastName: "" });
});

test("our own server can't save an invalid name or handle, or someone else's handle", async () => {
  const other = await sessionUser(await signIn(newEmail()));
  const session = await signIn(newEmail(), { locale: "en" });
  const before = await sessionUser(session);

  for (const body of [
    { name: "   " },
    { name: "x".repeat(101) },
    { lastName: "x".repeat(101) },
    { username: "admin" },
    { username: other?.username },
  ]) {
    await expect(
      auth.api.updateUser({ body, headers: session }),
    ).rejects.toBeInstanceOf(APIError);
  }
  expect(await sessionUser(session)).toEqual(before);
});

test("our own server can still change a name and an avatar", async () => {
  const session = await signIn(newEmail());

  await auth.api.updateUser({
    body: { name: "Maria", image: "/avatars/glyphs/abc.svg" },
    headers: session,
  });

  expect(await sessionUser(session)).toMatchObject({
    name: "Maria",
    image: "/avatars/glyphs/abc.svg",
  });
});

test("signing up takes an email address, a code and a language, and refuses anything else without using up the code", async () => {
  const email = newEmail();
  const otp = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });

  const refused = await request("/sign-in/email-otp", {
    email,
    otp,
    name: "n".repeat(50_000),
    image: "https://example.com/any.png",
  });
  expect(refused.status).toBe(400);

  const signedUp = await request("/sign-in/email-otp", {
    email,
    otp,
    locale: "pl",
  });
  expect(signedUp.ok).toBe(true);
});
