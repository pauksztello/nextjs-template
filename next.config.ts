import type { NextConfig } from "next";
import { createPublicEnv, validateEnv } from "./src/server/env";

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

export default nextConfig;
