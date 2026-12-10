# Homelytics conventions

Stack: Next.js (App Router), TypeScript, Tailwind (UI workstreams), and `@supabase/supabase-js`. Application code lives in `src/`.

Product name: Homelytics. Logo file: `public/brand/homelytics-logo.jpg`.

## Ownership

- `supabase/migrations/*`, `src/lib/domain/*`, `src/lib/data/supabase/*` — Cursor on `work/cursor` (allocation, ledger, rewards, extra chores, schema, RLS).
- `src/lib/contracts/types.ts` — shared domain types. Cursor owns the canonical shape. Change it through a PR to `main`. Do not fork it on a workstream branch.
- `src/lib/data/repository.ts` — shared `HomelyticsRepository` interface. Claude's labelled demo repository and Cursor's Supabase repository both implement it.
- `src/lib/supabase/client.ts` — browser client. Anon key only.
- `src/lib/supabase/service.ts` — server-only service role client.
- Family setup, chore planner, completion, rewards, and points screens — Claude on `work/claude`.
- `/garden`, `/companion`, `/challenges`, `/timeline`, `/parent/settings/rules` — Codex on `work/codex`. Codex does not add a second history table. The timeline reads `listLedger`.

## Environment

Names only. Never commit values.

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)

`next.config.mjs` copies `SUPABASE_URL` and `SUPABASE_ANON_KEY` to `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The service role key is not copied.

## Ledger

The ledger is append-only. Balances are the sum of `points_delta`. Withhold and deduct require a reason. A completion can be awarded once. Redemptions move `requested → approved → fulfilled`, or `rejected` / `cancelled`. Points leave once, at approval. A child cannot change a parent-set reward target. A chore is never assigned to someone it marks ineligible.

## Demo mode

The migration seeds one Homelytics household with `demo_mode = true`. Profile switching against that household is demo mode, not production auth. `members.auth_user_id` is nullable so real auth can bind later. Anon can read the demo household and cannot write. Mutations go through the server repository, which checks the acting member's role even though the service role bypasses RLS.
