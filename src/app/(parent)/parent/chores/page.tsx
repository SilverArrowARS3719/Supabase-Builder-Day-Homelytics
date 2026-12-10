"use client";

import Link from "next/link";
import { useQuery } from "@/lib/data/hooks";
import { recurrenceLabel } from "@/lib/format";
import { Badge, Card, EmptyState, LinkButton, PageHeader, PointsChip, StatusPill } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";

export default function ChoresPage() {
  const q = useQuery((r) => r.listChores());
  return (
    <>
      <PageHeader title="Chores" subtitle="The household's chore library. Plan them into the week from the planner." action={<LinkButton href="/parent/chores/new">+ New chore</LinkButton>} />
      <QueryBoundary query={q}>
        {(chores) =>
          chores.length === 0 ? (
            <EmptyState icon="🧹" title="No chores yet" description="Create your first chore with a quality checklist." action={<LinkButton href="/parent/chores/new">Create a chore</LinkButton>} />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {chores.map((c) => (
                <li key={c.id}>
                  <Link href={`/parent/chores/${c.id}`} className="block h-full">
                    <Card className="h-full lift">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-lg font-bold text-forest-900">{c.name}</h2>
                        <PointsChip points={c.rewardPoints} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{c.description || "No description"}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Badge tone="brand">{c.room}</Badge>
                        <Badge>Effort {c.effortPoints}</Badge>
                        <Badge>{recurrenceLabel(c.recurrence)}</Badge>
                        {c.recurrence.kind !== "none" && c.recurrence.status !== "active" && <StatusPill status={c.recurrence.status} />}
                        {c.evidenceRequired && <Badge tone="info">Evidence</Badge>}
                      </div>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryBoundary>
    </>
  );
}
