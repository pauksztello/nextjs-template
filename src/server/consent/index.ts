import { c15tInstance } from "@c15t/backend";
import { resolveConsent } from "c15t/next/server";
import config from "@/server/consent/config";

export const consentBackend = c15tInstance({
  ...config,
  basePath: "/api/c15t",
});

/** The visitor's consent for this request. Don't await it: the page would wait for it. */
export const getConsent = (language: string) =>
  resolveConsent({
    language,
    // Calls our backend directly instead of sending a request to ourselves
    fetch: (input, init) => consentBackend.handler(new Request(input, init)),
  });
