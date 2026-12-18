import { expect, test } from "bun:test";
import { createConsentKernel, createOfflineTransport } from "c15t";
import { createPreferenceDraft } from "c15t/preference-draft";
import config from "@/server/consent/config";

// Our policy rules, resolved by c15t's own kernel as the browser would resolve them. The offline transport
// stands in for the backend, so where a visitor comes from is set directly and nothing is saved to the database

// The categories the site has: Necessary, and Measurement, which c15t finds from the Google tag in c15t.config.ts
const consentCategories = ["necessary", "measurement"] as const;

/** c15t's kernel for a visitor from `country`, and `region` within it when given */
async function visitorFrom(country?: string, region?: string) {
  const kernel = createConsentKernel({
    consentCategories,
    initialOverrides: { country, region },
    transport: createOfflineTransport({
      policyRules: [...(config.manifest?.policyRules ?? [])],
    }),
  });
  await kernel.commands.init();
  return kernel;
}

/** "BR", or "CA-ON" when a region is given */
const place = (country?: string, region?: string) =>
  [country ?? "unknown", region].filter(Boolean).join("-");

for (const [country, region, rule] of [
  ["PL", undefined, "europe_opt_in"],
  ["CH", undefined, "switzerland_opt_in"],
  ["US", "CA", "us_privacy_states_opt_out"],
  // A US visitor whose state isn't known is treated as one from a privacy state
  ["US", undefined, "us_privacy_states_opt_out"],
  ["CA", "QC", "quebec_opt_in"],
  // Where the location isn't known, the strictest rule
  [undefined, undefined, "europe_opt_in"],
  // Everywhere else: analytics on, no banner, but it can be turned off
  ["BR", undefined, "world_opt_out_no_prompt"],
  ["CA", "ON", "world_opt_out_no_prompt"],
  ["AU", undefined, "world_opt_out_no_prompt"],
  ["US", "WY", "world_opt_out_no_prompt"],
] as const) {
  test(`a visitor from ${place(country, region)} gets ${rule}, and can turn Measurement off`, async () => {
    const kernel = await visitorFrom(country, region);
    expect(kernel.getSnapshot().policyRule?.id).toBe(rule);

    // What the Privacy tab does: src/components/settings/privacy-settings.tsx
    const draft = createPreferenceDraft(kernel);
    expect(draft.getState().displayedCategories).toContain("measurement");
    // On first, as an accepting visitor would have it, then the switch turned off
    draft.set("measurement", true);
    await draft.save();
    draft.set("measurement", false);
    await draft.save();

    // The switch shows off, so Google Analytics must be off too
    expect(draft.getState().values.measurement).toBe(false);
    expect(kernel.getSnapshot().effectivePermissions.measurement).toBe(false);
  });
}
