import { instant } from "@next/playwright";
import { expect, test } from "@/test/e2e/test";

// The account is read from the database, and the page mustn't wait for it
test("shows the page before the account loads", async ({
  page,
  baseURL,
  isMobile,
  account,
}) => {
  const avatar = page.getByRole("button", {
    name: isMobile ? "Settings" : "Account menu",
    exact: true,
  });

  // Holds back what's rendered per request until the end of the callback
  await instant(
    page,
    async () => {
      await page.goto("/en");
      await expect(
        page.getByRole("heading", { name: "Cathoclesia" }),
      ).toBeVisible();
      await expect(
        page.getByRole("banner").getByRole("link", { name: "Cathoclesia" }),
      ).toBeVisible();
      await expect(avatar).toHaveCount(0);
    },
    { baseURL },
  );

  // WebKit reports the end of `instant()` in a way Next doesn't notice, so the page there stays held back
  if (isMobile) await page.reload();
  await expect(avatar).toHaveText(account[0].toUpperCase());
});
