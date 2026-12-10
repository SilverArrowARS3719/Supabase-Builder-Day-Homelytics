"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { formatDay, formatTimestamp } from "@/lib/dates";
import { useMe } from "@/lib/session/session";
import { Badge, Button, Card, CardHeader, Checkbox, PageHeader, ProgressBar, TickBox, PointsChip, SegmentedControl, StatusPill, TextArea } from "@/components/ui";
import { EvidenceField } from "@/components/app/EvidenceField";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

export default function ChildChorePage() {
  const { id } = useParams<{ id: string }>();
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [checked, setChecked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [evidence, setEvidence] = useState<string | null>(null);
  const [kind, setKind] = useState<"review" | "redo">("review");
  const [message, setMessage] = useState("");

  const q = useQuery(async (r) => {
    const assignment = await r.getAssignment(id);
    const [chore, completions, rules] = await Promise.all([r.getChore(assignment.choreId), r.listCompletions({ memberId: me.id }), r.getRules()]);
    const completion = completions.find((c) => c.assignmentId === id) ?? null;
    const appeals = completion ? (await r.listAppeals({ memberId: me.id })).filter((a) => a.completionId === completion.id) : [];
    return { assignment, chore, completion, appeals, rules };
  }, [id, me.id]);

  return (
    <QueryBoundary query={q}>
      {({ assignment, chore, completion, appeals, rules }) => {
        if (assignment.assigneeId !== me.id) return <Card><p>This chore belongs to someone else.</p><Link href="/child" className="font-semibold text-forest-700 underline">Back to my day</Link></Card>;
        const canSubmit = assignment.status === "assigned" || assignment.status === "redo";
        const evidenceNeeded = chore.evidenceRequired || rules.evidenceRequiredChoreIds.includes(chore.id);
        const openAppeal = appeals.find((a) => a.status === "open");
        const feedbackFor = (itemId: string) => completion?.decision?.itemFeedback.find((f) => f.checklistItemId === itemId && !f.met);
        return (
          <>
            <p className="mb-2"><Link href="/child" className="text-sm font-semibold text-forest-700 underline underline-offset-4">← My day</Link></p>
            <PageHeader title={chore.name} subtitle={chore.description} action={<StatusPill status={assignment.status} />} />
            <div className="mb-4 flex flex-wrap gap-2"><Badge tone="brand">{chore.room}</Badge><Badge>{formatDay(assignment.dueDate)}</Badge>{chore.estimatedMinutes && <Badge>about {chore.estimatedMinutes} min</Badge>}<PointsChip points={chore.rewardPoints} /></div>

            <div className="flex flex-col gap-4">
              <Card>
                <CardHeader title="What “done well” looks like" subtitle={canSubmit ? "Tick each one as you finish it." : undefined} />
                {canSubmit && (<div className="mb-3 flex items-center gap-3"><ProgressBar value={checked.length} max={chore.checklist.length} label="Checklist progress" className="flex-1" /><span className="text-sm font-semibold tabular-nums text-ink-soft">{checked.length}/{chore.checklist.length}</span></div>)}
                <ul className="flex flex-col">
                  {chore.checklist.map((item) => {
                    const fb = feedbackFor(item.id);
                    return (
                      <li key={item.id}>
                        {canSubmit ? (
                          <Checkbox label={item.text} checked={checked.includes(item.id)} onChange={(v) => setChecked((cur) => (v ? [...cur, item.id] : cur.filter((x) => x !== item.id)))} />
                        ) : (
                          <p className="flex gap-3 py-2"><TickBox checked={!!completion?.checkedItemIds.includes(item.id)} />{item.text}</p>
                        )}
                        {fb && <p className="mb-2 ml-8 rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">Feedback: {fb.note || "Take another look at this one."}</p>}
                      </li>
                    );
                  })}
                </ul>
              </Card>

              {canSubmit && (
                <Card>
                  <CardHeader title="Finished?" />
                  <div className="flex flex-col gap-3">
                    <TextArea label="Add a note (optional)" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Anything your parent should know?" />
                    {evidenceNeeded && <EvidenceField value={evidence} onChange={setEvidence} required label="Photo of the finished job" />}
                    <Button size="lg" variant="accent" className={checked.length === chore.checklist.length ? "animate-glow" : ""} loading={busy} onClick={async () => { const r = await run(() => repo.submitCompletion({ assignmentId: id, checkedItemIds: checked, note, evidenceRef: evidence }, me.id), chore.requiresReview || rules.requireApproval ? "Submitted! A parent will take a look." : "Done! Points added."); if (r) { setChecked([]); setNote(""); } }}>
                      I&apos;m done: submit
                    </Button>
                    {checked.length < chore.checklist.length && <p className="text-xs text-ink-muted">Tip: tick everything you&apos;ve finished so your parent can see it.</p>}
                  </div>
                </Card>
              )}

              {completion && completion.status === "submitted" && <Card className="border-gold-500/40 bg-gold-faint"><p className="font-semibold">Submitted {formatTimestamp(completion.submittedAt)}.</p><p className="text-ink-soft">Thanks! A parent will look at it soon.</p></Card>}

              {completion?.decision && (
                <Card className={completion.status === "awarded" ? "border-success/40 bg-success-soft" : ""}>
                  <CardHeader title={completion.status === "awarded" ? "🎉 Points awarded" : "Points withheld this time"} />
                  {completion.status === "awarded" && <PointsChip points={completion.decision.points} signed className="text-base" />}
                  {completion.decision.reason && <p className="mt-2 rounded-control bg-surface/70 px-3 py-2 text-ink-soft"><span className="font-semibold">{completion.status === "awarded" ? "Note: " : "Why: "}</span>{completion.decision.reason}</p>}
                  {completion.decision.evidenceRef && <p className="mt-2 text-xs text-ink-muted">Your parent attached evidence: {completion.decision.evidenceRef.replace("demo-evidence:", "")}</p>}
                </Card>
              )}

              {completion?.status === "withheld" && assignment.status === "withheld" && !openAppeal && (
                <Card>
                  <CardHeader title="Think this should be looked at again?" subtitle="It's okay to ask. Your parent will read it and reply." />
                  <div className="flex flex-col gap-3">
                    <SegmentedControl label="What would you like?" value={kind} onChange={setKind} options={[{ value: "review", label: "Please review it" }, { value: "redo", label: "Let me redo it" }]} />
                    <TextArea label="Tell your parent why" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} />
                    <Button variant="secondary" loading={busy} onClick={async () => { const r = await run(() => repo.submitAppeal({ completionId: completion.id, kind, message }, me.id), "Sent. A parent will reply."); if (r) setMessage(""); }}>Ask for a second look</Button>
                  </div>
                </Card>
              )}

              {appeals.map((a) => (
                <Card key={a.id} className={a.status === "open" ? "border-gold-500/40 bg-gold-faint" : ""}>
                  <CardHeader title="Your second-look request" action={<StatusPill status={a.status} />} />
                  <p>“{a.message}”</p>
                  {a.resolution?.explanation && <p className="mt-2 rounded-control bg-cream-100 px-3 py-2 text-ink-soft"><span className="font-semibold">Parent reply: </span>{a.resolution.explanation}</p>}
                  {a.status === "redo" && <p className="mt-2 font-semibold text-forest-700">You can try this one again. It&apos;s back on your list.</p>}
                </Card>
              ))}
            </div>
          </>
        );
      }}
    </QueryBoundary>
  );
}
