"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { DEMO_SETUP_ACTOR, isDemoRepository } from "@/lib/data/demo/demo-repository";
import { useSession } from "@/lib/session/session";
import { Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, Modal, TextField, useToast } from "@/components/ui";
import { DemoBanner } from "@/components/app/DemoBanner";
import { Logo } from "@/components/app/Logo";
import { MemberForm } from "@/components/app/MemberForm";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

/** Family setup: name the household and add parents/children. Demo actor = setup. */
export default function OnboardingPage() {
  const router = useRouter();
  const repo = useRepository();
  const { signOut } = useSession();
  const toast = useToast();
  const { run } = useAction();
  const q = useQuery(async (r) => ({ household: await r.getHousehold(), members: await r.listMembers() }));
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [startOver, setStartOver] = useState(false);

  return (
    <div className="min-h-dvh">
      <DemoBanner />
      <main id="main" className="mx-auto max-w-2xl px-4 py-8">
        <Logo className="mx-auto mb-6 w-56" priority />
        <h1 className="mb-1 text-center text-3xl font-extrabold text-forest-900">Set up your family</h1>
        <p className="mb-6 text-center text-ink-soft">Add the people in your home. Ages help suggest suitable chores, and you always have the final say.</p>
        <QueryBoundary query={q}>
          {({ household, members }) => {
            const hasParent = members.some((m) => m.role === "parent");
            return (
              <div className="flex flex-col gap-4">
                <Card>
                  <CardHeader title="Family name" />
                  <div className="flex items-end gap-2">
                    <TextField label="Household name" value={name ?? household.name} onChange={(e) => setName(e.target.value)} className="flex-1" />
                    <Button variant="secondary" disabled={name === null || name === household.name} onClick={async () => { await run(() => repo.updateHousehold({ name: name ?? "" }), "Family name saved"); setName(null); }}>Save</Button>
                  </div>
                </Card>
                <Card>
                  <CardHeader title="Family members" subtitle="Parents manage the household. Children get their own simple view." action={<Button size="sm" onClick={() => setAdding(true)}>Add member</Button>} />
                  {members.length === 0 ? (
                    <p className="py-4 text-center text-ink-muted">No one yet. Add at least one parent to begin.</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {members.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 py-3">
                          <Avatar member={m} />
                          <span className="flex-1 font-semibold">{m.name}</span>
                          <Badge tone={m.role === "parent" ? "brand" : "sun"}>{m.role === "parent" ? "Parent" : `Child · ${m.age}`}</Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {isDemoRepository(repo) ? (
                    <Button variant="ghost" onClick={() => setStartOver(true)}>Start with a blank household</Button>
                  ) : <span />}
                  <Button size="lg" variant="accent" disabled={!hasParent} onClick={() => { signOut(); router.push("/"); }}>
                    {hasParent ? "Done: choose a profile" : "Add a parent to continue"}
                  </Button>
                </div>
                <Modal open={adding} onClose={() => setAdding(false)} title="Add a family member">
                  <MemberForm
                    submitLabel="Add member"
                    onCancel={() => setAdding(false)}
                    onSubmit={async (v) => { await repo.createMember(v, DEMO_SETUP_ACTOR); toast.success(`${v.name} added`); setAdding(false); }}
                  />
                </Modal>
                <ConfirmDialog
                  open={startOver}
                  title="Start with a blank household?"
                  description="This removes the sample family. Starter chores and rewards are kept so you have something to work with."
                  confirmLabel="Start blank"
                  tone="danger"
                  onCancel={() => setStartOver(false)}
                  onConfirm={() => { if (isDemoRepository(repo)) repo.reset({ mode: "blank", starters: true, householdName: "Our Family" }); signOut(); setStartOver(false); toast.success("Blank household ready. Add your family."); }}
                />
              </div>
            );
          }}
        </QueryBoundary>
      </main>
    </div>
  );
}
