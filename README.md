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

## Phone app (installable PWA)
Homelytics installs like a native app: open it in Safari on iPhone → Share → **Add to Home Screen** (Android/desktop Chrome shows an **Install** button). It opens full-screen with its own icon, respects the notch/Dynamic Island and home indicator, uses bottom-sheet dialogs, and works offline (service worker; demo data is stored on the device). Needs HTTPS in production (e.g. a Vercel deploy). Preview: `docs/screenshots/iphone-18-pro-max-gallery.png`.
