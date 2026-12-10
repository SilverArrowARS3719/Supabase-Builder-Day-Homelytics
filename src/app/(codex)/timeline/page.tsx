"use client";

import { useState } from "react";
import { Card, PageHeader, SegmentedControl } from "@/components/ui";
import { LedgerList } from "@/components/app/LedgerList";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useQuery } from "@/lib/data/hooks";
import { useMe } from "@/lib/session/session";
import { addDays, startOfWeek, todayString, toDateString } from "@/lib/dates";
import type { LedgerEvent, LedgerEventType, Member } from "@/lib/contracts/types";

type Filter = "all" | "chores" | "points" | "rewards" | "challenges" | "rules";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Everything" },
  { value: "chores", label: "Chores" },
  { value: "points", label: "Points" },
  { value: "rewards", label: "Rewards" },
  { value: "challenges", label: "Challenges" },
  { value: "rules", label: "Rules" },
];

function categoryOf(type: LedgerEventType): Filter | "appeals" | "extra" {
  if (type.startsWith("points_")) return "points";
  if (type.startsWith("chore_") || type.startsWith("extra_")) return "chores";
  if (type.startsWith("appeal_")) return "appeals";
  if (type.startsWith("reward_") || type.startsWith("redemption_")) return "rewards";
  if (type === "challenge_event") return "challenges";
  return "rules";
}

function visibleTo(event: LedgerEvent, me: Member) {
  if (me.role === "parent") return true;
  if (event.memberId === me.id || event.actorId === me.id) return true;
  return event.type === "rule_changed" || event.type === "challenge_event";
}

export default function TimelinePage() {
  const me = useMe();
  const [filter, setFilter] = useState<Filter>("all");
  const q = useQuery(async (r) => {
    const [events, members] = await Promise.all([r.listLedger(), r.listMembers()]);
    return { events, members };
  });

  return (
    <>
      <PageHeader
        title="Family activity"
        subtitle={me.role === "parent" ? "What happened at home: chores, decisions, rewards, and rule changes." : "Your chores, points, and the household notes you can see."}
      />
      <QueryBoundary query={q}>
        {({ events, members }) => {
          const mine = events.filter((event) => visibleTo(event, me));
          const shown = mine.filter((event) => filter === "all" || categoryOf(event.type) === filter || (filter === "points" && categoryOf(event.type) === "appeals"));
          const start = startOfWeek(todayString());
          const end = addDays(start, 6);
          const thisWeek = mine.filter((event) => {
            const day = toDateString(new Date(event.createdAt));
            return day >= start && day <= end;
          });
          const awarded = thisWeek.reduce((sum, event) => sum + (event.pointsDelta > 0 ? event.pointsDelta : 0), 0);
          return (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div>
                <div className="mb-4">
                  <SegmentedControl value={filter} onChange={setFilter} options={FILTERS} label="Filter family activity" />
                </div>
                {shown.length === 0 ? (
                  <Card>
                    <p className="text-sm text-ink-muted">Nothing in this category yet. Completing a chore or deciding points will show up here.</p>
                  </Card>
                ) : (
                  <LedgerList events={shown} members={members} showMember={me.role === "parent"} />
                )}
              </div>
              <aside className="space-y-4">
                <Card className="bg-indigo-950">
                  <p className="text-xs font-bold uppercase tracking-[0.13em] text-gold-400">This week</p>
                  <p className="mt-2 font-display text-3xl font-extrabold text-heading">{thisWeek.length}</p>
                  <p className="text-sm text-ink-soft">moments in the history you can see</p>
                  <p className="mt-4 text-sm text-ink">{awarded} points celebrated</p>
                </Card>
                <Card>
                  <h2 className="text-lg font-extrabold text-heading">A note on points</h2>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">Awards, withheld points, and changes always keep a reason. This list is the same ledger the points screen uses.</p>
                </Card>
              </aside>
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}
