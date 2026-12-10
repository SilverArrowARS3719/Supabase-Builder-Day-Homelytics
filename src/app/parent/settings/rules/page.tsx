"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Card, PageHeader, TextArea, Toggle } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { useMe } from "@/lib/session/session";
import type { HouseholdRules, OverdueHandling } from "@/lib/contracts/types";

const OVERDUE: { value: OverdueHandling; title: string; description: string }[] = [
  { value: "no_penalty_reminder", title: "Gentle reminder", description: "Keep it visible and check in. No point penalty." },
  { value: "keep_open", title: "Leave it open", description: "It stays on the list until someone is ready." },
  { value: "reassign", title: "Parent can reassign", description: "A grown-up may move it to someone eligible." },
];

export default function HouseholdRulesPage() {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const q = useQuery((r) => r.getRules());
  const [note, setNote] = useState<string | null>(null);

  async function patch(next: Partial<HouseholdRules>, success: string) {
    await run(() => repo.updateRules(next, me.id), success);
  }

  return (
    <>
      <PageHeader
        title="Household rules"
        subtitle="Clear, kind expectations. Children can see the rules that affect their chores and rewards."
      />
      <QueryBoundary query={q}>
        {(rules) => (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="space-y-4">
              <Card>
                <h2 className="text-lg font-extrabold text-heading">How our home works</h2>
                <div className="mt-2 divide-y divide-line">
                  <Toggle
                    label="Parent review before points"
                    description="A grown-up checks a finished chore before points are awarded."
                    checked={rules.requireApproval}
                    disabled={busy}
                    onChange={(value) => void patch({ requireApproval: value }, "Review rule saved")}
                  />
                  <Toggle
                    label="Children can request an extra chore"
                    description="A parent still chooses a suitable task."
                    checked={rules.allowExtraChoreRequests}
                    disabled={busy}
                    onChange={(value) => void patch({ allowExtraChoreRequests: value }, "Extra-chore rule saved")}
                  />
                  <Toggle
                    label="Children can suggest a reward"
                    description="A parent decides and sets the points goal."
                    checked={rules.allowCustomRewardRequests}
                    disabled={busy}
                    onChange={(value) => void patch({ allowCustomRewardRequests: value }, "Reward rule saved")}
                  />
                  <Toggle
                    label="Optional bonus challenges"
                    description="Challenges stay voluntary and a parent awards the points."
                    checked={rules.allowBonusChallenges}
                    disabled={busy}
                    onChange={(value) => void patch({ allowBonusChallenges: value }, "Challenge rule saved")}
                  />
                </div>
              </Card>
              <Card>
                <h2 className="text-lg font-extrabold text-heading">When something is overdue</h2>
                <p className="mt-1 text-sm text-ink-muted">No automatic point penalties.</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {OVERDUE.map((option) => {
                    const on = rules.overdueHandling === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={on}
                        disabled={busy}
                        onClick={() => void patch({ overdueHandling: option.value }, "Overdue rule saved")}
                        className={`rounded-card border p-3 text-left transition ${on ? "border-gold-500 bg-gold-soft" : "border-line bg-raised hover:border-celadon-600"}`}
                      >
                        <span className="text-sm font-bold text-heading">{option.title}</span>
                        <p className="mt-1 text-xs leading-5 text-ink-soft">{option.description}</p>
                      </button>
                    );
                  })}
                </div>
              </Card>
              <Card>
                <TextArea
                  label="Our points promise"
                  hint="Shown to the family so everyone knows how points work."
                  rows={3}
                  value={note ?? rules.pointsPolicyNote}
                  onChange={(event) => setNote(event.target.value)}
                />
                <Button
                  className="mt-3"
                  variant="secondary"
                  disabled={busy || note === null || note === rules.pointsPolicyNote}
                  onClick={async () => {
                    await patch({ pointsPolicyNote: note ?? "" }, "Note saved");
                    setNote(null);
                  }}
                >
                  Save note
                </Button>
              </Card>
            </div>
            <div className="space-y-4">
              <Card className="border-gold-500/30 bg-gold-faint">
                <h2 className="text-lg font-extrabold text-heading">Age is a starting point</h2>
                <p className="mt-2 text-sm leading-6 text-ink-soft">Parents choose what feels suitable for each child. A chore marked unsuitable is never assigned.</p>
                <Link href="/parent/family" className="mt-3 inline-flex font-semibold text-gold-400 underline underline-offset-4">Edit suitability by child</Link>
              </Card>
              <Card>
                <h2 className="text-lg font-extrabold text-heading">Photos</h2>
                <p className="mt-2 text-sm leading-6 text-ink-muted">Evidence is optional unless a chore asks for it. Set that on the chore itself, not for the whole house.</p>
                <Link href="/parent/chores" className="mt-3 inline-flex font-semibold text-gold-400 underline underline-offset-4">Review chores</Link>
              </Card>
              <Card className="bg-indigo-950">
                <p className="text-xs font-bold uppercase tracking-[0.13em] text-gold-400">Family visibility</p>
                <p className="mt-2 text-sm leading-6 text-ink-soft">These switches are the live household rules. Children see the ones that change what they can request.</p>
              </Card>
            </div>
          </div>
        )}
      </QueryBoundary>
    </>
  );
}
