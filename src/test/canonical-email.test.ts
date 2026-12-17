import { afterEach, expect, test } from "bun:test";
import { canonicalEmail, EMAIL_SPELLING_TAKEN } from "@/lib/canonical-email";
import { auth } from "@/server/auth";
import { signIn, signInResponse } from "@/test/sign-in";
import { deleteUsers } from "@/test/users";

test("Gmail addresses lose dots and a +tag, and googlemail.com becomes gmail.com", () => {
  expect(canonicalEmail("J.Doe@Gmail.com")).toBe("jdoe@gmail.com");
  expect(canonicalEmail("jdoe+news@gmail.com")).toBe("jdoe@gmail.com");
  expect(canonicalEmail("j.d.o.e+a+b@googlemail.com")).toBe("jdoe@gmail.com");
});

test("other domains keep dots and +, only lowercased", () => {
  expect(canonicalEmail("J.Doe+x@Example.com")).toBe("j.doe+x@example.com");
  // Google Workspace: dots there make a different address
  expect(canonicalEmail("j.doe@school.edu")).toBe("j.doe@school.edu");
  expect(canonicalEmail("j.doe@gmail.com.evil.test")).toBe(
    "j.doe@gmail.com.evil.test",
  );
});

// Each test's accounts, deleted afterwards with everything that hangs off them
const emails: string[] = [];
afterEach(() => deleteUsers(emails.splice(0)));

/** A new Gmail address with dots, and the same mailbox spelled without them, with a +tag on googlemail.com */
function gmailSpellings() {
  const name = `canonical.test.${crypto.randomUUID().slice(0, 8)}`;
  const spellings = [
    `${name}@gmail.com`,
    `${name.replaceAll(".", "")}+tag@googlemail.com`,
  ] as const;
  emails.push(...spellings);
  return spellings;
}

test("signing up with an email code is refused when another spelling of the Gmail address has an account", async () => {
  const [first, second] = gmailSpellings();
  await signIn(first);

  const response = await signInResponse(second);

  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: EMAIL_SPELLING_TAKEN });
  const { internalAdapter } = await auth.$context;
  expect(await internalAdapter.findUserByEmail(second)).toBeNull();
});

test("the same Gmail address signs in to its account again", async () => {
  const [first] = gmailSpellings();
  const one = await signIn(first);
  const again = await signIn(first);

  const [a, b] = await Promise.all(
    [one, again].map((headers) => auth.api.getSession({ headers })),
  );
  expect(b?.user.id).toBe(a?.user.id ?? "");
});
