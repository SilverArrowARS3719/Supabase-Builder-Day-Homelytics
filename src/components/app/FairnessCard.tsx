"use client";

import { useQuery } from "@/lib/data/hooks";
import { addDays } from "@/lib/dates";
import { useRepository } from "@/lib/data/provider";
import { useMe } from "@/lib/session/session";
import { isEligible } from "@/lib/contracts/eligibility";
import { Avatar, Button, Card, CardHeader, Skeleton } from "@/components/ui";
import { useAction } from "./useAction";

/**
 * Fairness dashboard (AGENTS.md section 7): workload by effort, not task count.
 * Decision support only: no ranking, children shown alphabetically, parent
 * always has the final say.
 */
export function FairnessCard({ weekStart }: { weekStart: string }) {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const q = useQuery(async (r) => {
    const weeks = [-3, -2, -1, 0].map((n) => addDays(weekStart, n * 7));
    const [members, chores, assignments, ...loads] = await Promise.all([
      r.listMembers(),
      r.listChores(),
      r.listAssignments({ from: weekStart, to: addDays(weekStart, 6) }),
      ...weeks.map((w) => r.getWorkload(w, addDays(w, 6))),
    ]);
    return { members, chores, assignments, weeks, loads };
  }, [weekStart]);

  if (q.status !== "ready") return <Card><CardHeader title="Fairness this week" /><Skeleton className="h-28" /></Card>;
  const { members, chores, assignments, loads } = q.data;
  const kids = members.filter((m) => m.role === "child").sort((a, b) => a.name.localeCompare(b.name));
  const current = loads[loads.length - 1];
  const rows = kids.map((k) => ({ kid: k, w: current.find((x) => x.memberId === k.id) ?? { memberId: k.id, assignedEffort: 0, completedEffort: 0, assignedCount: 0, completedCount: 0 } }));
  const maxEffort = Math.max(1, ...loads.flat().map((w) => w.assignedEffort));

  // Rebalance suggestion: move one unpinned chore from the heaviest to the lightest child.
  const sorted = [...rows].sort((a, b) => b.w.assignedEffort - a.w.assignedEffort);
  const heavy = sorted[0];
  const light = sorted[sorted.length - 1];
  let suggestion: { assignmentId: string; choreName: string; from: string; to: string; toId: string } | null = null;
  if (heavy && light && heavy.kid.id !== light.kid.id && heavy.w.assignedEffort - light.w.assignedEffort >= 4) {
    const movable = assignments
      .filter((a) => a.assigneeId === heavy.kid.id && !a.fixed && a.status === "assigned")
      .map((a) => ({ a, c: chores.find((c) => c.id === a.choreId)! }))
      .filter(({ c }) => c && isEligible(c, light.kid) && c.effortPoints <= heavy.w.assignedEffort - light.w.assignedEffort)
      .sort((x, y) => y.c.effortPoints - x.c.effortPoints || x.a.id.localeCompare(y.a.id))[0];
    if (movable) suggestion = { assignmentId: movable.a.id, choreName: movable.c.name, from: heavy.kid.name, to: light.kid.name, toId: light.kid.id };
  }

  return (
    <Card>
      <CardHeader
        title="Fairness this week"
        subtitle="Workload is measured in effort points (how big each chore is), not just how many chores. It's a guide; you know your family best."
      />
      {rows.length === 0 ? <p className="text-sm text-ink-muted">Add children to see workload.</p> : (
        <ul className="flex flex-col gap-4">
          {rows.map(({ kid, w }, idx) => (
            <li key={kid.id}>
              <div className="mb-1 flex items-center gap-2">
                <Avatar member={kid} size="sm" />
                <span className="font-semibold">{kid.name}</span>
                <span className="ml-auto text-sm text-ink-soft">
                  {w.assignedEffort} assigned · {w.completedEffort} completed
                </span>
              </div>
              <div
                role="img"
                aria-label={`${kid.name}: ${w.assignedEffort} effort points assigned, ${w.completedEffort} completed`}
                className="relative h-3 overflow-hidden rounded-full bg-indigo-700 ring-1 ring-inset ring-line"
              >
                <div className="absolute inset-y-0 left-0 origin-left animate-grow-x rounded-full bg-celadon-600/70" style={{ width: `${Math.min(100, (w.assignedEffort / Math.max(maxEffort, 10)) * 100)}%` }} />
                <div className="absolute inset-y-0 left-0 origin-left animate-grow-x rounded-full bg-gold-500" style={{ width: `${Math.min(100, (w.completedEffort / Math.max(maxEffort, 10)) * 100)}%` }} />
              </div>
              <div className="mt-1.5 flex items-end gap-1" aria-label={`${kid.name}'s last four weeks`} role="img">
                {loads.map((wk, i) => {
                  const v = wk.find((x) => x.memberId === kid.id)?.assignedEffort ?? 0;
                  return <span key={i} title={`${i === loads.length - 1 ? "This week" : `${loads.length - 1 - i} wk ago`}: ${v}`} className={i === loads.length - 1 ? "w-6 rounded-sm bg-forest-700" : "w-6 rounded-sm bg-forest-300"} style={{ height: `${Math.max(3, (v / maxEffort) * 24)}px` }} />;
                })}
                <span className="ml-1 text-[0.7rem] text-ink-muted">last 4 weeks{idx === 0 ? " (assigned effort)" : ""}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {suggestion && (
        <div className="mt-4 rounded-control bg-sun-50 p-3 ring-1 ring-sun-400/50">
          <p className="text-sm text-ink">
            <span className="font-semibold">Rebalance idea:</span> {suggestion.from} has noticeably more effort this week than {suggestion.to}. Moving “{suggestion.choreName}” to {suggestion.to} would even things out.
          </p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="accent" loading={busy} onClick={() => run(() => repo.reassign(suggestion!.assignmentId, suggestion!.toId, false, me.id), `Moved “${suggestion!.choreName}” to ${suggestion!.to}`)}>Move it</Button>
            <span className="self-center text-xs text-ink-muted">Or ignore this and keep things as they are.</span>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-muted">Pinned chores stay with the person you chose. Eligibility: {rows[0] ? "parent-set per chore" : ""}.</p>
    </Card>
  );
}
