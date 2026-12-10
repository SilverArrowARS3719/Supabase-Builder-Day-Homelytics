"use client";

import { useState } from "react";
import { isEligible } from "@/lib/contracts/eligibility";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { useMe, useSession } from "@/lib/session/session";
import { AVATARS, Avatar, Badge, Button, Card, CardHeader, MEMBER_COLORS, PageHeader, PointsChip, cn } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

/** A child's own profile: they can pick their avatar and colour; name/age are set by a parent. */
export default function ChildProfilePage() {
  const me = useMe();
  const repo = useRepository();
  const { signOut } = useSession();
  const { run, busy } = useAction();
  const [avatar, setAvatar] = useState(me.avatar);
  const [color, setColor] = useState(me.color);
  const q = useQuery(async (r) => ({ balance: await r.getBalance(me.id), chores: await r.listChores(), rules: await r.getRules() }), [me.id]);
  const dirty = avatar !== me.avatar || color !== me.color;

  return (
    <>
      <PageHeader title="Me" subtitle="Make your profile yours." />
      <QueryBoundary query={q}>
        {({ balance, chores, rules }) => (
          <div className="grid gap-5 md:grid-cols-2">
            <Card className="md:col-span-2">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar member={{ name: me.name, avatar, color }} size="xl" />
                <div>
                  <h2 className="text-2xl font-extrabold">{me.name}</h2>
                  <div className="mt-1 flex flex-wrap gap-2"><Badge tone="sun">Age {me.age}</Badge><PointsChip points={balance} /></div>
                  <p className="mt-2 text-sm text-ink-muted">Your name and age are set by a grown-up.</p>
                </div>
              </div>
            </Card>
            <Card>
              <CardHeader title="Pick your avatar" />
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar">
                {AVATARS.map((a) => (
                  <button key={a} type="button" role="radio" aria-checked={avatar === a} aria-label={`Avatar ${a}`} onClick={() => setAvatar(a)} className={cn("size-12 rounded-full border text-2xl transition-transform duration-150 ease-snap active:scale-90", avatar === a ? "border-gold-500 bg-gold-soft ring-2 ring-gold-500" : "border-line bg-raised hover:bg-indigo-600")}>{a}</button>
                ))}
              </div>
              <h3 className="mb-2 mt-4 text-sm font-semibold text-heading">Colour</h3>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
                {MEMBER_COLORS.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={`Colour ${c}`} onClick={() => setColor(c)} className={cn("rounded-full p-0.5 transition-transform duration-150 ease-snap active:scale-90", color === c && "ring-2 ring-gold-500 ring-offset-2 ring-offset-indigo-900")}>
                    <Avatar member={{ name: c, avatar: "", color: c }} size="sm" />
                  </button>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <Button disabled={!dirty} loading={busy} onClick={() => run(() => repo.updateMember(me.id, { avatar, color }, me.id), "Looking good! Profile saved.")}>Save</Button>
                {dirty && <Button variant="ghost" onClick={() => { setAvatar(me.avatar); setColor(me.color); }}>Undo</Button>}
              </div>
            </Card>
            <Card>
              <CardHeader title="Chores you can do" subtitle="Chosen by your grown-ups." />
              <ul className="flex flex-wrap gap-2">
                {chores.filter((c) => isEligible(c, me)).map((c) => <li key={c.id}><Badge tone="brand">{c.name}</Badge></li>)}
              </ul>
              <h3 className="mb-1 mt-4 text-sm font-semibold text-heading">House rules</h3>
              <ul className="space-y-1 text-sm text-ink-soft">
                <li>{rules.requireApproval ? "A grown-up checks chores before points are added." : "Points are added when you finish."}</li>
                <li>{rules.allowExtraChoreRequests ? "You can ask for extra chores." : "Extra chore requests are paused."}</li>
                <li>{rules.allowCustomRewardRequests ? "You can suggest new rewards." : "Reward suggestions are paused."}</li>
                {rules.pointsPolicyNote && <li>{rules.pointsPolicyNote}</li>}
              </ul>
            </Card>
            <div className="md:col-span-2"><Button variant="secondary" onClick={signOut}>↺ Switch profile</Button></div>
          </div>
        )}
      </QueryBoundary>
    </>
  );
}
