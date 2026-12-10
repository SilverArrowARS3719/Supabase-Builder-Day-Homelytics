"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "../supabase/client";

/**
 * Household ACCOUNT (the grown-up who signs up). Separate from the per-person
 * profile switcher (session.tsx).
 *
 * - Supabase configured (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY): real Supabase Auth
 *   (email + password). Family data still uses the demo repository until the
 *   Supabase repository is wired in (see HANDOFF.md).
 * - Not configured: DEMO account stored on this device only. The password is
 *   SHA-256 hashed, never stored in plain text. This is not real security.
 */
export interface Account {
  name: string;
  email: string;
  demo: boolean;
}

const ACCOUNT_KEY = "homelytics.account";
const SIGNED_IN_KEY = "homelytics.auth.signedIn";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

interface StoredAccount extends Account {
  passwordHash: string;
}

async function hash(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const normalize = (email: string) => email.trim().toLowerCase();

function readStored(): StoredAccount | null {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_KEY);
    return raw ? (JSON.parse(raw) as StoredAccount) : null;
  } catch {
    return null;
  }
}

let snapshotCache: { raw: string | null; signed: string | null; value: Account | null } = { raw: null, signed: null, value: null };
function getSnapshot(): Account | null {
  const raw = window.localStorage.getItem(ACCOUNT_KEY);
  const signed = window.localStorage.getItem(SIGNED_IN_KEY);
  if (raw === snapshotCache.raw && signed === snapshotCache.signed) return snapshotCache.value;
  let value: Account | null = null;
  if (raw && signed) {
    const s = JSON.parse(raw) as StoredAccount;
    if (normalize(s.email) === signed) value = { name: s.name, email: s.email, demo: s.demo };
  }
  snapshotCache = { raw, signed, value };
  return value;
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export type AuthResult = { ok: true; needsConfirmation?: boolean } | { ok: false; error: string };

interface AuthValue {
  account: Account | null;
  /** false during server render / first paint, before localStorage is read */
  ready: boolean;
  usingSupabase: boolean;
  signUp: (input: { name: string; email: string; password: string }) => Promise<AuthResult>;
  logIn: (input: { email: string; password: string }) => Promise<AuthResult>;
  startDemo: () => void;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

function validate(input: { email: string; password: string; name?: string }, signup: boolean): string | null {
  if (signup && !input.name?.trim()) return "What should we call you?";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return "Enter a valid email address.";
  if (input.password.length < 8) return "Use at least 8 characters for your password.";
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const account = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const usingSupabase = isSupabaseConfigured();

  const remember = useCallback(async (a: Account, password: string) => {
    window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ ...a, passwordHash: await hash(password) }));
    window.localStorage.setItem(SIGNED_IN_KEY, normalize(a.email));
    emit();
  }, []);

  const signUp = useCallback<AuthValue["signUp"]>(async (input) => {
    const err = validate(input, true);
    if (err) return { ok: false, error: err };
    const sb = usingSupabase ? getSupabaseBrowserClient() : null;
    if (sb) {
      const { data, error } = await sb.auth.signUp({ email: input.email.trim(), password: input.password, options: { data: { name: input.name.trim() } } });
      if (error) return { ok: false, error: error.message };
      await remember({ name: input.name.trim(), email: input.email.trim(), demo: false }, input.password);
      return { ok: true, needsConfirmation: !data.session };
    }
    await remember({ name: input.name.trim(), email: input.email.trim(), demo: true }, input.password);
    return { ok: true };
  }, [usingSupabase, remember]);

  const logIn = useCallback<AuthValue["logIn"]>(async (input) => {
    const err = validate(input, false);
    if (err) return { ok: false, error: err };
    const sb = usingSupabase ? getSupabaseBrowserClient() : null;
    if (sb) {
      const { data, error } = await sb.auth.signInWithPassword({ email: input.email.trim(), password: input.password });
      if (error) return { ok: false, error: error.message };
      const name = (data.user?.user_metadata?.name as string | undefined) ?? input.email.split("@")[0];
      await remember({ name, email: input.email.trim(), demo: false }, input.password);
      return { ok: true };
    }
    const stored = readStored();
    if (!stored || normalize(stored.email) !== normalize(input.email)) return { ok: false, error: "We couldn't find an account with that email on this device. Try signing up." };
    if (stored.passwordHash !== (await hash(input.password))) return { ok: false, error: "That password doesn't match. Try again." };
    window.localStorage.setItem(SIGNED_IN_KEY, normalize(stored.email));
    emit();
    return { ok: true };
  }, [usingSupabase, remember]);

  const startDemo = useCallback(() => {
    window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ name: "Demo family", email: "demo@homelytics.app", demo: true, passwordHash: "" }));
    window.localStorage.setItem(SIGNED_IN_KEY, "demo@homelytics.app");
    emit();
  }, []);

  const logOut = useCallback(async () => {
    const sb = usingSupabase ? getSupabaseBrowserClient() : null;
    if (sb) await sb.auth.signOut().catch(() => undefined);
    window.localStorage.removeItem(SIGNED_IN_KEY);
    window.localStorage.removeItem("homelytics.session.memberId");
    emit();
  }, [usingSupabase]);

  const value = useMemo(() => ({ account, ready, usingSupabase, signUp, logIn, startDemo, logOut }), [account, ready, usingSupabase, signUp, logIn, startDemo, logOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}
