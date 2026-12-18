# Make the Privacy switches work for visitors outside the privacy regions

Status: resolved

Report: B4. Spec: `../spec.md`, "Consent".

## Problem

`recommendedPolicyRules()` in c15t 3.3.0 ends with `world_none`. Under it c15t records no choice, so for a visitor from Brazil, Australia, Ontario or Wyoming the Measurement switch flips off, Google Analytics keeps running, and after a reload the switch is on again.

## Change

`src/server/consent/config.ts`:

```ts
policyRules: [
  policyRulePresets.switzerlandOptIn(),
  // Without its last rule, `world_none`, under which c15t saves no choice at all
  ...recommendedPolicyRules().filter((rule) => rule.id !== "world_none"),
  policyRulePresets.worldOptOutNoPrompt(),
],
```

Use this filter form, not an explicit rule list: the standalone US preset has no `regionFallbacks: ["US"]`.

No `bun consent:migrate` is needed; rules are config only.

## What changes for those visitors

Their switches take effect and are recorded. The home page's "Privacy settings" link becomes visible to them. Their consent records store the user agent. Still no banner, and analytics is still on by default. Everyone else: no change.

## Done when

- A test in `src/test` built like the report's (pasted under B4) shows BR, CA-ON, AU and US-WY resolve to `world_opt_out_no_prompt` and turning Measurement off sets the permission to false, while PL, CH, US-CA, US without a state, CA-QC and an unknown country resolve as today.
- Checked once in a browser with the country header forced to `BR`: turning Measurement off stops requests to google-analytics.com and survives a reload.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 5108e51.
