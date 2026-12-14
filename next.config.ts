import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { createPublicEnv, validateEnv } from "@/server/env";

const publicEnv = createPublicEnv(validateEnv());

const nextConfig: NextConfig = {
  env: publicEnv,
  allowedDevOrigins: [new URL(publicEnv.NEXT_PUBLIC_ORIGIN).hostname],
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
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
  },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
