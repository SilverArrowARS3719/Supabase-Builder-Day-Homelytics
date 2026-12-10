"use client";

import Link from "next/link";
import { useQuery } from "@/lib/data/hooks";
import { formatDay, startOfWeek, todayString } from "@/lib/dates";
import { useMe } from "@/lib/session/session";
import { Avatar, Card, CardHeader, EmptyState, LinkButton, PageHeader, PointsChip, StatusPill } from "@/components/ui";
import { FairnessCard } from "@/components/app/FairnessCard";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { usePendingCounts } from "@/components/app/usePendingCounts";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function Stat({ href, icon, n, label }: { href: string; icon: string; n: number; label: string }) {
  return (
    <Link href={href} className="block">
      <Card className="flex items-center gap-3 lift">
        <span aria-hidden className="text-3xl">{icon}</span>
        <div>
          <p className="text-2xl font-extrabold leading-none text-forest-900">{n}</p>
          <p className="text-sm text-ink-muted">{label}</p>
        </div>
      </Card>
    </Link>
  );
}

export default function ParentHome() {
  const me = useMe();
  const counts = usePendingCounts();
  const today = todayString();
  const q = useQuery(async (r) => {
    const members = await r.listMembers();
    const [chores, todays, balances, household] = await Promise.all([
      r.listChores(),
      r.listAssignments({ from: today, to: today }),
      Promise.all(members.filter((m) => m.role === "child").map(async (m) => [m.id, await r.getBalance(m.id)] as const)),
      r.getHousehold(),
    ]);
    return { members, chores, todays: todays.filter((a) => a.status !== "cancelled"), balances: Object.fromEntries(balances), household };
  }, [today]);

  return (
    <>
      <PageHeader title={`${greeting()}, ${me.name}`} subtitle={`${formatDay(today, { long: true })}. Here's what needs you today.`} action={<div className="flex gap-2"><LinkButton href="/parent/planner" variant="accent">Plan the week</LinkButton><LinkButton href="/parent/chores/new" variant="secondary">+ Chore</LinkButton></div>} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat href="/parent/review" icon="✅" n={counts.review} label="To review" />
        <Stat href="/parent/rewards" icon="🎁" n={counts.rewards} label="Reward requests" />
        <Stat href="/parent/requests" icon="🙋" n={counts.requests} label="Extra chore asks" />
        <Stat href="/parent/planner" icon="🗓️" n={q.status === "ready" ? q.data.todays.length : 0} label="Chores today" />
      </div>
      <QueryBoundary query={q}>
        {({ members, chores, todays, balances, household }) => {
          const kids = members.filter((m) => m.role === "child").sort((a, b) => a.name.localeCompare(b.name));
          return (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title="Today" subtitle={household.name} action={<Link href="/parent/planner" className="text-sm font-semibold text-forest-700 underline underline-offset-4">Planner</Link>} />
                {todays.length === 0 ? <EmptyState icon="☀️" title="Nothing planned today" description="Use the planner to place chores for the week." /> : (
                  <ul className="flex flex-col gap-2">
                    {todays.map((a) => {
                      const m = members.find((x) => x.id === a.assigneeId);
                      return (
                        <li key={a.id} className="flex items-center gap-2">
                          {m && <Avatar member={m} size="sm" />}
                          <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{chores.find((c) => c.id === a.choreId)?.name}</span> <span className="text-ink-muted">· {m?.name}</span></span>
                          <StatusPill status={a.status} />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
              <Card>
                <CardHeader title="Points balances" subtitle="Everyone's effort counts. Not a leaderboard." action={<Link href="/parent/points" className="text-sm font-semibold text-forest-700 underline underline-offset-4">History</Link>} />
                <ul className="flex flex-col gap-2">
                  {kids.map((k) => (
                    <li key={k.id} className="flex items-center gap-2"><Avatar member={k} size="sm" /><span className="flex-1 font-semibold">{k.name}</span><PointsChip points={balances[k.id] ?? 0} /></li>
                  ))}
                </ul>
              </Card>
              <div className="lg:col-span-2"><FairnessCard weekStart={startOfWeek(today)} /></div>
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}
