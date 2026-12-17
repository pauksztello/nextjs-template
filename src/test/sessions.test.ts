import { afterEach, expect, setSystemTime, test } from "bun:test";
import { auth } from "@/server/auth";
import {
  listSessions,
  signOutOtherSessions,
  signOutSession,
} from "@/server/auth/sessions";
import { deleteUsers } from "@/test/users";

const ORIGIN = "http://localhost:3000";
const MAC_CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Each test signs in as its own account, deleted afterwards with everything that hangs off it
const emails: string[] = [];
function newEmail() {
  const email = `sessions-test-${crypto.randomUUID()}@example.com`;
  emails.push(email);
  return email;
}
afterEach(() => deleteUsers(emails.splice(0)));

/** Signs in with an email code the way the sign-in form does, from a browser sending `headers`. Returns its cookie */
async function signIn(email: string, headers: Record<string, string> = {}) {
  const otp = await auth.api.createVerificationOTP({
    body: { email, type: "sign-in" },
  });
  const response = await auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/email-otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: ORIGIN,
        "User-Agent": MAC_CHROME,
        ...headers,
      },
      body: JSON.stringify({ email, otp }),
    }),
  );
  if (!response.ok) throw new Error(`Sign-in failed: ${response.status}`);
  const cookie = response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
  return new Headers({ cookie });
}

test("a session remembers the city and country it signed in from, by Vercel's headers", async () => {
  const session = await signIn(newEmail(), {
    "x-vercel-ip-city": "Krak%C3%B3w",
    "x-vercel-ip-country": "PL",
  });

  expect(await listSessions(session)).toEqual([
    expect.objectContaining({
      current: true,
      browser: "Chrome",
      system: "macOS",
      city: "Kraków",
      country: "PL",
    }),
  ]);
});

test("off Vercel, a session's location is unknown", async () => {
  const session = await signIn(newEmail());

  expect(await listSessions(session)).toEqual([
    expect.objectContaining({ city: null, country: null }),
  ]);
});

test("the list never carries a session's token", async () => {
  const session = await signIn(newEmail());

  const [listed] = (await listSessions(session)) ?? [];
  expect(listed).not.toHaveProperty("token");
});

test("signing out another session ends it, and leaves this one signed in", async () => {
  const email = newEmail();
  const laptop = await signIn(email);
  const phone = await signIn(email);
  const phoneId = (await listSessions(phone))?.find((s) => s.current)?.id ?? "";

  expect(await signOutSession(laptop, phoneId)).toBe(true);

  expect(await listSessions(phone)).toBeNull();
  expect(await listSessions(laptop)).toHaveLength(1);
});

test("this session can't be signed out from its own list", async () => {
  const laptop = await signIn(newEmail());
  const laptopId = (await listSessions(laptop))?.[0]?.id ?? "";

  expect(await signOutSession(laptop, laptopId)).toBe(false);
  expect(await listSessions(laptop)).toHaveLength(1);
});

test("one account can't sign out another's session", async () => {
  const mine = await signIn(newEmail());
  const theirs = await signIn(newEmail());
  const theirId = (await listSessions(theirs))?.[0]?.id ?? "";

  await signOutSession(mine, theirId);
  expect(await listSessions(theirs)).toHaveLength(1);
});

test("signing out other sessions leaves only this one", async () => {
  const email = newEmail();
  const laptop = await signIn(email);
  const phone = await signIn(email);
  const tablet = await signIn(email);

  await signOutOtherSessions(laptop);

  expect(await listSessions(laptop)).toHaveLength(1);
  expect(await listSessions(phone)).toBeNull();
  expect(await listSessions(tablet)).toBeNull();
});

test("sessions signed in more than a day ago still list and sign out", async () => {
  const email = newEmail();
  const laptop = await signIn(email);
  const phone = await signIn(email);
  // Better Auth's own list wants a session from the last day, which most aren't
  setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);
  try {
    const listed = await listSessions(laptop);
    expect(listed).toHaveLength(2);

    const phoneId = listed?.find((s) => !s.current)?.id ?? "";
    expect(await signOutSession(laptop, phoneId)).toBe(true);
    expect(await listSessions(phone)).toBeNull();
  } finally {
    setSystemTime();
  }
});

test("signing out a session that already ended counts as done", async () => {
  const email = newEmail();
  const laptop = await signIn(email);
  const phone = await signIn(email);
  const phoneId = (await listSessions(phone))?.find((s) => s.current)?.id ?? "";
  await signOutOtherSessions(laptop);

  expect(await signOutSession(laptop, phoneId)).toBe(true);
});
