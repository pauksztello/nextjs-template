import { cacheTag } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/server/auth";

/**
 * The tag on the cached signed-in user. A Server Action that changes the user calls `updateTag` with it, not `refresh()`,
 * which keeps cached data. Without it, pages prefetched before the change keep showing the old user, and development
 * serves the old one to the next page load too: it keeps a private cache's result for the same cookies and headers
 * (node_modules/next/dist/docs/app/api-reference/functions/refresh.md, ../directives/use-cache-private.md)
 */
export const CURRENT_USER_TAG = "current-user";

/**
 * The signed-in user, or `null`. Render callers inside `<Suspense>`.
 * Cached in the browser only, so prefetches wait for the session instead of cutting it off.
 * DOCS: node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md
 */
export async function getCurrentUser() {
  "use cache: private";
  cacheTag(CURRENT_USER_TAG);

  const session = await auth.api.getSession({ headers: await headers() });

  return session?.user ?? null;
}
