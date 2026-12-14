import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Skips API routes (including Better Auth), Next.js internals and files with an extension
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
