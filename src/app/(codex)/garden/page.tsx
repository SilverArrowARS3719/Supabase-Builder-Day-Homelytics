"use client";

import { Avatar, Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useQuery } from "@/lib/data/hooks";
import { addDays, formatDay, startOfWeek, todayString } from "@/lib/dates";
import type { Member, WorkloadSummary } from "@/lib/contracts/types";

const BLOOMS = ["🌻", "🌷", "🌼", "🌿", "🪴", "🌺"];

function stage(completed: number) {
  if (completed <= 0) return { title: "Ready for the first sprout", line: "The garden is waiting. Any helpful moment from anyone helps it grow." };
  if (completed < 8) return { title: "New shoots", line: "A few helpful moments are already in the soil. Keep going together." };
  if (completed < 20) return { title: "The garden is blooming", line: "Look what the household grew. Every person who helped is part of it." };
  return { title: "A full, shared garden", line: "This week’s effort filled the garden. It belongs to the whole family." };
}

export default function GardenPage() {
  const q = useQuery(async (r) => {
    const start = startOfWeek(todayString());
    const end = addDays(start, 6);
    const [members, workload] = await Promise.all([r.listMembers(), r.getWorkload(start, end)]);
    return { start, end, members, workload };
  });

  return (
    <>
      <PageHeader
        title="Family garden"
        subtitle="A shared corner that grows with helpful moments. Nobody carries the garden alone, and nobody is ranked."
      />
      <QueryBoundary query={q}>
        {({ start, end, members, workload }) => <Garden start={start} end={end} members={members} workload={workload} />}
      </QueryBoundary>
    </>
  );
}

function Garden({
  start,
  end,
  members,
  workload,
}: {
  start: string;
  end: string;
  members: Member[];
  workload: WorkloadSummary[];
}) {
  const kids = members.filter((m) => m.role === "child");
  const byId = new Map(workload.map((w) => [w.memberId, w]));
  const rows = kids.map((member) => ({ member, work: byId.get(member.id) }));
  const completed = rows.reduce((sum, row) => sum + (row.work?.completedEffort ?? 0), 0);
  const assigned = rows.reduce((sum, row) => sum + (row.work?.assignedEffort ?? 0), 0);
  const moments = rows.reduce((sum, row) => sum + (row.work?.completedCount ?? 0), 0);
  const mood = stage(completed);
  const goal = Math.max(assigned, completed, 6);
  const helped = rows.filter((row) => (row.work?.completedCount ?? 0) > 0).length;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]">
      <Card className="relative min-h-[340px] overflow-hidden border-celadon-600/30 bg-gradient-to-b from-indigo-700 via-indigo-900 to-[#101c14] p-0">
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-5 sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-400">{mood.title}</p>
            <h2 className="mt-2 text-2xl font-extrabold text-heading">{mood.line.split(".")[0]}</h2>
            <p className="mt-1 max-w-md text-sm text-ink-soft">{formatDay(start)} – {formatDay(end)}</p>
          </div>
          <span className="rounded-full bg-indigo-950/70 px-3 py-1.5 text-xs font-bold text-celadon-100">This week</span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[46%] rounded-t-[50%] bg-celadon-600/25" />
        <div className="absolute inset-x-0 bottom-0 h-[30%] rounded-t-[46%] bg-celadon-500/30" />
        <div className="absolute inset-x-4 bottom-24 flex items-end justify-around sm:inset-x-10">
          {rows.length === 0 ? (
            <span className="text-6xl" aria-hidden>🌱</span>
          ) : (
            rows.map((row, index) => {
              const effort = row.work?.completedEffort ?? 0;
              const size = effort === 0 ? "text-4xl" : effort < 8 ? "text-5xl" : "text-6xl";
              return (
                <span key={row.member.id} className={`${size} drop-shadow-md`} title={`${row.member.name}: ${effort} effort completed`}>
                  {BLOOMS[index % BLOOMS.length]}
                </span>
              );
            })
          )}
        </div>
        <div className="absolute bottom-4 left-4 right-4 rounded-card border border-white/10 bg-indigo-950/80 p-4 backdrop-blur sm:bottom-5 sm:left-6 sm:right-6">
          <div className="mb-2 flex items-center justify-between gap-3 text-sm">
            <p className="font-bold text-heading">Shared progress</p>
            <p className="text-ink-muted">{completed} of {goal} effort</p>
          </div>
          <ProgressBar value={completed} max={goal} label="Family garden progress this week" />
        </div>
      </Card>

      <div className="flex flex-col gap-4">
        <Card className="bg-indigo-950 text-celadon-50">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-400">Together</p>
          <p className="mt-2 font-display text-4xl font-extrabold text-heading">{moments}</p>
          <p className="text-sm text-ink-soft">chores celebrated this week</p>
          <div className="mt-4 flex items-center gap-3">
            <div className="flex -space-x-2">
              {kids.slice(0, 4).map((member) => (
                <Avatar key={member.id} member={member} size="sm" />
              ))}
            </div>
            <p className="text-xs text-ink-muted">{helped === 0 ? "Room for everyone’s first step" : `${helped} of ${kids.length} children helped`}</p>
          </div>
        </Card>
        <Card>
          <h2 className="text-lg font-extrabold text-heading">Who helped</h2>
          <p className="mt-1 text-sm text-ink-muted">Shown in family order, not as a contest.</p>
          {rows.length === 0 ? (
            <EmptyState className="mt-3 border-0 bg-transparent px-0" icon="🌱" title="No children yet" description="Add a child profile and their effort will grow a plant here." />
          ) : (
            <ul className="mt-3 space-y-3">
              {rows.map((row, index) => {
                const done = row.work?.completedEffort ?? 0;
                const planned = row.work?.assignedEffort ?? 0;
                return (
                  <li key={row.member.id} className="flex items-center gap-3">
                    <span className="grid size-11 place-items-center rounded-2xl bg-raised text-xl" aria-hidden>{BLOOMS[index % BLOOMS.length]}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-heading">{row.member.name}</p>
                      <p className="text-xs text-ink-muted">{done} effort completed · {planned} planned</p>
                    </div>
                    <Avatar member={row.member} size="sm" />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
