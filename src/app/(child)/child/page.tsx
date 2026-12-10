"use client";

import Link from "next/link";
import { useQuery } from "@/lib/data/hooks";
import { addDays, formatDay, relativeDay, todayString } from "@/lib/dates";
import { useMe } from "@/lib/session/session";
import { AnimatedNumber, Avatar, Card, CardHeader, EmptyState, PageHeader, PointsChip, ProgressBar, StatusPill } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";

const CHEERS = [
  "Every bit of effort counts. Thanks for helping out!",
  "Small jobs, big difference for the whole family.",
  "Nice work this week. The home feels better with you in it.",
  "You're building great habits, one chore at a time.",
];

export default function ChildHome() {
  const me = useMe();
  const today = todayString();
  const q = useQuery(async (r) => {
    const [assignments, chores, balance, rewards, completions] = await Promise.all([
      r.listAssignments({ memberId: me.id, from: addDays(today, -3), to: addDays(today, 7) }),
      r.listChores({ includeArchived: true }),
      r.getBalance(me.id),
      r.listRewards(),
      r.listCompletions({ memberId: me.id }),
    ]);
    return { assignments: assignments.filter((a) => a.status !== "cancelled"), chores, balance, goals: rewards.filter((x) => x.forMemberId === me.id), completions };
  }, [me.id, today]);

  return (
    <QueryBoundary query={q}>
      {({ assignments, chores, balance, goals, completions }) => {
        const chore = (id: string) => chores.find((c) => c.id === id);
        const todo = assignments.filter((a) => (a.status === "assigned" || a.status === "redo") && a.dueDate <= today);
        const waiting = assignments.filter((a) => a.status === "submitted");
        const upcoming = assignments.filter((a) => a.status === "assigned" && a.dueDate > today);
        const recent = completions.filter((c) => c.status !== "submitted").slice(0, 3);
        const goal = goals[0];
        return (
          <>
            <PageHeader title={<span className="flex items-center gap-3"><Avatar member={me} size="lg" />Hi, {me.name}!</span>} subtitle={CHEERS[new Date().getDate() % CHEERS.length]} />
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="relative overflow-hidden border-gold-500/30 bg-gradient-to-br from-indigo-600 via-indigo-700 to-indigo-800">
                <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-celadon-500/15 blur-2xl" />
                <p className="relative text-sm font-semibold text-ink-soft">Your points</p>
                <p className="relative mt-1 text-5xl font-extrabold text-gold-500">⭐ <AnimatedNumber value={balance} /></p>
                {goal ? (
                  <div className="mt-4">
                    <p className="mb-1.5 text-sm text-ink-soft">Goal: {goal.emoji} {goal.title}</p>
                    <ProgressBar value={balance} max={goal.pointsCost} label={`Progress to ${goal.title}`} className="bg-indigo-900/70" />
                    <p className="mt-1.5 text-sm">{balance >= goal.pointsCost ? "You've reached your goal! 🎉" : `${goal.pointsCost - balance} points to go`}</p>
                  </div>
                ) : <Link href="/child/rewards" className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">Pick something to work towards →</Link>}
              </Card>
              <Card>
                <CardHeader title="To do" subtitle={`${todo.length === 0 ? "All done for now" : `${todo.length} to do`}`} />
                {todo.length === 0 ? <EmptyState icon="🌟" title="You're all set" description="Nothing to do right now. Want to help with something extra?" action={<Link href="/child/extra" className="font-semibold text-forest-700 underline underline-offset-4">Ask for an extra chore</Link>} className="border-0 bg-transparent py-4" /> : (
                  <ul className="flex flex-col gap-2">{todo.map((a) => (
                    <li key={a.id}><Link href={`/child/chores/${a.id}`} className="flex min-h-14 items-center gap-3 rounded-control border border-line bg-raised p-3 transition-colors hover:border-celadon-500">
                      <span aria-hidden className="text-2xl">{a.status === "redo" ? "🔁" : "🧹"}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-bold text-forest-900">{chore(a.choreId)?.name}</span><span className="text-xs text-ink-muted">{relativeDay(a.dueDate)}{a.status === "redo" ? " · another try" : ""}</span></span>
                      <PointsChip points={chore(a.choreId)?.rewardPoints ?? 0} />
                    </Link></li>))}
                  </ul>
                )}
              </Card>
              {waiting.length > 0 && (
                <Card><CardHeader title="Waiting for a parent" /><ul className="flex flex-col gap-2">{waiting.map((a) => <li key={a.id}><Link href={`/child/chores/${a.id}`} className="flex items-center gap-2"><span className="flex-1 font-semibold">{chore(a.choreId)?.name}</span><StatusPill status="submitted" /></Link></li>)}</ul></Card>
              )}
              {recent.length > 0 && (
                <Card>
                  <CardHeader title="Recent news" />
                  <ul className="flex flex-col gap-2">{recent.map((c) => (
                    <li key={c.id}><Link href={`/child/chores/${c.assignmentId}`} className="flex items-center gap-2 rounded-control p-1 hover:bg-forest-50"><span className="flex-1 font-semibold">{chore(c.choreId)?.name}</span>{c.status === "awarded" && c.decision ? <PointsChip points={c.decision.points} signed /> : <StatusPill status={c.status} />}</Link></li>))}
                  </ul>
                </Card>
              )}
              {upcoming.length > 0 && (
                <Card className="md:col-span-2">
                  <CardHeader title="Coming up this week" />
                  <ul className="grid gap-2 sm:grid-cols-2">{upcoming.map((a) => <li key={a.id}><Link href={`/child/chores/${a.id}`} className="flex items-center gap-2 rounded-control border border-line bg-raised p-3 hover:border-forest-500"><span className="flex-1 font-semibold">{chore(a.choreId)?.name}</span><span className="text-xs text-ink-muted">{formatDay(a.dueDate)}</span></Link></li>)}</ul>
                </Card>
              )}
            </div>
          </>
        );
      }}
    </QueryBoundary>
  );
}
