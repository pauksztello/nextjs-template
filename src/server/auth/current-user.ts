import { headers } from "next/headers";
import { auth } from "@/server/auth";

/**
 * The signed-in user, or `null`. Render callers inside `<Suspense>`.
 * Cached in the browser only, so prefetches wait for the session instead of cutting it off.
 * DOCS: node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md
 */
export async function getCurrentUser() {
  "use cache: private";

  const session = await auth.api.getSession({ headers: await headers() });

  return session?.user ?? null;
}
