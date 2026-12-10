"use client";

import { useState } from "react";
import type { LedgerCategory } from "@/lib/contracts/types";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { useMe } from "@/lib/session/session";
import { Avatar, Button, Card, EmptyState, Modal, PageHeader, PointsChip, SegmentedControl, Select, TextArea, TextField } from "@/components/ui";
import { EvidenceField } from "@/components/app/EvidenceField";
import { LedgerList } from "@/components/app/LedgerList";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

type Filter = "all" | "withheld" | "rewards" | "chores";

export default function PointsPage() {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [filter, setFilter] = useState<Filter>("all");
  const [memberId, setMemberId] = useState("all");
  const [adjust, setAdjust] = useState(false);
  const [aMember, setAMember] = useState("");
  const [aDelta, setADelta] = useState("");
  const [aSign, setASign] = useState<"add" | "remove">("add");
  const [aReason, setAReason] = useState("");
  const [aEvidence, setAEvidence] = useState<string | null>(null);

  const q = useQuery(async (r) => {
    const members = await r.listMembers();
    const categories: LedgerCategory[] | undefined = filter === "rewards" ? ["rewards"] : filter === "chores" ? ["points", "chores"] : undefined;
    const events = await r.listLedger({ memberId: memberId === "all" ? undefined : memberId, onlyWithheldOrDeducted: filter === "withheld", categories });
    const balances = await Promise.all(members.filter((m) => m.role === "child").map(async (m) => [m.id, await r.getBalance(m.id)] as const));
    return { members, events, balances };
  }, [filter, memberId]);

  return (
    <>
      <PageHeader title="Points & history" subtitle="Every point change is recorded with who, when and why. Balances always match this history." action={<Button variant="secondary" onClick={() => setAdjust(true)}>± Adjust points</Button>} />
      <QueryBoundary query={q}>
        {({ members, events, balances }) => {
          const kids = members.filter((m) => m.role === "child");
          return (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {balances.map(([id, bal]) => { const m = members.find((x) => x.id === id)!; return (
                  <Card key={id} className="flex min-h-[4.5rem] items-center gap-3">
                    <Avatar member={m} />
                    <p className="font-semibold text-heading">{m.name}</p>
                    <PointsChip points={bal} className="ml-auto" />
                  </Card>
                ); })}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <SegmentedControl label="Filter history" value={filter} onChange={setFilter} options={[{ value: "all", label: "Everything" }, { value: "withheld", label: "Withheld & deducted" }, { value: "chores", label: "Chores & points" }, { value: "rewards", label: "Rewards" }]} />
                <Select label="Person" value={memberId} onChange={(e) => setMemberId(e.target.value)} className="w-44 [&>label]:sr-only">
                  <option value="all">Everyone</option>
                  {kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </Select>
              </div>
              {events.length === 0 ? <EmptyState icon="📒" title={filter === "withheld" ? "No withheld or deducted points" : "Nothing here yet"} description={filter === "withheld" ? "When points are withheld or removed, the reason shows up here." : "Activity will appear as chores are reviewed."} /> : <LedgerList events={events} members={members} />}
              <Modal open={adjust} onClose={() => setAdjust(false)} title="Adjust points" footer={<><Button variant="ghost" onClick={() => setAdjust(false)}>Cancel</Button><Button loading={busy} onClick={async () => {
                const delta = Number(aDelta) * (aSign === "remove" ? -1 : 1);
                const r = await run(() => repo.adjustPoints({ memberId: aMember || kids[0]?.id, delta, reason: aReason, evidenceRef: aEvidence }, me.id), "Points updated and recorded");
                if (r) { setAdjust(false); setADelta(""); setAReason(""); setAEvidence(null); }
              }}>Record change</Button></>}>
                <div className="flex flex-col gap-3">
                  <Select label="Who" value={aMember || kids[0]?.id} onChange={(e) => setAMember(e.target.value)}>{kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</Select>
                  <SegmentedControl label="Add or remove" value={aSign} onChange={setASign} options={[{ value: "add", label: "Add points" }, { value: "remove", label: "Remove points" }]} />
                  <TextField label="Points" type="number" inputMode="numeric" min={1} value={aDelta} onChange={(e) => setADelta(e.target.value)} />
                  <TextArea label="Reason (required)" value={aReason} onChange={(e) => setAReason(e.target.value)} hint="Shown to the child in their history." rows={2} />
                  <EvidenceField value={aEvidence} onChange={setAEvidence} />
                </div>
              </Modal>
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}
