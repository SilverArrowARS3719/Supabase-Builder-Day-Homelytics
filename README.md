# Homelytics

Fair effort, clear expectations, constructive encouragement: a family chore, points and rewards platform.

## Run

```bash
npm install
cp .env.example .env.local   # optional; demo mode needs no keys
npm run dev                  # http://localhost:3000
npm test
```

Env var names (never commit values): `SUPABASE_URL`, `SUPABASE_ANON_KEY` (browser-safe with RLS), `SUPABASE_SERVICE_ROLE_KEY` (server-only).

The UI uses the Indigo / Celadon / Gold palette on a dark canvas. Logo: `public/brand/homelytics-logo-dark.webp`.
