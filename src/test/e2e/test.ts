import {
  type APIRequestContext,
  test as base,
  expect,
  type Page,
} from "@playwright/test";
import { INBOX_URL, SITE_URL } from "@/test/e2e/servers";
import { deleteUsers } from "@/test/users";

type Fixtures = {
  /** Makes up an email address. Its account, if the test makes one, is deleted afterwards */
  newEmail: () => string;
  /** The email address of a new account the page is signed in to, with no page open yet */
  account: string;
};

export const test = base.extend<Fixtures>({
  // Better Auth lets an IP ask for 5 codes a minute, so each test gets its own
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the fixtures a function needs from this pattern
  extraHTTPHeaders: async ({}, use) => {
    const [a, b] = crypto.getRandomValues(new Uint8Array(2));
    await use({ "X-Forwarded-For": `198.18.${a}.${b}` });
  },

  // biome-ignore lint/correctness/noEmptyPattern: as above
  newEmail: async ({}, use) => {
    const emails: string[] = [];
    await use(() => {
      const email = `${crypto.randomUUID()}@e2e.test`;
      emails.push(email);
      return email;
    });
    await deleteUsers(emails);
  },

  // Over HTTP, as only the sign-in test is about the form. The cookie it gets is the page's too
  account: async ({ page, newEmail }, use) => {
    const email = newEmail();
    await signIn(page.request, email);
    await use(email);
  },
});

/** Signs in over HTTP, with the code in the email at `index`: 1 for an account that was sent one before */
export async function signIn(
  request: APIRequestContext,
  email: string,
  index = 0,
) {
  const post = async (path: string, data: object) => {
    const response = await request.post(`/api/auth${path}`, {
      data,
      headers: { Origin: SITE_URL },
    });
    expect(response.ok(), await response.text()).toBe(true);
  };
  await post("/email-otp/send-verification-otp", { email, type: "sign-in" });
  const otp = await emailedCode(email, index);
  await post("/sign-in/email-otp", { email, otp });
}

/** The code in an email to this address, once it arrives: the first one, or the one at `index` */
export async function emailedCode(to: string, index = 0) {
  let code = "";
  await expect
    .poll(
      async () => {
        const response = await fetch(`${INBOX_URL}/emails?to=${to}`);
        const emails: { html: string }[] = await response.json();
        code = emails[index]?.html.match(/>(\d{6})</)?.[1] ?? "";
        return code;
      },
      { message: `a code emailed to ${to}` },
    )
    .not.toBe("");
  return code;
}

/** Types a code into the code field, a box per digit */
export const enterCode = async (page: Page, code: string) =>
  page.getByRole("textbox", { name: "Code" }).pressSequentially(code);

/** Opens settings from the header: the avatar on a phone, its menu on larger screens */
export async function openSettings(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByRole("button", { name: "Settings", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  }
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
}

/** Opens the profile and returns it: on a phone a screen, behind the row with the handle. On larger screens settings open with it */
export async function openProfile(page: Page, isMobile: boolean) {
  await openSettings(page, isMobile);
  if (isMobile) await page.getByRole("button", { name: "@" }).click();
  // Within it, as on a phone the list of settings still counts as visible until the screen has slid in over it
  const profile = page.getByRole("region", { name: "Profile" });
  await expect(profile).toBeVisible();
  return profile;
}

export { expect };
