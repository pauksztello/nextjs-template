import { gtag } from "@c15t/integrations/google-tag";
import { defineConsentConfig } from "c15t/next";

export default defineConsentConfig({
  backendURL: "/api/c15t",
  scripts: [
    gtag({
      id: process.env.NEXT_PUBLIC_GA_ID,
      category: "measurement",
      // The default contacts Google before the visitor has chosen
      loadMode: "after-consent",
    }),
  ],
  clearOnRevocation: { measurement: { cookies: ["_ga", "_ga_*"] } },
});
