"use client";

import { useState } from "react";
import type { Redemption, Reward, RewardRequest } from "@/lib/contracts/types";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { formatTimestamp } from "@/lib/dates";
import { useMe } from "@/lib/session/session";
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, Modal, PageHeader, PointsChip, SegmentedControl, StatusPill, TextArea, TextField } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

type Tab = "requests" | "redemptions" | "shop";

export default function ParentRewardsPage() {
  const [tab, setTab] = useState<Tab>("requests");
  const q = useQuery(async (r) => {
    const [members, rewards, requests, redemptions] = await Promise.all([r.listMembers(), r.listRewards({ includeInactive: true }), r.listRewardRequests(), r.listRedemptions()]);
    return { members, rewards, requests, redemptions };
  });
  return (
    <>
      <PageHeader title="Rewards" subtitle="Goals worth working towards: a shop you curate, plus custom goals children suggest." />
      <div className="mb-4"><SegmentedControl label="Rewards sections" value={tab} onChange={setTab} options={[{ value: "requests", label: "Goal requests" }, { value: "redemptions", label: "Redemptions" }, { value: "shop", label: "Reward shop" }]} /></div>
      <QueryBoundary query={q}>
        {(d) => tab === "requests" ? <Requests {...d} /> : tab === "redemptions" ? <Redemptions {...d} /> : <Shop {...d} />}
      </QueryBoundary>
    </>
  );
}

type Data = { members: import("@/lib/contracts/types").Member[]; rewards: Reward[]; requests: RewardRequest[]; redemptions: Redemption[] };

function Requests({ members, requests }: Data) {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [accept, setAccept] = useState<RewardRequest | null>(null);
  const [reject, setReject] = useState<RewardRequest | null>(null);
  const [target, setTarget] = useState("100");
  const [conditions, setConditions] = useState("");
  const [reason, setReason] = useState("");
  const pending = requests.filter((r) => r.status === "pending");
  const done = requests.filter((r) => r.status !== "pending");
  const who = (id: string) => members.find((m) => m.id === id)!;
  return (
    <div className="flex flex-col gap-4">
      {pending.length === 0 ? <EmptyState icon="💡" title="No goal requests waiting" description="When a child suggests a custom reward, it appears here." /> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {pending.map((r) => (
            <li key={r.id}><Card>
              <div className="flex items-center gap-2"><Avatar member={who(r.requestedById)} size="sm" /><span className="font-semibold">{who(r.requestedById).name} suggests</span></div>
              <h2 className="mt-2 text-lg font-bold text-forest-900">{r.title}</h2>
              {r.description && <p className="text-ink-soft">{r.description}</p>}
              <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => { setAccept(r); setTarget("100"); setConditions(""); }}>Accept & set target</Button><Button size="sm" variant="secondary" onClick={() => { setReject(r); setReason(""); }}>Not this time</Button></div>
            </Card></li>
          ))}
        </ul>
      )}
      {done.length > 0 && (<>
        <CardHeader title="Decided" />
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {done.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
              <Avatar member={who(r.requestedById)} size="sm" />
              <div className="min-w-0 flex-1"><p className="font-semibold">{r.title}</p>{r.decisionReason && <p className="text-sm text-ink-muted">{r.decisionReason}</p>}</div>
              {r.targetPoints && <PointsChip points={r.targetPoints} />}<StatusPill status={r.status} />
            </li>
          ))}
        </ul></>)}

      <Modal open={!!accept} onClose={() => setAccept(null)} title="Accept this goal" footer={<><Button variant="ghost" onClick={() => setAccept(null)}>Cancel</Button><Button loading={busy} onClick={async () => { const r = await run(() => repo.decideRewardRequest({ requestId: accept!.id, decision: "accept", targetPoints: Number(target), conditions }, me.id), "Goal accepted. The child can now track progress."); if (r) setAccept(null); }}>Accept goal</Button></>}>
        <p className="mb-3 text-ink-soft">“{accept?.title}”. You set the points target; the child can&apos;t change it.</p>
        <div className="flex flex-col gap-3">
          <TextField label="Points target" type="number" inputMode="numeric" min={1} value={target} onChange={(e) => setTarget(e.target.value)} hint="e.g. 250 points" />
          <TextArea label="Conditions or notes (optional)" value={conditions} onChange={(e) => setConditions(e.target.value)} rows={2} placeholder="e.g. Keep up the weekly chores" />
        </div>
      </Modal>
      <Modal open={!!reject} onClose={() => setReject(null)} title="Decline this goal" footer={<><Button variant="ghost" onClick={() => setReject(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={async () => { const r = await run(() => repo.decideRewardRequest({ requestId: reject!.id, decision: "reject", reason }, me.id), "Reply sent"); if (r) setReject(null); }}>Send</Button></>}>
        <TextArea label="A kind reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} hint="They'll see this. Try to suggest an alternative." />
      </Modal>
    </div>
  );
}

function Redemptions({ members, rewards, redemptions }: Data) {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [declining, setDeclining] = useState<Redemption | null>(null);
  const [reason, setReason] = useState("");
  const who = (id: string) => members.find((m) => m.id === id)!;
  const rw = (id: string) => rewards.find((r) => r.id === id);
  const active = redemptions.filter((r) => r.status === "requested" || r.status === "approved");
  const history = redemptions.filter((r) => r.status !== "requested" && r.status !== "approved");
  return (
    <div className="flex flex-col gap-4">
      {active.length === 0 ? <EmptyState icon="🎁" title="No redemptions waiting" description="When a child asks to redeem points, you'll approve it here." /> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {active.map((r) => (
            <li key={r.id}><Card>
              <div className="flex items-center gap-2"><Avatar member={who(r.memberId)} size="sm" /><span className="font-semibold">{who(r.memberId).name}</span><StatusPill status={r.status} /></div>
              <h2 className="mt-2 text-lg font-bold text-forest-900">{rw(r.rewardId)?.emoji} {rw(r.rewardId)?.title}</h2>
              <p className="text-sm text-ink-muted">{r.pointsCost} points · asked {formatTimestamp(r.createdAt)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.status === "requested" && <><Button size="sm" loading={busy} onClick={() => run(() => repo.decideRedemption({ redemptionId: r.id, decision: "approve" }, me.id), `Approved. ${r.pointsCost} points spent once.`)}>Approve & spend {r.pointsCost}</Button><Button size="sm" variant="secondary" onClick={() => { setDeclining(r); setReason(""); }}>Decline</Button></>}
                {r.status === "approved" && <Button size="sm" variant="accent" loading={busy} onClick={() => run(() => repo.decideRedemption({ redemptionId: r.id, decision: "fulfil" }, me.id), "Marked as fulfilled 🎉")}>Mark fulfilled</Button>}
              </div>
            </Card></li>
          ))}
        </ul>
      )}
      {history.length > 0 && <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">{history.map((r) => <li key={r.id} className="flex items-center gap-3 p-3"><Avatar member={who(r.memberId)} size="sm" /><span className="min-w-0 flex-1 truncate font-semibold">{rw(r.rewardId)?.title}</span><StatusPill status={r.status} /></li>)}</ul>}
      <Modal open={!!declining} onClose={() => setDeclining(null)} title="Decline redemption" footer={<><Button variant="ghost" onClick={() => setDeclining(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={async () => { const x = await run(() => repo.decideRedemption({ redemptionId: declining!.id, decision: "reject", reason }, me.id), "Declined, and no points were spent"); if (x) setDeclining(null); }}>Decline</Button></>}>
        <TextArea label="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
      </Modal>
    </div>
  );
}

function Shop({ members, rewards }: Data) {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [editing, setEditing] = useState<Reward | "new" | null>(null);
  const [f, setF] = useState({ title: "", description: "", emoji: "🎁", cost: "100", conditions: "" });
  const open = (r: Reward | "new") => { setEditing(r); setF(r === "new" ? { title: "", description: "", emoji: "🎁", cost: "100", conditions: "" } : { title: r.title, description: r.description, emoji: r.emoji, cost: String(r.pointsCost), conditions: r.conditions }); };
  const catalogue = rewards.filter((r) => r.origin === "catalogue");
  const goals = rewards.filter((r) => r.origin === "child_request");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end"><Button onClick={() => open("new")}>+ Add reward</Button></div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {catalogue.map((r) => (
          <li key={r.id}><Card className={r.active ? "" : "opacity-60"}>
            <div className="flex items-start justify-between gap-2"><span aria-hidden className="text-3xl">{r.emoji}</span><PointsChip points={r.pointsCost} /></div>
            <h2 className="mt-2 font-bold text-forest-900">{r.title}</h2>
            <p className="text-sm text-ink-muted">{r.description}</p>
            {r.conditions && <p className="mt-1 text-xs text-ink-muted">Note: {r.conditions}</p>}
            <div className="mt-3 flex gap-2"><Button size="sm" variant="secondary" onClick={() => open(r)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => run(() => repo.updateReward(r.id, { active: !r.active }, me.id), r.active ? "Hidden from the shop" : "Back in the shop")}>{r.active ? "Hide" : "Show"}</Button></div>
          </Card></li>
        ))}
      </ul>
      {goals.length > 0 && (<>
        <CardHeader title="Personal goals you approved" subtitle="Targets are set by you and read-only for children." />
        <ul className="grid gap-3 sm:grid-cols-2">{goals.map((g) => <li key={g.id}><Card className="flex items-center gap-3"><Avatar member={members.find((m) => m.id === g.forMemberId)!} size="sm" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{g.title}</p><p className="text-xs text-ink-muted">{members.find((m) => m.id === g.forMemberId)?.name}</p></div><PointsChip points={g.pointsCost} /><Badge tone="brand">Goal</Badge></Card></li>)}</ul></>)}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Add a reward" : "Edit reward"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button loading={busy} onClick={async () => {
        const input = { title: f.title, description: f.description, emoji: f.emoji, pointsCost: Number(f.cost), conditions: f.conditions };
        const r = await run(() => (editing === "new" ? repo.createReward(input, me.id) : repo.updateReward((editing as Reward).id, input, me.id)), "Reward saved");
        if (r) setEditing(null);
      }}>Save</Button></>}>
        <div className="flex flex-col gap-3">
          <div className="flex gap-3"><TextField label="Emoji" value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} className="w-24" maxLength={4} /><TextField label="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className="flex-1" /></div>
          <TextArea label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} />
          <TextField label="Points cost" type="number" inputMode="numeric" min={1} value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} />
          <TextField label="Conditions (optional)" value={f.conditions} onChange={(e) => setF({ ...f, conditions: e.target.value })} />
        </div>
      </Modal>
    </div>
  );
}
