import { userAgentFromString } from "next/server";

/** A session's browser and system, as people call them, either left out when the user agent doesn't say */
export type SessionDevice = { browser?: string; system?: string };

// ua-parser-js's names that people know by another. Its other names are copied from the user agent as the browser
// writes them, "Windows", "Ubuntu", which is already how people say them. Of its fixed ones, only these read oddly
const systemNames: Record<string, string> = {
  "Mac OS": "macOS",
  "Chromium OS": "ChromeOS",
};
const browserNames: Record<string, string> = {
  "Samsung Browser": "Samsung Internet",
  // An app showing a page in Chrome's engine
  "Chrome WebView": "Chrome",
};

/** Without ua-parser-js's "Mobile " prefix: "Mobile Safari" is Safari */
const withoutMobile = (name?: string) =>
  name?.replace(/^Mobile /, "") || undefined;

/**
 * The browser and system in a session's stored user agent, with no versions or models: "Chrome", "macOS".
 * Parsed by the ua-parser-js that ships with Next.
 * DOCS: node_modules/next/dist/docs/app/api-reference/functions/userAgent.md
 */
export function sessionDevice(
  userAgent: string | null | undefined,
): SessionDevice {
  const { browser, os } = userAgentFromString(userAgent || undefined);
  const name = withoutMobile(browser.name);
  const system = withoutMobile(os.name);

  return {
    browser: name && (browserNames[name] ?? name),
    system: system && (systemNames[system] ?? system),
  };
}
