import {
  emailedCode,
  enterCode,
  expect,
  openProfile,
  test,
} from "@/test/e2e/test";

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
  // Saved by a Server Action, which a phone doesn't confirm with a toast
  const saved = page.waitForResponse(
    (response) => "next-action" in response.request().headers(),
  );
  await firstName.press("Enter");
  await saved;

  await page.reload();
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
  const saved = page.waitForResponse(
    (response) => "next-action" in response.request().headers(),
  );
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
