import { SITE_URL } from "@/test/e2e/servers";
import {
  emailedCode,
  enterCode,
  expect,
  openProfile,
  test,
} from "@/test/e2e/test";
import { connectGoogle } from "@/test/users";

test("signs in with a code, then out", async ({ page, isMobile, newEmail }) => {
  const email = newEmail();
  await page.goto("/en");
  if (isMobile) {
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: "Sign in" }).click();
  } else {
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Sign in" }).click();
  }

  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  // The last digit submits it
  await enterCode(page, await emailedCode(email));

  // On a phone, settings open again, as sign-in was opened from them
  if (isMobile) {
    await expect(page.getByRole("button", { name: email })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Sign out" })
      .click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  } else {
    const avatar = page.getByRole("button", { name: "Account menu" });
    await avatar.click();
    await expect(page.getByRole("menuitem", { name: email })).toBeVisible();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    // Its initial goes once the page has rendered again, signed out
    await expect(avatar).toHaveText("");
    await avatar.click();
    await expect(page.getByRole("menuitem", { name: "Sign in" })).toBeVisible();
  }
});

test("keeps the sign-in form when the connection drops", async ({
  page,
  context,
  newEmail,
}) => {
  const email = newEmail();
  await page.goto("/en/sign-in");
  const field = page.getByRole("textbox", { name: "Email" });
  const sendCode = page.getByRole("button", { name: "Send code" });
  await field.fill(email);

  await context.setOffline(true);
  await sendCode.click();
  await expect(
    page.getByText("Something went wrong. Try again."),
  ).toBeVisible();
  await expect(field).toHaveValue(email);

  // Trying again works once it's back
  await context.setOffline(false);
  await sendCode.click();
  await expect(page.getByRole("textbox", { name: "Code" })).toBeVisible();
});

test("saves a new first name", async ({ page, isMobile, account }) => {
  await page.goto("/en");
  const profile = await openProfile(page, isMobile);
  await expect(profile.getByRole("button", { name: account })).toBeVisible();

  const firstName = profile.getByRole("textbox", { name: "First name" });
  await firstName.fill("Jadwiga");
  await firstName.press("Enter");

  // The rest of the page shows it without a reload
  if (isMobile) {
    // The profile's row, in the list of settings. The list is hidden while the profile's screen covers it
    await profile.getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("button", { name: "Jadwiga" })).toBeVisible();
  } else {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("menu")).toContainText("Jadwiga");
  }

  await page.goto("/en");
  await openProfile(page, isMobile);
  await expect(firstName).toHaveValue("Jadwiga");
});

test("checks a handle while typing, and saves a free one", async ({
  page,
  isMobile,
  account,
}) => {
  await page.goto("/en");
  const profile = await openProfile(page, isMobile);
  await expect(profile.getByRole("button", { name: account })).toBeVisible();

  const handle = profile.getByRole("textbox", { name: "Handle" });
  await handle.fill("admin");
  await expect(profile.getByText("This handle isn't available.")).toBeVisible();

  const free = `free_${Date.now()}`;
  await handle.fill(free);
  await expect(profile.getByText("This handle isn't available.")).toBeHidden();
  const saved = page.waitForResponse("**/api/auth/update-user");
  await handle.press("Enter");
  await saved;

  await page.reload();
  await expect(handle).toHaveValue(free);
});

test("changes the email address with a code from each", async ({
  page,
  isMobile,
  account,
  newEmail,
}) => {
  const next = newEmail();
  await page.goto("/en");
  const profile = await openProfile(page, isMobile);
  await profile.getByRole("button", { name: account }).click();

  await page.getByRole("textbox", { name: "New email address" }).fill(next);
  await page.getByRole("button", { name: "Email me a code" }).click();

  // The first email to it was the sign-in code
  await enterCode(page, await emailedCode(account, 1));
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(
    page.getByText(`Now enter the code we sent to ${next}`),
  ).toBeVisible();
  await enterCode(page, await emailedCode(next));
  await page.getByRole("button", { name: "Change email address" }).click();

  await expect(profile.getByRole("button", { name: next })).toBeVisible();
  await page.reload();
  await expect(profile.getByRole("button", { name: next })).toBeVisible();
});

test("disconnects Google after asking", async ({ page, account }) => {
  await connectGoogle(account);
  await page.goto("/en?settings=sign-in-methods");
  await page.getByRole("button", { name: "Disconnect" }).click();

  const question = page.getByRole("alertdialog", {
    name: "Disconnect Google?",
  });
  await expect(question).toContainText(account);
  await question.getByRole("button", { name: "Disconnect" }).click();

  await expect(question).toBeHidden();
  await expect(page.getByRole("button", { name: "Google" })).toContainText(
    "Connect",
  );
});

test("says when an address was sent too many sign-in codes", async ({
  page,
  newEmail,
}) => {
  const email = newEmail();
  // From an IP each, as Better Auth's own limit stops one after 5
  for (let sent = 1; sent <= 10; sent++) {
    const [a, b] = crypto.getRandomValues(new Uint8Array(2));
    const response = await page.request.post(
      "/api/auth/email-otp/send-verification-otp",
      {
        data: { email, type: "sign-in" },
        headers: { Origin: SITE_URL, "X-Forwarded-For": `198.19.${a}.${b}` },
      },
    );
    expect(response.ok()).toBe(true);
  }

  await page.goto("/en/sign-in");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(
    page.getByText("Too many codes. Try again later."),
  ).toBeVisible();
});
