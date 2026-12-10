"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { eligibilityLabel } from "@/lib/contracts/eligibility";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { formatDay, todayString } from "@/lib/dates";
import { recurrenceLabel } from "@/lib/format";
import { useMe } from "@/lib/session/session";
import { Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, PageHeader, PointsChip, StatusPill } from "@/components/ui";
import { ChoreForm } from "@/components/app/ChoreForm";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

export default function ChoreDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const repo = useRepository();
  const me = useMe();
  const { run } = useAction();
  const [editing, setEditing] = useState(false);
  const [archive, setArchive] = useState(false);
  const q = useQuery(async (r) => ({
    chore: await r.getChore(id),
    members: await r.listMembers(),
    upcoming: await r.listAssignments({ from: todayString() }),
  }), [id]);

  return (
    <QueryBoundary query={q}>
      {({ chore, members, upcoming }) => {
        const kids = members.filter((m) => m.role === "child");
        const mine = upcoming.filter((a) => a.choreId === chore.id && a.status !== "cancelled");
        if (editing) {
          return (
            <>
              <PageHeader title={`Edit: ${chore.name}`} />
              <ChoreForm
                initial={chore}
                kids={kids}
                submitLabel="Save changes"
                onCancel={() => setEditing(false)}
                onSubmit={async (v) => { await repo.updateChore(chore.id, v, me.id); setEditing(false); }}
              />
            </>
          );
        }
        const r = chore.recurrence;
        return (
          <>
            <p className="mb-2"><Link href="/parent/chores" className="text-sm font-semibold text-forest-700 underline underline-offset-4">← All chores</Link></p>
            <PageHeader
              title={chore.name}
              subtitle={chore.description}
              action={<div className="flex gap-2"><Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button><Button variant="danger" onClick={() => setArchive(true)}>Delete</Button></div>}
            />
            <div className="grid gap-5 md:grid-cols-2">
              <Card>
                <CardHeader title="Details" />
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="brand">{chore.room}</Badge>
                  <Badge>Effort {chore.effortPoints}</Badge>
                  {chore.estimatedMinutes && <Badge>~{chore.estimatedMinutes} min</Badge>}
                  <PointsChip points={chore.rewardPoints} />
                  <Badge tone={chore.requiresReview ? "info" : "neutral"}>{chore.requiresReview ? "Parent reviews" : "Auto-approved"}</Badge>
                  {chore.evidenceRequired && <Badge tone="info">Evidence required</Badge>}
                </div>
              </Card>
              <Card>
                <CardHeader title="Schedule" subtitle={recurrenceLabel(r)} />
                {r.kind === "none" ? (
                  <p className="text-sm text-ink-muted">This chore doesn&apos;t repeat.</p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={r.status} />
                    {r.status === "active" && <Button size="sm" variant="secondary" onClick={() => run(() => repo.setRecurrenceStatus(chore.id, "paused", me.id), "Schedule paused")}>Pause</Button>}
                    {r.status === "paused" && <Button size="sm" variant="secondary" onClick={() => run(() => repo.setRecurrenceStatus(chore.id, "active", me.id), "Schedule resumed")}>Resume</Button>}
                    {r.status !== "ended" && <Button size="sm" variant="danger" onClick={() => run(() => repo.setRecurrenceStatus(chore.id, "ended", me.id), "Schedule ended")}>End</Button>}
                  </div>
                )}
              </Card>
              <Card>
                <CardHeader title="Quality checklist" subtitle="What “done well” looks like." />
                <ul className="flex flex-col gap-1.5">
                  {chore.checklist.map((c) => <li key={c.id} className="flex gap-2"><span aria-hidden>☑️</span>{c.text}</li>)}
                </ul>
              </Card>
              <Card>
                <CardHeader title="Suitability" subtitle={chore.eligibility.suggestedMinAge ? `Suggested age ${chore.eligibility.suggestedMinAge}+` : "No age hint"} />
                <ul className="flex flex-col gap-2">
                  {kids.map((k) => (
                    <li key={k.id} className="flex items-center gap-2"><Avatar member={k} size="sm" /><span className="flex-1 font-semibold">{k.name}</span><span className="text-sm text-ink-muted">{eligibilityLabel(chore, k)}</span></li>
                  ))}
                </ul>
              </Card>
              <Card className="md:col-span-2">
                <CardHeader title="Upcoming" />
                {mine.length === 0 ? <p className="text-sm text-ink-muted">Not planned yet. Use the planner to assign it.</p> : (
                  <ul className="flex flex-col gap-2">
                    {mine.slice(0, 8).map((a) => {
                      const m = members.find((x) => x.id === a.assigneeId);
                      return <li key={a.id} className="flex items-center gap-2">{m && <Avatar member={m} size="sm" />}<span className="flex-1">{m?.name} · {formatDay(a.dueDate)}</span><StatusPill status={a.status} /></li>;
                    })}
                  </ul>
                )}
              </Card>
            </div>
            <ConfirmDialog open={archive} title={`Delete “${chore.name}”?`} description="It's removed from your chore list and from upcoming plans. Anything already submitted, and all points history, stays on record." confirmLabel="Delete chore" tone="danger" onCancel={() => setArchive(false)} onConfirm={async () => { const ok = await run(() => repo.archiveChore(chore.id, me.id), "Chore deleted"); setArchive(false); if (ok) router.push("/parent/chores"); }} />
          </>
        );
      }}
    </QueryBoundary>
  );
}
