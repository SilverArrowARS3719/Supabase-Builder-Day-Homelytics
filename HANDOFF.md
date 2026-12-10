# Homelytics

Cursor backend plus Claude's dark Indigo / Celadon / Gold UI.

At integration, swap `createRepository()` in `src/components/app/providers.tsx` from DemoRepository to the Supabase repository in `src/lib/data/supabase/`.

---

# HANDOFF: Claude (`work/claude`), main family experience + feature UI (40%)

Branch: `work/claude` · Shared scaffold + contracts already on `main` (commit `1c60cc4`).

## Status
| Area | Status |
|---|---|
| Family setup / profile picker / onboarding | Done (demo mode) |
| Parent + child home dashboards | Done |
| Chore create/edit/detail, checklist, recurrence (daily/weekly/days, pause/resume/end) | Done |
| Weekly planner (day × member), auto-plan, pin/override, fairness card + rebalance suggestion | Done (auto-plan = **placeholder**) |
| Completion submission, parent review (award / withhold with required reason, per-checklist-item feedback), appeal / redo | Done |
| Rewards: custom request, parent accept + target, shop, redemption (requested → approved → fulfilled), goal tracker | Done |
| Extra chore requests (child ask, parent approve/assign/decline) | Done |
| Points history (ledger), withheld/deducted filter, manual adjust/deduct with reason | Done |
| Design tokens, UI kit, responsive shell, loading/empty/error/success states | Done |
| Evidence upload | **Mock**: records file name only (`demo-evidence:<name>`), nothing uploaded |
| Rules editor, Garden, Companion, Challenges, Timeline | Not mine (Codex). Nav entries exist, hidden until enabled |

## Design system (updated)
Dark theme on the project lead's palette: **Indigo `#0B1325`** (primary/structure), **Celadon `#A9CDBE`** (text), **Gold `#F2B53A`** (attention: primary buttons, key numbers, progress, highlights). Tokens live in `src/app/globals.css` (`bg-surface`, `bg-raised`, `text-ink`, `text-heading`, `bg-gold-500`, ...); legacy `forest-*/sun-*/cream-*` names are aliases so other branches' code adopts the palette automatically. Motion: strong ease-out (`ease-snap`), 150-280ms, press scale on buttons/cards, animated checkbox ticks, count-up balances, bars that grow in, dialogs/toasts that pop in; all disabled under `prefers-reduced-motion`. Logo recoloured for dark: `public/brand/homelytics-logo-dark.webp` (original kept).

## Everything is DEMO MODE
- Data = `DemoRepository` (in-memory + `localStorage`, seeded family). Labelled by a banner on every screen.
- Profile switcher is not authentication. UI role redirects are cosmetic; real enforcement must be server/DB-side (RLS).

## Key paths
- `src/components/ui/*` design system · `src/components/app/*` shell, nav, forms, FairnessCard, LedgerList
- `src/app/page.tsx`, `src/app/onboarding`, `src/app/(parent)/parent/**`, `src/app/(child)/child/**`
- `src/lib/data/demo/{demo-repository,seed}.ts` demo adapter · `src/lib/data/hooks.ts` (`useQuery`) · `src/lib/session/session.tsx`
- Contracts (on `main`, from scaffold commit): `src/lib/contracts/{types,errors,eligibility}.ts`, `src/lib/data/repository.ts`, `src/lib/data/provider.tsx`

## Integration steps (Cursor)
1. Implement `HomelyticsRepository` (`src/lib/data/repository.ts`) against Supabase in `src/lib/data/supabase/`. Throw `HomelyticsError` with the documented codes: the UI shows those messages.
2. Swap the one line in `createRepository()` in `src/components/app/providers.tsx`. No screen changes needed.
3. Replace `planWeek` placeholder with your allocation engine (same eligibility rule as `contracts/eligibility.ts`).
4. Replace the demo session (`src/lib/session/session.tsx`, `DEMO_SETUP_ACTOR`) with real auth; `actorId` must come from the session server-side.
5. Codex routes: wrap pages in `<AppFrame>` (`src/components/app/AppFrame.tsx`) for the shell + guard; flip `enabled: true` on their entries in `src/components/app/nav.ts`; flip `RULES_EDITOR_AVAILABLE` in `src/app/(parent)/parent/settings/page.tsx`.
6. Behaviours the UI assumes (also enforced in the demo repo): points spent once on redemption *approve*; one award per completion (`award:<completionId>`); withhold/deduct/reject need reasons; child cannot change targets; extra requests/custom rewards respect household rule toggles.

## Run
```bash
npm install && npm run dev      # http://localhost:3100 via PORT=3100 npm run dev if needed
npm run lint && npm run build
```
Env var names only: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only, never mapped to the browser). Demo mode needs none.

## Tests run (real results)
- `npx tsc --noEmit`, `npm run lint`, `npm run build`: pass (21 routes).
- `npx tsx tests/demo-rules.test.ts`: 47 business-rule checks against the demo repo, all pass (duplicate award blocked, reasons required, ineligible chores never assigned, planner idempotent, pinned chores stay, redemption spends once, rules toggles enforced, role checks).
- `node tests/e2e-demo-slice.js` (Playwright, needs `npm run build && PORT=3100 npm start`): parent → chore → auto-plan → review (withhold blocked without reason, award once) → child submit → withhold with reason → child sees reason → appeal → approve → reward request → accept target 250 → progress → redemption → history; mobile (390px) no overflow; 0 console errors. Passed.

## Known gaps / assumptions
- Auto-plan is a simple effort-balancing placeholder. Fairness trend is last 4 weeks of assigned effort.
- Overdue handling, bonus challenges, Garden, Companion, Timeline page, rules editor are out of scope for this branch.
- No unit-test runner is configured in the repo; tests above run via `tsx` / Playwright.
- Redemption cost deducted on approve (proposal; Cursor owns final rule).
