"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { Role } from "@/lib/contracts/types";
import { MeProvider, useCurrentMember } from "@/lib/session/session";
import { PageSkeleton } from "@/components/ui";
import { AppShell } from "./AppShell";

/**
 * Wrap any signed-in page (including other workstreams' /garden, /timeline ...)
 * in <AppFrame> to get the role-aware navigation shell + a demo-only guard.
 * `role` restricts the page to one role; omit for pages both roles can open.
 * (UI redirect only: real authorization must be enforced server/database-side.)
 */
export function AppFrame({ role, children }: { role?: Role; children: ReactNode }) {
  const router = useRouter();
  const me = useCurrentMember();

  useEffect(() => {
    if (me.status === "signed-out") router.replace("/");
    if (me.status === "ready" && role && me.member.role !== role) {
      router.replace(me.member.role === "parent" ? "/parent" : "/child");
    }
  }, [me, role, router]);

  if (me.status !== "ready" || (role && me.member.role !== role)) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <PageSkeleton />
      </div>
    );
  }
  return (
    <MeProvider member={me.member}>
      <AppShell member={me.member}>{children}</AppShell>
    </MeProvider>
  );
}
