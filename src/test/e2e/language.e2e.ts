import type { Page } from "@playwright/test";
import { expect, openSettings, test } from "@/test/e2e/test";

/** Marks the page, so a full page load, which the switch shouldn't need, can be told apart */
const mark = (page: Page) =>
  page.evaluate(() => Object.assign(window, { marked: true }));
const isMarked = (page: Page) => page.evaluate(() => "marked" in window);

// The header has the link on every screen size only on sign-in
test("switches the language in the header, keeping the query", async ({
  page,
}) => {
  const html = page.locator("html");
  await page.goto("/en/sign-in?next=/legal/privacy");
  await mark(page);

  await page.getByRole("link", { name: "Polski" }).click();
  await expect(page).toHaveURL("/pl/sign-in?next=%2Flegal%2Fprivacy");
  await expect(html).toHaveAttribute("lang", "pl");

  await page.goBack();
  await expect(html).toHaveAttribute("lang", "en");
  await expect(page.getByRole("link", { name: "Polski" })).toBeVisible();
  expect(await isMarked(page)).toBe(true);
});

test("switches the language in settings, which stay open", async ({
  page,
  isMobile,
}) => {
  await page.goto("/en");
  await openSettings(page, isMobile);
  await page
    .getByRole(isMobile ? "button" : "tab", {
      name: isMobile ? "Language" : "Appearance",
    })
    .click();
  await mark(page);
  await page.getByRole("button", { name: "Polski" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  await expect(
    page.getByRole("button", { name: "Polski", exact: true }),
  ).toHaveAttribute("aria-current", "true");

  // Closing doesn't bring the old language back
  if (isMobile) await page.getByRole("button", { name: "Wstecz" }).click();
  await page.getByRole("button", { name: "Zamknij" }).click();
  await expect(page).toHaveURL("/pl");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Już wkrótce.")).toBeVisible();
  expect(await isMarked(page)).toBe(true);
});

// Next keeps the other language's page, where c15t has stopped and knows the choice as it was before
test("keeps cookie consent working through language switches", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "This header has the link only on larger screens");
  await page.route(/googletagmanager|google-analytics/, (route) =>
    route.fulfill({ contentType: "text/javascript", body: "" }),
  );
  const switchTo = (language: string) =>
    page.getByRole("link", { name: language }).click();
  const measurement = page.getByRole("dialog").getByRole("switch").last();

  // Not answered: the banner is back, and works
  await page.goto("/en");
  await expect(page.getByRole("button", { name: "Accept" })).toBeVisible();
  await switchTo("Polski");
  await expect(page.getByRole("button", { name: "Akceptuj" })).toBeVisible();
  await page.goBack();
  await page.getByRole("button", { name: "Accept" }).click();

  // Accepted: no banner. The link to the settings shows once c15t has started
  await switchTo("Polski");
  await page.getByRole("button", { name: "Ustawienia prywatności" }).click();
  await expect(measurement).toBeChecked();
  await expect(page.getByRole("button", { name: "Akceptuj" })).toBeHidden();

  // Withdrawn: it stays so
  await measurement.click();
  await expect(measurement).not.toBeChecked();
  await page.keyboard.press("Escape");
  await switchTo("English");
  await page.getByRole("button", { name: "Privacy settings" }).click();
  await expect(measurement).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Accept" })).toBeHidden();
});
