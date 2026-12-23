import { SITE_URL } from "@/test/e2e/servers";
import { expect, test } from "@/test/e2e/test";

// `<meta>` tags are never visible
test.use({ locateOnlyVisible: false });

// The image is set once, for every page, while the title is each page's own
test("previews a shared link in the page's language", async ({
  page,
  request,
}) => {
  await page.goto("/pl/legal/privacy");

  const preview = (property: string) =>
    page.locator(`meta[property="og:${property}"]`);
  await expect(preview("title")).toHaveAttribute(
    "content",
    "Polityka prywatności",
  );
  await expect(preview("locale")).toHaveAttribute("content", "pl_PL");
  await expect(preview("image")).toHaveAttribute(
    "content",
    new RegExp(`^${SITE_URL}/pl/opengraph-image`),
  );

  const image = await request.get(
    (await preview("image").getAttribute("content")) ?? "",
  );
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toBe("image/png");
});
