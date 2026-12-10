# Homelytics

Fair effort, clear expectations, constructive encouragement: a family chore,
points and rewards platform (Supabase Builder Day).

## Run
```bash
npm install
cp .env.example .env.local   # optional for now; demo mode needs no keys
npm run dev                  # http://localhost:3000
npm run lint && npm run build
```

Env var names (never commit values): `SUPABASE_URL`, `SUPABASE_ANON_KEY`
(browser-safe with RLS), `SUPABASE_SERVICE_ROLE_KEY` (server-only).

## Docs
- `AGENTS.md`: product mission, ownership, acceptance checklist
- `docs/CONVENTIONS.md`: shared contracts, path ownership, reserved routes

## Backend (from Cursor, work/cursor)


Family chore and encouragement platform. This branch (`work/cursor`) is the backend slice: fair allocation, the points ledger, reward and extra-chore rules, and the Supabase repository.

Setup, migrations, and tests are in [HANDOFF.md](HANDOFF.md). The logo is `public/brand/homelytics-logo.jpg`.
