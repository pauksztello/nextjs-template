import { withConsentManifest } from "c15t/next/build";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { createPublicEnv, validateEnv } from "@/server/env";

const publicEnv = createPublicEnv(validateEnv());

const nextConfig: NextConfig = {
  env: publicEnv,
  allowedDevOrigins: [new URL(publicEnv.NEXT_PUBLIC_ORIGIN).hostname],
  // TODO: Remove when resolved. Turbopack can't bundle it once a Server Component imports it: https://github.com/c15t/c15t/issues/1763
  serverExternalPackages: ["@c15t/backend"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            // `frame-ancestors`: loosen it if other sites should be able to embed this one
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            // Use `(self)` instead of `()` for a feature the site needs
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Glyphs are SVG, which opened on its own is a page: nothing in it may run or load.
        // Here, not in the route, because for the same key the last matching entry wins
        source: "/avatars/glyphs/:file",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
          },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  typedRoutes: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  logging: { browserToTerminal: true },
  experimental: {
    inlineCss: true,
    // For the browser tests' `instant()`. Never on a deployment: src/server/env.ts refuses it there
    exposeTestingApiInProductionBuild: process.env.EXPOSE_TESTING_API === "1",
  },
};

const withNextIntl = createNextIntlPlugin();
export default withConsentManifest(withNextIntl(nextConfig));
