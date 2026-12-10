import type { NextConfig } from "next";

/**
 * Shared Next.js config (landed on main by Claude / work/claude).
 *
 * Env contract: AGENTS.md / .env.example use plain names (SUPABASE_URL,
 * SUPABASE_ANON_KEY). Only the URL + anon key are exposed to the browser,
 * remapped to NEXT_PUBLIC_*. SUPABASE_SERVICE_ROLE_KEY is intentionally NOT
 * mapped: it is server-only and must never reach client code.
 */
const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ?? "",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
