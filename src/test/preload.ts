import { mock } from "bun:test";

// Runs before every test file (bunfig.toml). Tests use the local Postgres and Redis from `bun db:up`,
// and fake only what's outside this machine or outside a request Next is serving.

// Set by next.config.ts in the app
process.env.NEXT_PUBLIC_ORIGIN = "http://localhost:3000";
// Google is faked (src/test/google.ts), so any client will do, and .env.local needn't have one
process.env.GOOGLE_CLIENT_ID = "test.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "test";

// `revalidateTag()` needs a request Next is serving, and there's no Next cache here to drop anything from
const nextCache = await import("next/cache");
mock.module("next/cache", () => ({ ...nextCache, revalidateTag: () => {} }));

// `after()` needs a request Next is serving too. Here background work just runs
const nextServer = await import("next/server");
mock.module("next/server", () => ({
  ...nextServer,
  after: (task: Promise<unknown> | (() => unknown)) => {
    if (typeof task === "function") task();
  },
}));

/** Files "stored" in the fake Vercel Blob, by URL */
const blobs = new Map<string, Blob>();

// Photos go to Vercel Blob, which tests mustn't write to
mock.module("@vercel/blob", () => ({
  put: async (pathname: string, body: Buffer, { contentType = "" } = {}) => {
    const url = `https://blob.test/${pathname}-${crypto.randomUUID()}`;
    blobs.set(url, new Blob([new Uint8Array(body)], { type: contentType }));
    return { url, pathname, contentType };
  },
  list: async ({ prefix = "" } = {}) => ({
    blobs: [...blobs.keys()]
      .filter((url) => url.startsWith(`https://blob.test/${prefix}`))
      .map((url) => ({ url })),
  }),
  del: async (urls: string | string[]) => {
    for (const url of [urls].flat()) blobs.delete(url);
  },
}));
