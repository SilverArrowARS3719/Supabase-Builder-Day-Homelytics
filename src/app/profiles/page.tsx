"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { Member } from "@/lib/contracts/types";
import { useQuery } from "@/lib/data/hooks";
import { useSession } from "@/lib/session/session";
import { useAuth } from "@/lib/session/auth";
import { Avatar, Badge, EmptyState, LinkButton } from "@/components/ui";
import { DemoBanner } from "@/components/app/DemoBanner";
import { Logo } from "@/components/app/Logo";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { InstallHint } from "@/components/app/InstallHint";

function ProfileCard({ member, onPick }: { member: Member; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="group flex min-h-24 flex-col items-center gap-2.5 rounded-card border border-line bg-raised p-5 text-center shadow-card lift"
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
  const { account, ready, logOut } = useAuth();
  const q = useQuery(async (r) => ({ household: await r.getHousehold(), members: await r.listMembers() }));

  // No family account yet: start at the hero.
  useEffect(() => {
    if (ready && !account) router.replace("/");
  }, [ready, account, router]);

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
      <main id="main" className="mx-auto flex max-w-3xl flex-col items-center gap-8 px-6 pb-[calc(3rem+var(--sab))] pt-10 sm:py-14">
        <Logo className="w-56 sm:w-72" priority />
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
                  <p className="mt-2 text-ink-soft">{household.name}. Pick your profile to continue.</p>
                </div>
                {kids.length > 0 && (
                  <section aria-labelledby="kids" className="w-full">
                    <h2 id="kids" className="mb-4 text-sm font-bold uppercase tracking-wide text-ink-muted">Children</h2>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                      {kids.map((m) => <ProfileCard key={m.id} member={m} onPick={() => pick(m)} />)}
                    </div>
                  </section>
                )}
                <section aria-labelledby="parents" className="w-full">
                  <h2 id="parents" className="mb-4 text-sm font-bold uppercase tracking-wide text-ink-muted">Grown-ups</h2>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {parents.map((m) => <ProfileCard key={m.id} member={m} onPick={() => pick(m)} />)}
                  </div>
                </section>
                <InstallHint />
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
                  {account && <span className="text-ink-muted">Signed in as {account.email}</span>}
                  <button type="button" onClick={async () => { await logOut(); router.push("/"); }} className="font-semibold text-gold-400 underline underline-offset-4">Log out</button>
                </div>
              </>
            );
          }}
        </QueryBoundary>
      </main>
    </div>
  );
}
