"use client";

import { useState } from "react";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { useMe } from "@/lib/session/session";
import { AnimatedNumber, Badge, Button, Card, CardHeader, EmptyState, PageHeader, PointsChip, ProgressBar, StatusPill, TextArea, TextField } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

export default function ChildRewardsPage() {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [title, setTitle] = useState("");
  const [why, setWhy] = useState("");
  const q = useQuery(async (r) => {
    const [balance, rewards, redemptions, requests, rules] = await Promise.all([
      r.getBalance(me.id),
      r.listRewards(),
      r.listRedemptions({ memberId: me.id }),
      r.listRewardRequests({ memberId: me.id }),
      r.getRules(),
    ]);
    return { balance, rewards, redemptions, requests, rules };
  }, [me.id]);

  return (
    <>
      <PageHeader title="Rewards" subtitle="Work towards something you'd love. Your parent sets each goal's points, so you always know what it takes." />
      <QueryBoundary query={q}>
        {({ balance, rewards, redemptions, requests, rules }) => {
          const goals = rewards.filter((r) => r.forMemberId === me.id);
          const shop = rewards.filter((r) => r.origin === "catalogue");
          // Catalogue rewards can be redeemed again once fulfilled; a personal goal is redeemed once.
          const active = (rewardId: string) => {
            const isGoal = rewards.find((r) => r.id === rewardId)?.origin === "child_request";
            return redemptions.find((x) => x.rewardId === rewardId && (x.status === "requested" || x.status === "approved" || (isGoal && x.status === "fulfilled")));
          };
          const pendingReqs = requests.filter((r) => r.status !== "accepted");

          const RedeemButton = ({ id, cost }: { id: string; cost: number }) => {
            const existing = active(id);
            if (existing) return <StatusPill status={existing.status} />;
            if (balance < cost) return <span className="text-sm font-semibold text-ink-muted">{cost - balance} more points</span>;
            return <Button size="sm" variant="accent" loading={busy} onClick={() => run(() => repo.requestRedemption(id, me.id), "Asked! A parent will confirm.")}>Redeem</Button>;
          };

          return (
            <div className="flex flex-col gap-6">
              <Card className="flex items-center justify-between border-gold-500/30 bg-indigo-700"><span className="font-semibold text-ink-soft">You have</span><span className="text-3xl font-extrabold text-gold-500">⭐ <AnimatedNumber value={balance} /></span></Card>

              <section aria-labelledby="goals">
                <CardHeader title={<span id="goals">Your goals</span>} />
                {goals.length === 0 ? <EmptyState icon="🎯" title="No goals yet" description={rules.allowCustomRewardRequests ? "Suggest something below, and your parent can turn it into a goal." : "Pick something from the shop below."} /> : (
                  <ul className="grid gap-4 sm:grid-cols-2">{goals.map((g) => (
                    <li key={g.id}><Card>
                      <div className="flex items-start justify-between gap-2"><span aria-hidden className="text-3xl">{g.emoji}</span><Badge tone="brand">Set by your parent</Badge></div>
                      <h2 className="mt-1 text-lg font-bold text-forest-900">{g.title}</h2>
                      <ProgressBar value={balance} max={g.pointsCost} label={`Progress to ${g.title}`} className="my-2" />
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm text-ink-soft">{balance >= g.pointsCost ? "You have enough points! 🎉" : `${Math.min(balance, g.pointsCost)} of ${g.pointsCost}. ${g.pointsCost - balance} to go`}</p>
                        <RedeemButton id={g.id} cost={g.pointsCost} />
                      </div>
                      {g.conditions && <p className="mt-2 text-xs text-ink-muted">Note: {g.conditions}</p>}
                    </Card></li>))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="shop">
                <CardHeader title={<span id="shop">Reward shop</span>} />
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{shop.map((r) => (
                  <li key={r.id}><Card className="flex h-full flex-col">
                    <div className="flex items-start justify-between"><span aria-hidden className="text-3xl">{r.emoji}</span><PointsChip points={r.pointsCost} /></div>
                    <h2 className="mt-1 font-bold text-forest-900">{r.title}</h2>
                    <p className="flex-1 text-sm text-ink-muted">{r.description}</p>
                    {r.conditions && <p className="mt-1 text-xs text-ink-muted">Note: {r.conditions}</p>}
                    <div className="mt-3 flex items-center justify-between"><ProgressBar value={balance} max={r.pointsCost} label={`Progress to ${r.title}`} className="mr-3 h-2 flex-1" /><RedeemButton id={r.id} cost={r.pointsCost} /></div>
                  </Card></li>))}
                </ul>
              </section>

              {rules.allowCustomRewardRequests ? (
                <Card>
                  <CardHeader title="Suggest a reward" subtitle="Something not in the shop? Ask! Your parent can accept it and set the points." />
                  <div className="flex flex-col gap-3">
                    <TextField label="What would you like?" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. A day at the trampoline park" />
                    <TextArea label="Tell your parent more (optional)" value={why} onChange={(e) => setWhy(e.target.value)} rows={2} />
                    <div><Button loading={busy} onClick={async () => { const r = await run(() => repo.requestReward({ title, description: why }, me.id), "Suggestion sent!"); if (r) { setTitle(""); setWhy(""); } }}>Send suggestion</Button></div>
                  </div>
                </Card>
              ) : <Card><p className="text-sm text-ink-muted">Reward suggestions are paused in your household rules right now.</p></Card>}

              {pendingReqs.length > 0 && (
                <section aria-labelledby="mine"><CardHeader title={<span id="mine">Your suggestions</span>} />
                  <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">{pendingReqs.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 p-3"><div className="min-w-0 flex-1"><p className="font-semibold">{r.title}</p>{r.decisionReason && <p className="text-sm text-ink-soft">Parent: {r.decisionReason}</p>}</div><StatusPill status={r.status} /></li>))}
                  </ul>
                </section>
              )}
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}
