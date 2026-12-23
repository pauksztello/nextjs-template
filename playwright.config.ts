import { defineConfig, devices } from "@playwright/test";
import { INBOX_URL, SITE_URL } from "@/test/e2e/servers";

// Set by next.config.ts in the app. The tests need it to delete their accounts
process.env.NEXT_PUBLIC_ORIGIN = SITE_URL;

/**
 * Browser tests, in src/test/e2e/, against a production build: `next dev` prefetches no links, so moving between
 * pages works differently there. Uses the local Postgres and Redis, and a fake inbox in place of Resend
 */
export default defineConfig({
  testDir: "src/test/e2e",
  // Not `.test.ts` or `.spec.ts`, which `bun test` would run too
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  outputDir: ".playwright/results",
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: ".playwright/report" }],
  ],
  use: {
    baseURL: SITE_URL,
    // Cache Components keeps pages you left in the document, hidden
    locateOnlyVisible: true,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "phone", use: devices["iPhone 17"] },
  ],
  webServer: [
    {
      name: "Inbox",
      command: "bun src/test/e2e/inbox-server.ts",
      url: INBOX_URL,
    },
    {
      name: "Site",
      command: `bun run build && bun next start -p ${new URL(SITE_URL).port}`,
      url: SITE_URL,
      timeout: 5 * 60 * 1000,
      // These win over .env.local
      env: {
        // The build's own address, as NEXT_PUBLIC_ORIGIN comes from it
        NGROK_URL: SITE_URL,
        // The Resend package sends here instead of to Resend. The key is fake too, so no real email can go out
        RESEND_BASE_URL: INBOX_URL,
        RESEND_API_KEY: "re_test",
        // Shows the Google sign-in method. No test goes to Google, so any client will do
        GOOGLE_CLIENT_ID: "test.apps.googleusercontent.com",
        GOOGLE_CLIENT_SECRET: "test",
        EXPOSE_TESTING_API: "1",
      },
    },
  ],
});
