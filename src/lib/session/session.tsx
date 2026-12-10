"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { Member } from "../contracts/types";
import { useQuery } from "../data/hooks";

/**
 * DEMO-ONLY profile session. The "who am I" choice lives in localStorage and
 * is NOT authentication. Route guards in the UI only redirect for a tidy
 * demo; production access control must be enforced server/database-side (RLS).
 */
const KEY = "homelytics.session.memberId";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}
const getSnapshot = () => window.localStorage.getItem(KEY);
const getServerSnapshot = () => null;

interface SessionValue {
  memberId: string | null;
  signIn: (memberId: string) => void;
  signOut: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const memberId = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const signIn = useCallback((id: string) => {
    window.localStorage.setItem(KEY, id);
    listeners.forEach((l) => l());
  }, []);
  const signOut = useCallback(() => {
    window.localStorage.removeItem(KEY);
    listeners.forEach((l) => l());
  }, []);
  const value = useMemo(() => ({ memberId, signIn, signOut }), [memberId, signIn, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(SessionContext);
  if (!v) throw new Error("useSession must be used inside <SessionProvider>");
  return v;
}

export type CurrentMemberState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "ready"; member: Member; members: Member[] };

/** Resolves the signed-in demo profile against the household's members. */
export function useCurrentMember(): CurrentMemberState {
  const { memberId } = useSession();
  const q = useQuery((r) => r.listMembers());
  if (q.status === "loading") return { status: "loading" };
  if (q.status === "error") return { status: "signed-out" };
  const member = q.data.find((m) => m.id === memberId);
  if (!member) return { status: "signed-out" };
  return { status: "ready", member, members: q.data };
}

const MeContext = createContext<Member | null>(null);

/** Provided by <AppFrame> once the signed-in member is resolved. */
export function MeProvider({ member, children }: { member: Member; children: ReactNode }) {
  return <MeContext.Provider value={member}>{children}</MeContext.Provider>;
}

/** For pages rendered inside <AppFrame>: the signed-in member (never null there). */
export function useMe(): Member {
  const m = useContext(MeContext);
  if (!m) throw new Error("useMe must be used inside <AppFrame> (signed-in area)");
  return m;
}
