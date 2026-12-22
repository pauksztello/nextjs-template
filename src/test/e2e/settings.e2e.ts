import { expect, openSettings, test } from "@/test/e2e/test";

test("goes back through settings", async ({ page, isMobile, account }) => {
  const settings = page.getByRole("dialog", { name: "Settings" });
  const appearance = page.getByRole("heading", { name: "Appearance" });
  await page.goto("/en");
  await openSettings(page, isMobile);

  if (isMobile) {
    // Each screen is a step in the history, so the browser's Back and the screen's own do the same
    const row = page.getByRole("button", { name: "Appearance" });
    const list = page.getByRole("button", { name: account });
    await row.click();
    await expect(appearance).toBeVisible();
    await page.goBack();
    await expect(appearance).toBeHidden();
    await expect(list).toBeInViewport();

    await row.click();
    await expect(appearance).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(appearance).toBeHidden();
    await expect(list).toBeInViewport();
  } else {
    // Tabs aren't steps, so one Back closes settings from any of them
    await page.getByRole("tab", { name: "Appearance" }).click();
    await expect(appearance).toBeVisible();
  }

  await page.goBack();
  await expect(settings).toBeHidden();
  await expect(page).toHaveURL("/en");
});

test("keeps the language and theme", async ({ page, isMobile }) => {
  const html = page.locator("html");
  await page.goto("/en");
  await openSettings(page, isMobile);

  const open = (name: string) =>
    page.getByRole(isMobile ? "button" : "tab", { name }).click();
  await open("Appearance");
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(html).toHaveClass(/\bdark\b/);
  if (isMobile) {
    await page.getByRole("button", { name: "Back" }).click();
    await open("Language");
  }
  await page.getByRole("button", { name: "Polski" }).click();
  await expect(html).toHaveAttribute("lang", "pl");

  // Both are remembered, also on an address without a language
  await page.goto("/");
  await expect(page).toHaveURL("/pl");
  await expect(page.getByText("Już wkrótce.")).toBeVisible();
  await expect(html).toHaveClass(/\bdark\b/);
});
