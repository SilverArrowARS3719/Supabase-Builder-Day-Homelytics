"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { eligibilityLabel, isEligible } from "@/lib/contracts/eligibility";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { formatDay, todayString } from "@/lib/dates";
import { useMe } from "@/lib/session/session";
import { Avatar, Badge, Button, Card, CardHeader, Modal, PageHeader, PointsChip, StatusPill, useToast } from "@/components/ui";
import { MemberForm } from "@/components/app/MemberForm";
import { QueryBoundary } from "@/components/app/QueryBoundary";

export default function MemberProfilePage() {
  const { id } = useParams<{ id: string }>();
  const repo = useRepository();
  const me = useMe();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const q = useQuery(async (r) => {
    const members = await r.listMembers();
    const member = members.find((m) => m.id === id);
    if (!member) throw new Error("That profile could not be found.");
    const [chores, assignments, balance] = await Promise.all([
      r.listChores(),
      r.listAssignments({ memberId: id, from: todayString() }),
      member.role === "child" ? r.getBalance(id) : Promise.resolve(0),
    ]);
    return { member, chores, assignments: assignments.filter((a) => a.status !== "cancelled"), balance };
  }, [id]);

  return (
    <QueryBoundary query={q}>
      {({ member, chores, assignments, balance }) => (
        <>
          <p className="mb-2"><Link href="/parent/family" className="text-sm font-semibold text-forest-700 underline underline-offset-4">← Family</Link></p>
          <PageHeader title={<span className="flex items-center gap-3"><Avatar member={member} size="lg" />{member.name}</span>} subtitle={member.role === "parent" ? "Parent · household administrator" : `Child · age ${member.age}`} action={<Button variant="secondary" onClick={() => setEditing(true)}>Edit profile</Button>} />
          {member.role === "child" ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Card><CardHeader title="Points balance" /><PointsChip points={balance} className="text-lg" /></Card>
              <Card>
                <CardHeader title="Coming up" />
                {assignments.length === 0 ? <p className="text-sm text-ink-muted">Nothing planned.</p> : <ul className="flex flex-col gap-2">{assignments.slice(0, 6).map((a) => <li key={a.id} className="flex items-center gap-2"><span className="flex-1">{chores.find((c) => c.id === a.choreId)?.name} <span className="text-ink-muted">· {formatDay(a.dueDate)}</span></span><StatusPill status={a.status} /></li>)}</ul>}
              </Card>
              <Card className="md:col-span-2">
                <CardHeader title="Chore suitability" subtitle={`Age ${member.age} is just a hint. “Parent-approved” and “not suitable” are your decisions, set on each chore.`} />
                <ul className="divide-y divide-line">
                  {chores.map((c) => {
                    const ok = isEligible(c, member);
                    return (
                      <li key={c.id} className="flex flex-wrap items-center gap-2 py-2.5">
                        <Link href={`/parent/chores/${c.id}`} className="flex-1 font-semibold text-forest-900 hover:underline">{c.name}</Link>
                        <span className="text-sm text-ink-muted">{eligibilityLabel(c, member)}</span>
                        <Badge tone={ok ? "success" : "danger"}>{ok ? "Can be assigned" : "Won't be assigned"}</Badge>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </div>
          ) : (
            <Card><p className="text-ink-soft">Parents can create chores, plan the week, review work, set reward targets and change household rules.</p></Card>
          )}
          <Modal open={editing} onClose={() => setEditing(false)} title="Edit profile">
            <MemberForm initial={member} lockRole submitLabel="Save" onCancel={() => setEditing(false)} onSubmit={async (v) => { await repo.updateMember(member.id, v, me.id); toast.success("Profile saved"); setEditing(false); }} />
          </Modal>
        </>
      )}
    </QueryBoundary>
  );
}
