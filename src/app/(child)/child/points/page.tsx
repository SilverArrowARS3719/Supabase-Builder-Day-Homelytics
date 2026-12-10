"use client";

import { useState } from "react";
import { useQuery } from "@/lib/data/hooks";
import { useMe } from "@/lib/session/session";
import { AnimatedNumber, Card, EmptyState, PageHeader, SegmentedControl } from "@/components/ui";
import { LedgerList } from "@/components/app/LedgerList";
import { QueryBoundary } from "@/components/app/QueryBoundary";

export default function ChildPointsPage() {
  const me = useMe();
  const [filter, setFilter] = useState<"all" | "withheld">("all");
  const q = useQuery(async (r) => ({
    balance: await r.getBalance(me.id),
    events: await r.listLedger({ memberId: me.id, onlyWithheldOrDeducted: filter === "withheld" }),
    members: await r.listMembers(),
  }), [me.id, filter]);
  return (
    <>
      <PageHeader title="My points" subtitle="Everything that changed your points, and why." />
      <QueryBoundary query={q}>
        {({ balance, events, members }) => (
          <div className="flex flex-col gap-4">
            <Card className="flex items-center justify-between border-gold-500/30 bg-indigo-700"><span className="font-semibold text-ink-soft">Current balance</span><span className="text-3xl font-extrabold text-gold-500">⭐ <AnimatedNumber value={balance} /></span></Card>
            <SegmentedControl label="Filter history" value={filter} onChange={setFilter} options={[{ value: "all", label: "Everything" }, { value: "withheld", label: "Withheld & removed" }]} />
            {events.length === 0 ? <EmptyState icon="📒" title={filter === "withheld" ? "Nothing withheld" : "No history yet"} description={filter === "withheld" ? "If points are ever withheld or removed, you'll see the reason here." : "Finish a chore to see your first points."} /> : <LedgerList events={events} members={members} showMember={false} />}
          </div>
        )}
      </QueryBoundary>
    </>
  );
}
