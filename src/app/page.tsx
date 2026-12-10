"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { Member } from "@/lib/contracts/types";
import { useQuery } from "@/lib/data/hooks";
import { useSession } from "@/lib/session/session";
import { Avatar, Badge, EmptyState, LinkButton, PageSkeleton } from "@/components/ui";
import { DemoBanner } from "@/components/app/DemoBanner";
import { Logo } from "@/components/app/Logo";
import { QueryBoundary } from "@/components/app/QueryBoundary";

function ProfileCard({ member, onPick }: { member: Member; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="group flex min-h-24 flex-col items-center gap-2 rounded-card border border-line bg-raised p-4 text-center shadow-card lift"
    >
      <Avatar member={member} size="lg" />
      <span className="text-lg font-bold text-forest-900">{member.name}</span>
      <Badge tone={member.role === "parent" ? "brand" : "sun"}>{member.role === "parent" ? "Parent" : `Child · age ${member.age}`}</Badge>
    </button>
  );
}

/** Profile picker = demo-mode family session (not real authentication). */
export default function ProfilePicker() {
  const router = useRouter();
  const { memberId, signIn } = useSession();
  const q = useQuery(async (r) => ({ household: await r.getHousehold(), members: await r.listMembers() }));

  // Returning visitor with a saved profile: go straight to their home.
  useEffect(() => {
    if (q.status !== "ready" || !memberId) return;
    const me = q.data.members.find((m) => m.id === memberId);
    if (me) router.replace(me.role === "parent" ? "/parent" : "/child");
  }, [q, memberId, router]);

  const pick = (m: Member) => {
    signIn(m.id);
    router.push(m.role === "parent" ? "/parent" : "/child");
  };

  return (
    <div className="min-h-dvh">
      <DemoBanner />
      <main id="main" className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 py-8 sm:py-12">
        <Logo className="w-64 sm:w-80" priority />
        <QueryBoundary query={q}>
          {({ household, members }) => {
            if (members.length === 0) {
              return (
                <EmptyState
                  icon="🏡"
                  title="Let's set up your family"
                  description="Add the people in your home. It takes about a minute."
                  action={<LinkButton href="/onboarding">Start family setup</LinkButton>}
                />
              );
            }
            const parents = members.filter((m) => m.role === "parent");
            const kids = members.filter((m) => m.role === "child");
            return (
              <>
                <div className="text-center">
                  <h1 className="text-3xl font-extrabold text-forest-900">Who&apos;s using Homelytics?</h1>
                  <p className="mt-1 text-ink-soft">{household.name}. Pick your profile to continue.</p>
                </div>
                <section aria-labelledby="kids" className="w-full">
                  <h2 id="kids" className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-muted">Children</h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {kids.map((m) => <ProfileCard key={m.id} member={m} onPick={() => pick(m)} />)}
                  </div>
                </section>
                <section aria-labelledby="parents" className="w-full">
                  <h2 id="parents" className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-muted">Parents</h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {parents.map((m) => <ProfileCard key={m.id} member={m} onPick={() => pick(m)} />)}
                  </div>
                </section>
                <Link href="/onboarding" className="text-sm font-semibold text-forest-700 underline underline-offset-4">
                  Set up my own family
                </Link>
              </>
            );
          }}
        </QueryBoundary>
        {q.status === "loading" && <span className="sr-only"><PageSkeleton /></span>}
      </main>
    </div>
  );
}
