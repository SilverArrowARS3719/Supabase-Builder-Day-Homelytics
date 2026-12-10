"use client";

import { useState } from "react";
import { isEligible } from "@/lib/contracts/eligibility";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { formatTimestamp } from "@/lib/dates";
import { useMe } from "@/lib/session/session";
import { Button, Card, CardHeader, EmptyState, PageHeader, Select, StatusPill, TextArea } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

export default function ChildExtraPage() {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [choreId, setChoreId] = useState("");
  const [message, setMessage] = useState("");
  const q = useQuery(async (r) => ({ requests: await r.listExtraRequests({ memberId: me.id }), chores: await r.listChores(), rules: await r.getRules() }), [me.id]);

  return (
    <>
      <PageHeader title="Extra chores" subtitle="Want to earn more points? Offer to help. Your parent picks something that suits you." />
      <QueryBoundary query={q}>
        {({ requests, chores, rules }) => {
          const options = chores.filter((c) => isEligible(c, me));
          return (
            <div className="flex flex-col gap-4">
              {rules.allowExtraChoreRequests ? (
                <Card>
                  <CardHeader title="Offer to help" />
                  <div className="flex flex-col gap-3">
                    <Select label="Is there a chore you'd like to try? (optional)" value={choreId} onChange={(e) => setChoreId(e.target.value)} hint="Only chores your parent has marked as suitable for you are shown.">
                      <option value="">No preference. Surprise me</option>
                      {options.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.rewardPoints} pts)</option>)}
                    </Select>
                    <TextArea label="Message to your parent" value={message} onChange={(e) => setMessage(e.target.value)} rows={2} placeholder="e.g. I can wash the car on Saturday." />
                    <div><Button variant="accent" loading={busy} onClick={async () => { const r = await run(() => repo.requestExtraChore({ message, preferredChoreId: choreId || null }, me.id), "Sent! Your parent will reply."); if (r) { setMessage(""); setChoreId(""); } }}>Send request</Button></div>
                  </div>
                </Card>
              ) : <Card><p className="text-ink-soft">Extra chore requests are paused in your household rules right now.</p></Card>}
              <section aria-labelledby="mine">
                <CardHeader title={<span id="mine">Your requests</span>} />
                {requests.length === 0 ? <EmptyState icon="🙋" title="No requests yet" description="When you offer to help, you'll see the answer here." /> : (
                  <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">{requests.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
                      <div className="min-w-0 flex-1"><p className="font-semibold">{r.message || chores.find((c) => c.id === r.preferredChoreId)?.name}</p><p className="text-xs text-ink-muted">{formatTimestamp(r.createdAt)}</p>{r.decisionReason && <p className="mt-1 text-sm text-ink-soft">Parent: {r.decisionReason}</p>}</div>
                      <StatusPill status={r.status} />
                    </li>))}
                  </ul>
                )}
              </section>
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}
