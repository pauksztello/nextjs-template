import { INBOX_URL } from "@/test/e2e/servers";

// Stands in for Resend's API: keeps the emails the site sends, for the tests to read. Started by playwright.config.ts

const emails: { to: string; html: string }[] = [];

Bun.serve({
  port: new URL(INBOX_URL).port,
  routes: {
    "/": new Response("The fake inbox is running"),
    "/emails": {
      POST: async (request) => {
        emails.push(await request.json());
        return Response.json({ id: crypto.randomUUID() });
      },
      /** The emails to `?to=`, oldest first */
      GET: (request) => {
        const to = new URL(request.url).searchParams.get("to");
        return Response.json(emails.filter((email) => email.to === to));
      },
    },
  },
});
