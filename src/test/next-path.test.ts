import { expect, test } from "bun:test";
import { nextPath } from "@/lib/next-path";

const origin = "https://app.example";

test.each([
  "/.//evil.com",
  "/..//evil.com",
  "/%2e//evil.com",
  "/a/..//evil.com",
  "/./\\evil.com",
])("nextPath(%p) stays on this site when used as a redirect target", (next) => {
  const path = nextPath(new URLSearchParams({ next }), origin);
  expect(new URL(path, origin).origin).toBe(origin);
});
