import { defineConfig, policyRulePresets } from "@c15t/backend";
import { recommendedPolicyRules } from "c15t";

// Also read by the c15t CLI, see `consent:migrate` in package.json
export default defineConfig({
  database: {
    dialect: "postgres",
    // Direct connection: Neon's pooler doesn't support the `schema` option
    url: process.env.DATABASE_URL_UNPOOLED,
    schema: "c15t",
  },
  trustedOrigins: [process.env.NEXT_PUBLIC_ORIGIN],
  manifest: {
    branding: "none",
    policyRules: [
      // The recommended rules don't ask Swiss visitors first
      policyRulePresets.switzerlandOptIn(),
      ...recommendedPolicyRules(),
    ],
  },
});
