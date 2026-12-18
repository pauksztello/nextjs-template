# Remove the Functionality consent category and record the consent choices

Status: resolved
Blocked by: 06

Report: W6, R5, S4, O3. Spec: `../spec.md`, "Consent".

## Change

Nothing reads the `functionality` permission, so the switch offers a choice that changes nothing.

- `src/components/consent/consent.tsx`: drop the `consentCategories` option and its comment; c15t derives Necessary and Measurement from the registered scripts.
- `src/components/settings/privacy-settings.tsx`: categories are `necessary` and `measurement`.
- `en.json` and `pl.json`: drop `PrivacySettings.functionality`, and the "remember your preferences" clause from `Consent.description`.
- In the same file, pass the banner texts as `ConsentBanner` props (`description`, `acceptButtonText`, `rejectButtonText`) in place of the `i18n.messages` override (R5), and drop the redundant `dark: colors` from the consent theme (S4).

Docs:

- `docs/research/consent-and-analytics.md`: add a short "What we built" paragraph at the top. It says the banner is streamed from the server through the in-process backend; withdrawing Measurement does not reload the page, because `c15t.config.ts` sets Google's `ga-disable-<id>` flag instead, and any script added later must be able to stop itself or bring the reload back; the world default is `worldOptOutNoPrompt()`; the categories are Necessary and Measurement.
- `README.md:13`: Google Analytics loads only once the visitor's region allows it: after they accept in Europe, Switzerland, Québec and where the location is unknown.
- `src/server/env.ts:7`: `DATABASE_URL_UNPOOLED` is used by drizzle-kit migrations and by the consent backend.

## Done when

- In a browser, the Privacy tab shows exactly Necessary and Measurement, and the banner shows the shortened texts in both languages.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 39996b7.
