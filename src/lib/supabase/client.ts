import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser Supabase client. ANON KEY ONLY (safe in the browser because access is
 * controlled by Row Level Security). The service-role key must never be used
 * here: privileged operations belong in server-side functions.
 *
 * Returns null when env vars are not configured, so the app still runs in
 * demo mode with the in-memory DemoRepository.
 */
let cached: SupabaseClient | null | undefined;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (cached !== undefined) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  cached = url && anon ? createClient(url, anon) : null;
  return cached;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
