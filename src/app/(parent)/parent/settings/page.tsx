"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { useMe } from "@/lib/session/session";
import { Badge, Button, Card, CardHeader, PageHeader, TextField } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

/**
 * Settings shell (Claude). The rules editor lives at /parent/settings/rules and
 * is owned by the Codex workstream; flip RULES_EDITOR_AVAILABLE once it lands.
 */
const RULES_EDITOR_AVAILABLE = false;

const yesNo = (v: boolean) => (v ? "On" : "Off");

export default function SettingsPage() {
  const repo = useRepository();
  const me = useMe();
  const { run } = useAction();
  const [name, setName] = useState<string | null>(null);
  const q = useQuery(async (r) => ({ household: await r.getHousehold(), rules: await r.getRules() }));
  return (
    <>
      <PageHeader title="Settings" subtitle="Household details and the rules your family follows." />
      <QueryBoundary query={q}>
        {({ household, rules }) => (
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader title="Household" />
              <div className="flex items-end gap-2">
                <TextField label="Family name" value={name ?? household.name} onChange={(e) => setName(e.target.value)} className="flex-1" />
                <Button variant="secondary" disabled={name === null || name === household.name} onClick={async () => { await run(() => repo.updateHousehold({ name: name ?? "" }), "Saved"); setName(null); }}>Save</Button>
              </div>
              <p className="mt-3 text-sm text-ink-muted">Signed in as {me.name} (parent). <Link href="/parent/family" className="font-semibold text-forest-700 underline underline-offset-4">Manage family members</Link></p>
            </Card>
            <Card>
              <CardHeader title="Household rules" subtitle="What children can do and how points are reviewed." action={RULES_EDITOR_AVAILABLE ? <Link href="/parent/settings/rules" className="text-sm font-semibold text-forest-700 underline underline-offset-4">Edit rules</Link> : <Badge>Editor coming soon</Badge>} />
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
                <dt>Parent approves completed chores</dt><dd className="font-semibold">{yesNo(rules.requireApproval)}</dd>
                <dt>Children can request extra chores</dt><dd className="font-semibold">{yesNo(rules.allowExtraChoreRequests)}</dd>
                <dt>Children can suggest custom rewards</dt><dd className="font-semibold">{yesNo(rules.allowCustomRewardRequests)}</dd>
                <dt>Bonus challenges</dt><dd className="font-semibold">{yesNo(rules.allowBonusChallenges)}</dd>
                <dt>Overdue chores</dt><dd className="font-semibold">{rules.overdueHandling === "keep_open" ? "Stay open" : rules.overdueHandling === "reassign" ? "Can be reassigned" : "Gentle reminder, no penalty"}</dd>
              </dl>
              <p className="mt-3 text-xs text-ink-muted">Read-only summary. The rules editor is part of another workstream and is not connected yet.</p>
            </Card>
            <Card className="md:col-span-2">
              <CardHeader title="About demo mode" />
              <p className="text-sm text-ink-soft">Homelytics is running on sample data stored only in this browser. Switching profiles is a stand-in for sign-in, so it isn&apos;t secure. Real accounts and permissions are enforced by the backend, not by hiding screens.</p>
            </Card>
          </div>
        )}
      </QueryBoundary>
    </>
  );
}
