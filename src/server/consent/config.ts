import { defineConfig, policyRulePresets } from "@c15t/backend";
import { recommendedPolicyRules } from "c15t";

// Also read by the c15t CLI, see `consent:migrate` in package.json. The CLI can't resolve `@/` imports, so what needs them is in ./index.ts
export default defineConfig({
  database: {
    dialect: "postgres",
    // Direct connection: Neon's pooler doesn't support the `schema` option
    url: process.env.DATABASE_URL_UNPOOLED,
    schema: "c15t",
  },
  manifest: {
    branding: "none",
    policyRules: [
      // The recommended rules don't ask Swiss visitors first
      policyRulePresets.switzerlandOptIn(),
      // Without its last rule, `world_none`, under which c15t saves no choice at all
      ...recommendedPolicyRules().filter((rule) => rule.id !== "world_none"),
      policyRulePresets.worldOptOutNoPrompt(),
    ],
  },
});
