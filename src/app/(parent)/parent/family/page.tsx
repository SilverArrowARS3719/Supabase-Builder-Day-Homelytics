"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { useMe } from "@/lib/session/session";
import { Avatar, Badge, Button, Card, Modal, PageHeader, PointsChip, useToast } from "@/components/ui";
import { MemberForm } from "@/components/app/MemberForm";
import { QueryBoundary } from "@/components/app/QueryBoundary";

export default function FamilyPage() {
  const repo = useRepository();
  const me = useMe();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const q = useQuery(async (r) => {
    const members = await r.listMembers();
    const balances = await Promise.all(members.filter((m) => m.role === "child").map(async (m) => [m.id, await r.getBalance(m.id)] as const));
    return { household: await r.getHousehold(), members, balances: Object.fromEntries(balances) };
  });
  return (
    <>
      <PageHeader title="Family" subtitle="Profiles, ages and what each child is suited to. You're always in charge of what's suitable." action={<Button onClick={() => setAdding(true)}>+ Add member</Button>} />
      <QueryBoundary query={q}>
        {({ household, members, balances }) => (
          <>
            <p className="mb-3 font-semibold text-ink-soft">{household.name}</p>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {members.map((m) => (
                <li key={m.id}>
                  <Link href={`/parent/family/${m.id}`}>
                    <Card className="flex items-center gap-3 lift">
                      <Avatar member={m} size="lg" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-lg font-bold text-forest-900">{m.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5"><Badge tone={m.role === "parent" ? "brand" : "sun"}>{m.role === "parent" ? "Parent" : `Child · age ${m.age}`}</Badge>{m.role === "child" && <PointsChip points={balances[m.id] ?? 0} />}</div>
                      </div>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
            <Modal open={adding} onClose={() => setAdding(false)} title="Add a family member">
              <MemberForm seed={members.length} submitLabel="Add member" onCancel={() => setAdding(false)} onSubmit={async (v) => { await repo.createMember(v, me.id); toast.success(`${v.name} added`); setAdding(false); }} />
            </Modal>
          </>
        )}
      </QueryBoundary>
    </>
  );
}
