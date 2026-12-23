# Cookie consent (c15t) and Google Analytics

Researched 2026-12-14 against c15t 3.3.0 and Next.js 16.5.1. This is research, not legal advice, and not a decision record.

How to read it:

- **Tested** means I ran it in a throwaway copy of this repo with a local Postgres 14 and a production build. Neon and Vercel were not tested.
- **Docs** and **source** claims link to where they come from.
- **Inferred** and **not confirmed** are marked as such.

**What was built** differs from the research below in places. The banner and the visitor's consent are streamed from the server: `getConsent` in `src/server/consent/index.ts` calls the backend in the same process instead of sending a request to ourselves, so the browser-loaded layout recommended below isn't used. Withdrawing Measurement does not reload the page: `c15t.config.ts` sets `reloadOnConsentRevoked: false` and turns on Google's `ga-disable-<id>` flag instead, which stops a loaded tag from sending anything. A script added later must be able to stop itself the same way, or the reload has to come back. The world default is `worldOptOutNoPrompt()`, in place of the `world_none` rule that ends c15t's recommended pack, under which c15t saves no choice (`src/server/consent/config.ts`). The categories are Necessary and Measurement; c15t finds Measurement from the Google tag's script, so no `consentCategories` list is set.

**Since c15t 3.4.0** ([changelog](https://github.com/c15t/c15t/blob/main/changelog/3.4.0.mdx)), `crossSubdomain` works on hosts such as `.vercel.app`, and the backend no longer fails to bundle on missing database drivers. `serverExternalPackages` is still needed: without it, `next build` now fails on `@c15t/browser`'s CSS file instead (tested, [issue](https://github.com/c15t/c15t/issues/1763)). `@effect/sql-pg` still has to be exactly `4.0.0`: c15t names that version as its peer, and a newer one brings a second copy of Effect. It can't be removed either: without it migrations fail and the consent backend answers 500 (tested).

## Summary

- c15t can run inside this app, on our own Postgres, as one catch-all route. Tested: banner in English and Polish, saving, withdrawal, and recovery after a database outage.
- It does not use Drizzle. It has its own tables, database connection and migration command.
- Google Analytics can be held back completely until a visitor accepts. c15t's default does **not** do that, so it has to be set.
- c15t's defaults cover most of what we need: who is asked, per country, which categories appear, and what is stored. The layout from its official self-host example worked here.
- Three things need care: an exact driver version, one Next setting, and the language switcher.

## 1. The backend

`c15tInstance(options).handler(Request)` returns a `Response`, so it mounts on a catch-all route ([quickstart](https://c15t.com/docs/self-host/quickstart), [configuration](https://c15t.com/docs/self-host/api/configuration), [endpoints](https://c15t.com/docs/self-host/api/endpoints)).

| Option         | Where records live     | Notes                                                                                      |
| -------------- | ---------------------- | ------------------------------------------------------------------------------------------ |
| Self-hosted    | Our Postgres           | What was asked for                                                                         |
| Hosted by Inth | Their service          | What the docs recommend                                                                    |
| `local()`      | Visitor's browser only | No server record, not meant for production ([modes](https://c15t.com/docs/concepts/modes)) |

**Maturity.** Version 3 was released on 2026-10-12, so it is two months old, with a minor release every few weeks. Version 3 removed the Drizzle, Prisma and Kysely adapters ([upgrade guide](https://c15t.com/docs/self-host/upgrade-v3)). Version 3.1 needed a database migration.

### Problems found while running it

| Problem                                                                                                                                              | Fix                                                             | Status                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------- |
| `bun add @effect/sql-pg` installs 4.2.1 and c15t then says the driver "is not installed" ([related issue](https://github.com/c15t/c15t/issues/1726)) | Pin `@effect/sql-pg` at exactly `4.0.0`                         | Tested                     |
| `next build` fails on missing database drivers ([issue](https://github.com/c15t/c15t/issues/1727))                                                   | `serverExternalPackages: ["@c15t/backend"]` in `next.config.ts` | Tested, not in c15t's docs |

## 2. Database

- Setup is `database: { dialect: "postgres", url, schema: "c15t" }` ([database setup](https://c15t.com/docs/self-host/guides/database-setup)). c15t opens its own connections and does not share our `pg` pool.
- Tables: `subject`, `domain`, `consentPolicy`, `consentPurpose`, `runtimePolicyDecision`, `consent`, `auditLog`, and a migration ledger.
- Migrations run with `c15t self-host migrate --plan` and `--apply`. Tested on an empty database.
- A separate `c15t` Postgres schema keeps its tables away from ours. `drizzle-kit generate` only compares our schema files. I did not test `drizzle-kit push` or `pull` against a database that holds the c15t schema.
- **Neon:** the schema option relies on `search_path`, which Neon's pooled connection does not keep as session state ([Neon pooling](https://neon.com/docs/connect/connection-pooling)). The direct connection (`DATABASE_URL_UNPOOLED`) avoids the question. The smallest compute allows about 112 direct connections. Not tested on Neon.

## 3. What is stored

One row is added per choice. Old rows are kept, so withdrawing adds a row and does not edit the earlier one (tested).

| Stored                                     | Default                    | Can be turned off |
| ------------------------------------------ | -------------------------- | ----------------- |
| Random visitor ID (`sub_…`)                | Yes                        | No option found   |
| Choice per category, time, expiry          | Yes                        | No                |
| Policy version, language, banner or dialog | Yes                        | Language only     |
| IP address                                 | Masked                     | Yes, tested       |
| Browser user agent                         | Yes with the Europe preset | Yes, tested       |

- The visitor ID is created at the first choice, **including a refusal**, and is kept in the `c15t` cookie and localStorage. Before a choice there is no cookie and no storage (tested).
- I found no built-in job that deletes old records, so we would write one.
- A choice can be linked to a signed-in user with `identify()` or `PATCH /subjects/:id`. It is only trustworthy when signed with an API key or identity token ([Node SDK](https://c15t.com/docs/self-host/api/node-sdk)).

## 4. When the banner appears

- After someone accepts, the banner returns when the choice expires, when the policy changes, or when a new category is added ([App Router guide](https://c15t.com/docs/frameworks/next/app-router)). Tested: after a policy change the old permission stopped counting at once and the banner returned.
- After someone refuses, c15t does not ask again by itself, even after a policy change. They can still change their mind in the settings. This is from the [preset source](https://github.com/c15t/c15t/blob/v3/packages/schema/src/shared/policy-rule-presets.ts), not tested.
- A change of wording alone does not ask again.
- The default lifetime is 365 days, set by `validity.choiceDays`. Tested with 180.
- c15t picks the rule from the visitor's country, using the `x-vercel-ip-country` header, once the config lists its ready-made rules ([policy packs](https://c15t.com/docs/self-host/guides/policy-packs)). Tested by sending that header:

| Visitor from       | Rule                                                                  | Banner                              |
| ------------------ | --------------------------------------------------------------------- | ----------------------------------- |
| EU, UK, or unknown | `europeOptIn()`                                                       | Yes                                 |
| Switzerland        | `switzerlandOptIn()`                                                  | Yes                                 |
| US                 | `usPrivacyStatesOptOut()` (tested for California)                     | No, analytics on, can be turned off |
| Elsewhere          | `worldOptOutNoPrompt()` (tested for Brazil and Canada outside Québec) | No, analytics on, can be turned off |

- The docs' example has no Swiss rule. Google's [consent policy](https://www.google.com/about/company/user-consent-policy/) names Switzerland, so it is worth the extra line.
- The categories shown come from the scripts that are configured ([categories](https://c15t.com/docs/concepts/consent-categories)). With only Google Analytics, the settings show "Necessary" and "Analytics" (tested).

## 5. Next.js fit

|                | Browser loads the banner (official self-host example) | Server streams the banner                                       |
| -------------- | ----------------------------------------------------- | --------------------------------------------------------------- |
| Pages          | Fully static                                          | Static shell plus a streamed part                               |
| Banner         | One extra request, about 10 ms locally                | Arrives with the page                                           |
| Our own wiring | None                                                  | A custom `fetch`, so the server doesn't call its own public URL |

Both were tested with `cacheComponents`, `partialPrefetching` and the React Compiler. The official example is simpler and keeps pages fully static, so it is the better fit here. The page's language is passed with `state={{ initialOverrides: { language } }}`, which is in the types but which I did not find in the docs.

### Languages

- Polish is built in. Passing the page's locale gave the right language even when the browser asked for another (tested).
- The default text says the site shows "personalized content", which is untrue for analytics only. We need our own text.
- The Polish "Dostosuj" button is cut off at the banner's default width. Styling must fix it.
- **Language switch bug (tested).** Accept in Polish, switch to English with a client-side link, and the banner comes back. Next keeps the old English page in memory with its old consent state, and refocusing the window does not help. Making the language links full page loads fixed it. **Now** the links are client-side, and `src/components/consent/consent-provider.tsx` starts c15t over when the visitor comes back to a language, as c15t 3.4.0 stops for good once its page is hidden. It then asks the backend from the browser: the `state` that Next shows a kept page with never settles, and c15t doesn't take the one that follows (tested, [issue](https://github.com/c15t/c15t/issues/1764)).

## 6. Failures and abuse

| Case                          | Result                                                                                                                                                         |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database down, page opened    | Banner still shows (tested with the streamed setup)                                                                                                            |
| Database down, choice made    | Applied at once, kept in the browser, saved on a later page load (tested with the streamed setup)                                                              |
| Backend slow or failing       | The page is unaffected, because only the browser waits. Optional scripts stay off until a policy arrives ([policies](https://c15t.com/docs/concepts/policies)) |
| Save naming an unknown domain | Rejected with `DOMAIN_NOT_ALLOWED` (tested)                                                                                                                    |
| Ad blocker hides the banner   | No choice, so analytics stays off (inferred)                                                                                                                   |

- `trustedOrigins` must list every host: production, the Vercel preview URL, the ngrok host and `localhost`.
- The public save endpoint has no built-in rate limit. The docs point to a proxy or firewall. Vercel's firewall allows [one rate limit rule per project on Hobby](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting).
- Tabs on the same site stay in sync. `crossSubdomain` is broken on hosts such as `.vercel.app` ([issue](https://github.com/c15t/c15t/issues/1736)).
- Cookies ignore ports, so another local project that uses c15t on `localhost` shares the `c15t` cookie and can hide our banner in development. I hit this while testing.

## 7. Google Analytics

Use `gtag()` from `@c15t/integrations/google-tag` ([docs](https://c15t.com/docs/integrations/google-tag)). `@c15t/scripts` is deprecated. `@next/third-parties` sends no consent signals, and using both would count visits twice.

|                 | Basic (`after-consent`)   | Advanced (`always`, c15t's default)                   |
| --------------- | ------------------------- | ----------------------------------------------------- |
| Before a choice | Nothing is sent to Google | Google's script loads and sends pings without cookies |
| After refusal   | Nothing                   | Pings continue, and may include the IP address        |
| Extra benefit   | None                      | Estimates for people who refused                      |

Google's estimates need at least 1,000 refused events a day **and** 1,000 consenting daily users ([requirements](https://support.google.com/analytics/answer/11161109)). Sources: [consent mode](https://developers.google.com/tag-platform/security/concepts/consent-mode), [what pings contain](https://support.google.com/analytics/answer/9976101).

Tested with a made-up measurement ID in basic mode:

- No Google request and no `_ga` cookie before a choice, after refusal, or after navigation.
- Accepting loads the script, sends one visit, and sets `_ga` and `_ga_…`. All advertising signals are sent as denied.
- Withdrawing reloads the page, removes both cookies and stops all Google requests. The removal needs `clearOnRevocation` ([docs](https://c15t.com/docs/frameworks/next/clear-on-revocation)).

Not confirmed, needs a real property:

- Page views on client-side navigation. They rely on the "browser history events" setting in GA's enhanced measurement ([docs](https://developers.google.com/analytics/devguides/collection/ga4/single-page-applications)).
- Whether Next's own history updates cause double counting.
- Which addresses to count. With that setting on, opening settings counts as a page view too, as it adds `?settings=` to the address (tested).

Switching the language counts as one page view, with that setting on or off. Tested with Google's real script and every request to Google blocked: c15t runs Google's `config` again on each switch, but no second page view is sent.

To set in GA: data retention (2 or 14 months), Google signals off, ads personalisation off, "Google products & services" sharing off, no Google Ads link. Linking Ads later changes the privacy position and should be decided anew ([2026 changes](https://support.google.com/analytics/answer/17016975)).

## 8. Rules in Poland and the EU

- Polish law, [art. 399 PKE](https://api.sejm.gov.pl/eli/acts/DU/2024/1221/text/U/D20241221Lj.pdf), requires information and consent before storing or reading data on a device. The only exceptions are transmission and a service the user asked for. There is no analytics exception.
- Withdrawing must be as easy as agreeing, and boxes must not be pre-ticked ([EDPB 05/2020](https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_202005_consent_en.pdf), paras 79 and 113-114).
- Most authorities treat a missing "Reject" next to "Accept" as an infringement. A permanent link **or** icon is fine for withdrawal ([taskforce report](https://www.edpb.europa.eu/system/files/2023-01/edpb_20230118_report_cookie_banner_taskforce_en.pdf), paras 8, 32 and 35).
- How long a choice may last: I found no Polish number. [France](https://www.cnil.fr/sites/default/files/2026-01/recommandation_cookies_consolidee.pdf) calls 6 months good practice, and [Ireland](https://www.dataprotection.ie/sites/default/files/uploads/2020-04/Guidance%20note%20on%20cookies%20and%20other%20tracking%20technologies.pdf) says no longer than 6 months.
- How long to keep proof: I found no fixed period.
- Proof must not hold more than necessary (EDPB 05/2020, para 106). An [EDPB letter](https://www.edpb.europa.eu/system/files/2023-12/edpb_letter_out20230098_feedback_on_cookie_pledge_draft_principles_en.pdf) says a refusal cookie should hold no unique ID. c15t's does.
- The EU "Digital Omnibus" could relax some of this. It is a proposal, and Parliament is not expected to vote on its position before spring 2027 ([Council note](https://data.consilium.europa.eu/doc/document/ST-16354-2026-INIT/en/pdf)).

### For a lawyer

1. Whether visits to this site could reveal religious belief (GDPR art. 9), and whether Google Analytics is then suitable.
2. How long a choice lasts, and how long proof is kept.
3. Whether the random visitor ID is acceptable, especially after a refusal.
4. Google's role, and data transfers outside the EU.
5. The banner and privacy policy wording in both languages.
