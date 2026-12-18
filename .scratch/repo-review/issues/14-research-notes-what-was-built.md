# Say in each research file what was built

Status: resolved
Blocked by: 03, 07

Report: O5, O6, O7, O13, O14. Docs only. The research files say they are research, not decision records, so the fix is a short note on the outcome, not a rewrite.

## Change

Add a "What was built" paragraph at the top, as `docs/research/account-deletion.md` has, to:

- `docs/research/email-change.md`: the emailOTP code flow with `verifyCurrentEmail`, called from Server Actions, HTTP paths closed; Google stays connected (ADR 0005). The open decisions below are settled there.
- `docs/research/email-normalization.md`: Gmail addresses are compared canonically (ADR 0006); the "today" statements describe the state before.
- `docs/research/google-sign-in.md`: implemented as recommended, with two differences. Google's tokens are stored as Better Auth writes them: they expire in about an hour, have profile-only scope and no refresh token is issued, so stripping them was judged not worth two hooks; revisit if offline access is ever requested. `locale` is checked in `mapProfileToUser`, not the create hook. List how the seven open decisions were settled.

`docs/research/account-deletion.md`: its paragraph is rewritten by issue 03; check it matches what landed (code checked in place, `freshAge: 0`, ADR 0007).

Stale blocks:

- `docs/research/local-databases.md` section 4: replace the three code blocks and the Reset block with one line saying the setup now lives in `compose.yaml`, `.env.example` and the `db:*` scripts, which differ in port, token, volumes and Redis persistence. Fix the 8079 on line 34.
- `docs/research/touch-target-sizing.md`: one line at the top saying `native-select`, `toggle`, `checkbox` and `combobox` are no longer in `src/components/ui`. Don't attribute all four to one commit, and don't write "not adopted" about the tap utilities.

`docs/agents/issue-tracker.md`, Conventions: drafts of issues for other projects' trackers sit as `.scratch/<feature-slug>/upstream-issue.md`, with no `Status:` line. Leave the skill names in `docs/agents/` alone: `/grill-with-docs` exists.

## Done when

Every line reference into `src/` in the added notes points at the right line after issues 01 to 03 have landed.

## Comments

Resolved on `settings-code-send-limit` in 6489a95.
