import type { Page } from "@playwright/test";
import { SITE_URL } from "@/test/e2e/servers";
import {
  emailedCode,
  enterCode,
  expect,
  openProfile,
  signIn,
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

/**
 * From now on, updates to the page arrive half at a time, a second apart, as on a slow connection. Playwright can only
 * hold back a whole answer. Resolves with a function that waits until half of one is in
 */
async function slowPageUpdates(page: Page) {
  await page.evaluate(() => {
    const realFetch = window.fetch;
    const slowFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await realFetch(input, init);
      const headers = new Headers(init?.headers);
      const updatesPage =
        headers.has("next-action") ||
        (headers.has("rsc") && !headers.has("next-router-prefetch"));
      if (!updatesPage) return response;

      const answer = new Uint8Array(await response.arrayBuffer());
      const half = Math.floor(answer.length / 2);
      const body = new ReadableStream({
        async start(controller) {
          controller.enqueue(answer.slice(0, half));
          document.documentElement.dataset.halfUpdated = "";
          await new Promise((resolve) => setTimeout(resolve, 1000));
          controller.enqueue(answer.slice(half));
          controller.close();
        },
      });
      const { status, url, redirected } = response;
      return Object.defineProperties(
        new Response(body, { status, headers: response.headers }),
        { url: { value: url }, redirected: { value: redirected } },
      );
    };
    Object.assign(window, { fetch: slowFetch });
  });
  return () => page.locator("html[data-half-updated]").waitFor();
}

test("shows a saved name after going back while it loads", async ({
  page,
  isMobile,
  account,
}) => {
  await page.goto("/en");
  const profile = await openProfile(page, isMobile);
  await expect(profile.getByRole("button", { name: account })).toBeVisible();
  const halfUpdated = await slowPageUpdates(page);

  const firstName = profile.getByRole("textbox", { name: "First name" });
  await firstName.fill("Jadwiga");
  await firstName.press("Enter");
  await halfUpdated();
  await page.goBack();

  if (isMobile) {
    await expect(page.getByRole("button", { name: "Jadwiga" })).toBeVisible();
  } else {
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("menu")).toContainText("Jadwiga");
  }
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

test("doesn't call a handle taken while saving it", async ({
  page,
  isMobile,
  account,
}) => {
  await page.goto("/en");
  const profile = await openProfile(page, isMobile);
  await expect(profile.getByRole("button", { name: account })).toBeVisible();
  const halfUpdated = await slowPageUpdates(page);

  const handle = profile.getByRole("textbox", { name: "Handle" });
  await handle.fill(`free_${Date.now()}`);
  await handle.press("Enter");
  await halfUpdated();
  // The account has it by now, but the page doesn't yet. Long enough for the check while typing, had it still run
  await page.waitForTimeout(600);
  // Once, as `toBeHidden` would wait for the message to go
  expect(await handle.isEditable()).toBe(false);
  expect(await profile.getByText("This handle is taken.").isVisible()).toBe(
    false,
  );
  await expect(handle).toBeEditable();
});

test("puts the saved handle back when the server refuses a new one", async ({
  page,
  isMobile,
  account,
}) => {
  await page.goto("/en");
  const profile = await openProfile(page, isMobile);
  await expect(profile.getByRole("button", { name: account })).toBeVisible();

  const handle = profile.getByRole("textbox", { name: "Handle" });
  const saved = await handle.inputValue();
  await handle.fill("admin");
  // Before the check while typing can say so
  await handle.press("Enter");

  await expect(
    profile.getByText("@admin wasn't saved. This handle isn't available."),
  ).toBeVisible();
  await expect(handle).toHaveValue(saved);
});

test("signs out another device", async ({
  page,
  isMobile,
  account,
  playwright,
  baseURL,
  extraHTTPHeaders,
}) => {
  const elsewhere = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders,
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0",
  });
  await signIn(elsewhere, account, 1);
  const isSignedIn = async () =>
    (await (await elsewhere.get("/api/auth/get-session")).json()) !== null;
  expect(await isSignedIn()).toBe(true);

  await page.goto("/en?settings=devices");
  const devices = page.getByRole("region", { name: "Devices" });
  const row = devices.getByRole("button", { name: "Firefox on Windows" });
  await row.click();
  // On a phone a screen, over the list of settings, which has a "Sign out" too
  await page
    .getByRole(isMobile ? "region" : "dialog", { name: "Firefox on Windows" })
    .getByRole("button", { name: "Sign out" })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Sign out" })
    .click();

  // Its window closes and its row goes, and settings stay open, on the list of devices
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(row).toBeHidden();
  await expect(devices.getByRole("button", { name: "Current" })).toBeVisible();
  expect(await isSignedIn()).toBe(false);

  // Nothing of the window is left in the way
  if (isMobile) await devices.getByRole("button", { name: "Back" }).click();
  else await page.keyboard.press("Escape");
  await expect(devices).toBeHidden();
  await elsewhere.dispose();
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
