import { afterEach, expect, test } from "bun:test";
import type { Locale } from "next-intl";
import { GET } from "@/app/api/signed-in/route";
import { EMAIL_SPELLING_TAKEN } from "@/lib/canonical-email";
import { glyphUrl } from "@/lib/glyph";
import { auth } from "@/server/auth";
import { sessionUser, signInWithGoogle } from "@/test/google";
import { signIn } from "@/test/sign-in";
import { deleteUsers } from "@/test/users";

// Each test signs in as its own Google account, deleted afterwards with everything that hangs off it
const emails: string[] = [];
function newEmail() {
  const email = `google-test-${crypto.randomUUID()}@example.com`;
  emails.push(email);
  return email;
}
afterEach(() => deleteUsers(emails.splice(0)));

/** An account made by signing in with an email code: verified, with no Google */
async function createEmailCodeUser(email: string, locale: Locale) {
  const user = await sessionUser(
    (await signIn(email, { locale })).get("cookie") ?? "",
  );
  if (!user) throw new Error(`No account for ${email}`);
  return user;
}

test("a new Google user gets an account named from Google, in the page's language", async () => {
  const email = newEmail();

  const { cookie } = await signInWithGoogle(
    {
      sub: crypto.randomUUID(),
      email,
      given_name: "Maria",
      family_name: "Kowalska",
    },
    { locale: "pl" },
  );

  expect(await sessionUser(cookie)).toMatchObject({
    email,
    name: "Maria",
    lastName: "Kowalska",
    locale: "pl",
    username: expect.any(String),
  });
});

test("a new Google user starts with no avatar, not Google's picture", async () => {
  const { cookie } = await signInWithGoogle({
    sub: crypto.randomUUID(),
    email: newEmail(),
    picture: "https://lh3.googleusercontent.com/a/fake-picture=s96-c",
  });

  expect(await sessionUser(cookie)).toMatchObject({ image: null });
});

test("Google with the email of an email-code account signs in to that account, keeping its avatar", async () => {
  const email = newEmail();
  const existing = await createEmailCodeUser(email, "en");
  const { internalAdapter } = await auth.$context;
  await internalAdapter.updateUser(existing.id, { image: glyphUrl("abc") });

  const { cookie } = await signInWithGoogle({
    sub: crypto.randomUUID(),
    email,
    given_name: "Maria",
    picture: "https://lh3.googleusercontent.com/a/fake-picture=s96-c",
  });

  expect(await sessionUser(cookie)).toMatchObject({
    id: existing.id,
    image: glyphUrl("abc"),
  });
});

test("Google with another spelling of an email-code account's Gmail address is refused, making no account", async () => {
  const name = `google.test.${crypto.randomUUID().slice(0, 8)}`;
  const email = `${name}@gmail.com`;
  const respelled = `${name.replaceAll(".", "")}@gmail.com`;
  emails.push(email, respelled);
  await createEmailCodeUser(email, "en");

  const { location, cookie } = await signInWithGoogle(
    { sub: crypto.randomUUID(), email: respelled },
    { locale: "en" },
  );

  expect(location).toContain(`error=${EMAIL_SPELLING_TAKEN}`);
  expect(await sessionUser(cookie)).toBeNull();
  const { internalAdapter } = await auth.$context;
  expect(await internalAdapter.findUserByEmail(respelled)).toBeNull();
});

test("after Google, the next page opens in the account's language, not the page's", async () => {
  const email = newEmail();
  await createEmailCodeUser(email, "pl");

  const { location, cookie } = await signInWithGoogle(
    { sub: crypto.randomUUID(), email },
    { locale: "en", next: "/about" },
  );
  const landing = await GET(
    new Request(new URL(location ?? "", "http://localhost:3000"), {
      headers: { Cookie: cookie },
    }),
  );

  expect(landing.headers.get("Location")).toBe("/pl/about");
});

test("backing out at Google returns to the sign-in page it started on, saying why", async () => {
  const { location, cookie } = await signInWithGoogle(
    { sub: crypto.randomUUID(), email: newEmail() },
    { locale: "pl", next: "/about", cancel: true },
  );

  expect(location).toBe("/pl/sign-in?next=%2Fabout&error=access_denied");
  expect(await sessionUser(cookie)).toBeNull();
});
