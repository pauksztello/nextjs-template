import { gtag } from "@c15t/integrations/google-tag";
import { defineConsentConfig } from "c15t/next";

const gaId = process.env.NEXT_PUBLIC_GA_ID;

export default defineConsentConfig({
  backendURL: "/api/c15t",
  scripts: [
    gtag({
      id: gaId,
      category: "measurement",
      // The default contacts Google before the visitor has chosen
      loadMode: "after-consent",
    }),
  ],
  clearOnRevocation: { measurement: { cookies: ["_ga", "_ga_*"] } },
  options: {
    // c15t reloads the page on a withdrawal by default, as scripts that already ran keep running.
    // Every script here stops itself below, so the page stays. A script added later that can't stop itself needs the reload back.
    reloadOnConsentRevoked: false,
    callbacks: {
      onPermissionsChanged: ({ snapshot }) => {
        // Google's opt-out: a loaded tag sends Analytics nothing while it's set, not even the cookieless pings Consent Mode still sends
        Object.assign(window, {
          [`ga-disable-${gaId}`]: !snapshot.effectivePermissions.measurement,
        });
      },
    },
  },
});
