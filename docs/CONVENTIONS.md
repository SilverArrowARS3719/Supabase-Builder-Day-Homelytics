# Homelytics — shared conventions

Landed on `main` first so all three workstreams build on one contract
(AGENTS.md sections 2.0 and 4).

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind v4 · `@supabase/supabase-js`.
Run: `npm install && npm run dev` (see README).

## Shared contracts (change only via small PR to `main`)
| Path | What | Owner |
|------|------|-------|
| `src/lib/contracts/types.ts` | Domain types + the single `LedgerEvent` audit/activity stream | Claude drafted; **Cursor owns canonical schema** and aligns this to migrations |
| `src/lib/contracts/errors.ts` | `HomelyticsError` + error codes | shared |
| `src/lib/contracts/eligibility.ts` | The one eligibility rule | shared (Cursor's engine must match) |
| `src/lib/data/repository.ts` | `HomelyticsRepository` interface the UI calls | shared |
| `src/lib/data/provider.tsx` | `RepositoryProvider` / `useRepository()` | shared |
| `src/lib/supabase/client.ts` | Browser client (anon key only) | shared |
| `src/app/globals.css` | Design tokens (colours, radii, fonts) | Claude |

## Path ownership
- **Claude (`work/claude`)**: `src/app/page.tsx`, `src/app/(parent)/**`, `src/app/(child)/**`,
  `src/components/ui/**`, `src/components/app/**`, `src/lib/data/demo/**`, `src/lib/session/**`.
- **Cursor (`work/cursor`)**: `supabase/migrations/**`, `src/lib/domain/**` (allocation, ledger,
  rewards, extra-chore rules), `src/lib/data/supabase/**` (Supabase `HomelyticsRepository`), tests.
- **Codex (`work/codex`)**: `src/app/(codex)/**` or the routes below, `src/components/garden|companion|challenges|timeline|rules/**`.

## Reserved routes
Codex: `/garden`, `/companion`, `/challenges`, `/timeline`, `/parent/settings/rules`
(the rules page renders inside Claude's `/parent/settings` shell).
Claude: `/`, `/onboarding`, `/parent/**` (except above), `/child/**`.

## Rules every implementation follows
- The ledger is append-only; balances are derived from it (`sum(pointsDelta)`).
- One award per completion (idempotency key `award:<completionId>`).
- Withhold, deduct, adjust and reject decisions require a reason.
- Redemption: requested → approved → fulfilled (or rejected/cancelled). Points are spent once, on approve.
- Children cannot change reward targets, rules, decisions or the ledger.
- Never assign a chore marked ineligible for a member.
- Timeline = `listLedger()`. No second history system.
- Privileged operations run server-side. Never import `SUPABASE_SERVICE_ROLE_KEY` in client code.

## Demo mode
The `DemoRepository` is in-memory + `localStorage` and the profile switcher is a
demo-only stand-in for auth. Every demo screen shows a DEMO banner. Real
permissions must be enforced server/database-side (RLS) before production.
