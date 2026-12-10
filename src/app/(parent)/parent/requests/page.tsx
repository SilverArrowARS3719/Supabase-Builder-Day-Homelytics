"use client";

import { useState } from "react";
import { isEligible } from "@/lib/contracts/eligibility";
import type { ExtraChoreRequest } from "@/lib/contracts/types";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { formatTimestamp, todayString } from "@/lib/dates";
import { useMe } from "@/lib/session/session";
import { Avatar, Button, Card, CardHeader, EmptyState, Modal, PageHeader, Select, StatusPill, TextArea, TextField } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

export default function ExtraRequestsPage() {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [approve, setApprove] = useState<ExtraChoreRequest | null>(null);
  const [decline, setDecline] = useState<ExtraChoreRequest | null>(null);
  const [choreId, setChoreId] = useState("");
  const [date, setDate] = useState(todayString());
  const [reason, setReason] = useState("");
  const q = useQuery(async (r) => ({ requests: await r.listExtraRequests(), members: await r.listMembers(), chores: await r.listChores(), rules: await r.getRules() }));

  return (
    <>
      <PageHeader title="Extra chore requests" subtitle="Children can offer to help for extra points. You choose a suitable chore, or say not now." />
      <QueryBoundary query={q}>
        {({ requests, members, chores, rules }) => {
          const who = (id: string) => members.find((m) => m.id === id)!;
          const pending = requests.filter((r) => r.status === "pending");
          const done = requests.filter((r) => r.status !== "pending");
          const target = approve ? who(approve.requestedById) : null;
          const options = target ? chores.filter((c) => isEligible(c, target)) : [];
          return (
            <div className="flex flex-col gap-4">
              {!rules.allowExtraChoreRequests && <p className="rounded-control bg-warning-soft px-4 py-3 text-sm text-warning">Extra chore requests are turned off in your household rules, so children can&apos;t send new ones.</p>}
              {pending.length === 0 ? <EmptyState icon="🙋" title="No requests waiting" description="When a child offers to do an extra chore it shows up here." /> : (
                <ul className="grid gap-3 sm:grid-cols-2">{pending.map((r) => (
                  <li key={r.id}><Card>
                    <div className="flex items-center gap-2"><Avatar member={who(r.requestedById)} size="sm" /><span className="font-semibold">{who(r.requestedById).name}</span><span className="text-xs text-ink-muted">{formatTimestamp(r.createdAt)}</span></div>
                    <p className="mt-2 text-ink">“{r.message || chores.find((c) => c.id === r.preferredChoreId)?.name}”</p>
                    {r.preferredChoreId && <p className="text-sm text-ink-muted">Preferred: {chores.find((c) => c.id === r.preferredChoreId)?.name}</p>}
                    <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => { setApprove(r); setChoreId(r.preferredChoreId ?? ""); setDate(todayString()); }}>Approve…</Button><Button size="sm" variant="secondary" onClick={() => { setDecline(r); setReason(""); }}>Not now</Button></div>
                  </Card></li>))}</ul>
              )}
              {done.length > 0 && (<><CardHeader title="Decided" /><ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">{done.map((r) => <li key={r.id} className="flex items-center gap-3 p-3"><Avatar member={who(r.requestedById)} size="sm" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{r.message || "Extra chore"}</p>{r.decisionReason && <p className="text-sm text-ink-muted">{r.decisionReason}</p>}</div><StatusPill status={r.status} /></li>)}</ul></>)}

              <Modal open={!!approve} onClose={() => setApprove(null)} title={`Approve for ${target?.name ?? ""}`} footer={<><Button variant="ghost" onClick={() => setApprove(null)}>Cancel</Button><Button loading={busy} onClick={async () => { const x = await run(() => repo.decideExtraChore({ requestId: approve!.id, decision: "approve", choreId: choreId || options[0]?.id, dueDate: date }, me.id), "Extra chore assigned. It follows the normal review and points flow."); if (x) setApprove(null); }}>Approve & assign</Button></>}>
                <div className="flex flex-col gap-3">
                  <Select label="Suitable chore" value={choreId || options[0]?.id || ""} onChange={(e) => setChoreId(e.target.value)} hint={`Only chores marked suitable for ${target?.name} are listed.`}>{options.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.rewardPoints} pts)</option>)}</Select>
                  <TextField label="Due" type="date" value={date} min={todayString()} onChange={(e) => setDate(e.target.value)} />
                </div>
              </Modal>
              <Modal open={!!decline} onClose={() => setDecline(null)} title="Not right now" footer={<><Button variant="ghost" onClick={() => setDecline(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={async () => { const x = await run(() => repo.decideExtraChore({ requestId: decline!.id, decision: "reject", reason }, me.id), "Reply sent"); if (x) setDecline(null); }}>Send</Button></>}>
                <TextArea label="A kind reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
              </Modal>
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}
