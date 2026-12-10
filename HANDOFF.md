# Combined app handoff

- Branch: `integrate/combine` (also pushed to `main` for Vercel)
- UI source of truth: `work/claude` (shell, tokens, parent/child screens)
- Supporting screens from `work/codex`: garden, companion, challenges, timeline, household rules, wired into Claude's navigation and demo repository
- Cursor domain/Supabase repository was not swapped in. Its contract differs from the UI repository, so the app runs in demo mode without Supabase keys.

## Run

```bash
npm install
npm run dev
npm run build
```

Env names (optional; demo mode needs none): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

---

# Cursor backend handoff (merged into main)

## Homelytics handoff — `work/cursor`

Cursor's 40% backend slice. Family UI stays on `work/claude`. Garden, companion, challenges, timeline, and household-rules screens stay on `work/codex`. This branch does not add those routes.

## Status

Implemented and covered by unit tests:

- Fair allocation (effort, eligibility, fixed assignments, overrides, rotation, deterministic tie-break, no duplicate chore/day).
- Append-only points ledger. Balance is the sum of `points_delta`.
- Reward requests, locked parent targets, and redemption (`requested → approved → fulfilled`, or `rejected` / `cancelled`) with a single deduction.
- Extra-chore requests, including eligibility checks.
- Appeals, household rules, fairness summary, and bonus-challenge rows that complete through the same ledger.
- Supabase migration with RLS, a private evidence bucket, and a labelled demo household.
- `HomelyticsRepository` implemented in `src/lib/data/supabase`.

Not done here, on purpose: pages, Tailwind, profile screens, planner UI, garden, companion, timeline UI, rules UI.

## Product

The project lead locked the name to **Homelytics**. Logo: `public/brand/homelytics-logo.jpg`.

## Contract

`origin/main` was still at `9cfa48e` when this work started. Claude's scaffold commit was not there, so this branch adds the shared contract instead of forking a second type module:

- `src/lib/contracts/types.ts`
- `src/lib/data/repository.ts`
- `src/lib/supabase/client.ts` (anon key only)
- `src/lib/supabase/service.ts` (server-only service role)
- `docs/CONVENTIONS.md`
- `next.config.mjs` maps `SUPABASE_URL` and `SUPABASE_ANON_KEY` to `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The service role key is not mapped.

Additions the original type list did not name, because the ledger and challenge pathway need them: `BonusChallenge` (including `submittedByMemberId`), `FairnessSummary`, and `RedemptionAction` (`approve | fulfill | reject | cancel`). Please take these from `main` after this merges rather than redefining them.

`listLedger` is the only activity stream. Codex's timeline should read that. Do not add another history table.

## Rules the repository enforces

- A chore is never assigned to someone it marks ineligible. Age is a parent setting, not a full judgment of ability.
- Fixed assignments and parent overrides stay put when that person is eligible. An ineligible fixed member is skipped.
- Effort is difficulty points, not a count of chores. The same inputs always produce the same plan. Member id breaks ties.
- Undesirable chores rotate off the person who did them most recently unless that person is still clearly carrying less work. Other recurring chores rotate when effort is tied. Rotation history loaded by `planWeek` is the previous 56 days.
- One award per completion. Withhold and deduct require a reason. Withhold still writes a ledger event with delta 0.
- A child cannot set or change a reward target. A parent sets it once, when accepting the request. The database trigger blocks later changes, including for the service role.
- Redemption points leave once, at approval. Fulfillment does not deduct again. Cancelling an approved redemption writes one reversing entry.
- An extra chore is assigned only when the requesting child is eligible, and not when it is fixed to someone else.
- If the chore or the household rules require review, completion waits for a parent. If both are off, submit awards immediately and records the child as the actor, because no parent decision was required.
- Bonus challenges are data plus ledger events (`bonus_challenge_created`, `bonus_challenge_submitted`, `bonus_challenge_completed`, or `points_withheld`). There is no challenge screen on this branch. An empty eligible list means any child in the household.

## Paths

- `src/lib/domain/*` — pure rules and tests
- `src/lib/data/supabase/repository.ts` — `createSupabaseRepository`
- `src/lib/data/supabase/server-repository.ts` — `createServerRepository`
- `src/lib/data/demo-ids.ts` — seeded ids
- `supabase/migrations/20261210120000_homelytics_core.sql`

## Environment names

Never commit values. `.env.example` lists:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)

## Database

Apply `supabase/migrations/20261210120000_homelytics_core.sql` with the Supabase CLI (`supabase db push`) or the SQL editor. The migration is written for Supabase (auth helpers, storage, `anon` / `authenticated` / `service_role`).

It seeds one demo household named Homelytics with `demo_mode = true`:

| Who | Role | Id |
| --- | --- | --- |
| Household | | `11111111-1111-4111-8111-111111111111` |
| Avery | parent | `22222222-2222-4222-8222-222222222221` |
| Riley | parent | `22222222-2222-4222-8222-222222222222` |
| Maya, age 8 | child | `33333333-3333-4333-8333-333333333331` |
| Jordan, age 12 | child | `33333333-3333-4333-8333-333333333332` |
| Sam, age 15 | child | `33333333-3333-4333-8333-333333333333` |

Profile switching against that household is demo mode, not production auth. `members.auth_user_id` is nullable so a real session can bind later.

Anon can read the demo household and cannot write. The ledger has no update or delete policy, and a trigger rejects updates and deletes even for the service role. Evidence goes in the private `evidence` bucket (JPEG, PNG, WEBP, or HEIC, up to 5 MB). `uploadEvidence` returns a storage path, never a public URL.

The service-role repository still checks the acting member's role. It trusts the member id the server passes in. Demo profile switching has to happen in server code. A child id cannot award points, edit a target, or change rules. Before production, derive the actor from `auth_user_id` instead of a caller-supplied id.

`member_balance(household_id, member_id)` is the SQL sum. There is no stored balance column.

## How to run

```bash
npm install
npm test
npm run typecheck
```

There is no app route on this branch, so there is nothing to open in a browser yet.

## Tests

Ran `npm test` and `npm run typecheck` on this branch.

- `vitest run`: 6 files, 26 tests, all passed.
- `tsc --noEmit`: passed.

The hosted database was not migrated from this environment. Domain tests do not need Supabase. Repository behavior against a live project still needs the migration applied.

## Integration

Claude: keep the in-memory demo repository until merge. Then construct the provider with `createServerRepository()` from `src/lib/data/supabase/server-repository.ts` inside server code. Do not import `src/lib/supabase/service.ts` from a client component. `planWeek` calls the allocation engine. Balances come from `getBalance`. Reward progress is balance compared with `targetPoints`.

Codex: build `/garden`, `/companion`, `/challenges`, `/timeline`, and `/parent/settings/rules` against this repository. Timeline filters belong on `listLedger` (`types`, `memberId`, `withheldOrDeductedOnly`). Rules screens should call `getHouseholdRules` and `updateHouseholdRules`. Challenge screens should call `createBonusChallenge`, `submitBonusChallenge`, and `decideBonusChallenge`.

Overdue policy is stored (`leave`, `rollover`, `reassign`) and not applied by a scheduler. Bonus-challenge appeals are not a separate flow; a parent can award after a withhold, or use `adjustPoints` with a reason.

## Branch

`work/cursor`, based on `main` at `9cfa48e`.

Implementation commit: `7463ae6df810ca9b468870795e53fe6ee86a62f4`.

Draft pull request: https://github.com/SilverArrowARS3719/Supabase-Builder-Day-Homelytics/pull/1

---

## Integration note: Cursor backend on `main`
Cursor's branch was built before the shared contract existed, so its Supabase repository uses its own types. To merge without breaking the app, it lives intact under `src/lib/backend/` (its own `contracts/types.ts`, `data/repository.ts`, `data/supabase/*`, `domain/*`, `supabase/{client,service}.ts`) and compiles and tests on its own (`npm test`: 26 vitest tests). The running app still uses the shared contract in `src/lib/contracts` with the demo repository. **Next step to go live:** write an adapter from `src/lib/backend/data/supabase` to the shared `HomelyticsRepository` and swap it in `createRepository()` (`src/components/app/providers.tsx`). Migration: `supabase/migrations/20261210120000_homelytics_core.sql`.


---

## App flow + navigation (latest, on `main`)
- **First run:** `/` hero → `/auth` (sign up / log in) → `/onboarding` (family name → who's home → personalise → all set) → `/profiles` (who's using it) → role home. "Explore a sample family" on the hero skips straight to the demo family.
- **Accounts** (`src/lib/session/auth.tsx`): real Supabase Auth when `SUPABASE_URL` / `SUPABASE_ANON_KEY` are set; otherwise an on-device demo account (password SHA-256 hashed), labelled as demo. Family data still uses the demo repository either way.
- **Personalisation** configures real settings: review style (rules + quick chores auto-award), reward style (scales catalogue prices), what kids can do (rule toggles), optional auto-planned first week.
- **Navigation** (`src/components/app/nav.ts`): every screen from all three workstreams grouped into sections with sub-tabs. Parent: Home (Today, Activity) · Chores (Planner, Review, Chore list) · Rewards (Rewards, Extra chores, Points, Challenges) · Family (Members, Garden) · Settings (Household, Rules). Child: Today (My day, Activity) · Rewards (Rewards, My points, Extra chores) · Play (Garden, Companion, Challenges) · Me.
- **Tests** (all passing): `tests/e2e-full-checklist.js` 77 checks incl. hero/auth/onboarding/personalisation, a crawler that opens all 22 screens via the tabs at phone width (no sideways overflow), all in-app links resolve, axe WCAG 2.1 AA on 24 pages (0 issues); `tests/e2e-demo-slice.js`; `tests/demo-rules.test.ts` (47); `tests/profile-chore-rules.test.ts` (34); `npm test` (26).
