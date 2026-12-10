"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import type { ItemFeedback } from "@/lib/contracts/types";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { formatTimestamp } from "@/lib/dates";
import { useMe } from "@/lib/session/session";
import { Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, PageHeader, PointsChip, SegmentedControl, StatusPill, TextArea, TextField, TickBox, cn, useToast } from "@/components/ui";
import { EvidenceField } from "@/components/app/EvidenceField";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { errorMessage } from "@/lib/data/hooks";

export default function ReviewDetailPage() {
  const { completionId } = useParams<{ completionId: string }>();
  const repo = useRepository();
  const me = useMe();
  const toast = useToast();
  const q = useQuery(async (r) => {
    const completion = await r.getCompletion(completionId);
    const [chore, members, appeals] = await Promise.all([r.getChore(completion.choreId), r.listMembers(), r.listAppeals()]);
    return { completion, chore, members, appeals: appeals.filter((a) => a.completionId === completionId) };
  }, [completionId]);

  const [mode, setMode] = useState<null | "award" | "withhold">(null);
  const [points, setPoints] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [met, setMet] = useState<Record<string, { met: boolean; note: string }>>({});
  const [appealOpen, setAppealOpen] = useState(false);

  return (
    <QueryBoundary query={q}>
      {({ completion, chore, members, appeals }) => {
        const child = members.find((m) => m.id === completion.submittedById)!;
        const pending = completion.status === "submitted";
        const openAppeal = appeals.find((a) => a.status === "open");
        const feedback = (): ItemFeedback[] => chore.checklist.map((i) => ({ checklistItemId: i.id, met: met[i.id]?.met ?? completion.checkedItemIds.includes(i.id), note: met[i.id]?.note ?? "" })).filter((f) => !f.met || f.note);
        const pts = points ?? String(chore.rewardPoints);

        async function confirm() {
          try {
            if (mode === "award") {
              await repo.decideCompletion({ completionId: completion.id, kind: "award", points: Number(pts), itemFeedback: feedback(), reason: reason.trim() }, me.id);
              toast.success(`${pts} points awarded to ${child.name}`);
            } else {
              if (!reason.trim()) { setReasonError("Please explain why points are being withheld. The child will see this."); return; }
              await repo.decideCompletion({ completionId: completion.id, kind: "withhold", reason: reason.trim(), evidenceRef: evidence, itemFeedback: feedback() }, me.id);
              toast.success("Points withheld, and the reason is recorded");
            }
            setMode(null); setReason(""); setEvidence(null); setReasonError(null);
          } catch (e) {
            toast.error(errorMessage(e));
            setMode(null);
          }
        }

        return (
          <>
            <p className="mb-2"><Link href="/parent/review" className="text-sm font-semibold text-forest-700 underline underline-offset-4">← Review</Link></p>
            <PageHeader title={chore.name} subtitle={`Submitted by ${child.name} · ${formatTimestamp(completion.submittedAt)}`} action={<StatusPill status={completion.status} />} />
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="md:col-span-2">
                <div className="flex items-center gap-3">
                  <Avatar member={child} size="lg" />
                  <div>
                    <p className="font-bold">{child.name}</p>
                    {completion.note ? <p className="text-ink-soft">“{completion.note}”</p> : <p className="text-sm text-ink-muted">No note added.</p>}
                    {completion.evidenceRef && <Badge tone="info" className="mt-1">Evidence: {completion.evidenceRef.replace("demo-evidence:", "")}</Badge>}
                  </div>
                </div>
              </Card>
              <Card className="md:col-span-2">
                <CardHeader title="Quality checklist" subtitle={pending ? "Check each item. Notes on specific items help the child improve." : "Checks as submitted."} />
                <ul className="flex flex-col gap-3">
                  {chore.checklist.map((item) => {
                    const childTicked = completion.checkedItemIds.includes(item.id);
                    const m = met[item.id] ?? { met: childTicked, note: "" };
                    return (
                      <li key={item.id} className="rounded-control border border-line p-3">
                        <div className="flex items-start gap-2">
                          <TickBox checked={childTicked} />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">{item.text}</p>
                            <p className="text-xs text-ink-muted">{childTicked ? `${child.name} ticked this` : `${child.name} didn't tick this`}</p>
                          </div>
                          {pending && (
                            <SegmentedControl label={`Is “${item.text}” met?`} value={m.met ? "met" : "not"} onChange={(v) => setMet((cur) => ({ ...cur, [item.id]: { ...m, met: v === "met" } }))} options={[{ value: "met", label: "Met" }, { value: "not", label: "Needs work" }]} />
                          )}
                        </div>
                        {pending && !m.met && (
                          <TextField label="What could be better?" value={m.note} onChange={(e) => setMet((cur) => ({ ...cur, [item.id]: { ...m, note: e.target.value } }))} className="mt-2" placeholder="e.g. The mirror still has streaks near the corner" />
                        )}
                        {!pending && completion.decision?.itemFeedback.find((f) => f.checklistItemId === item.id && !f.met) && (
                          <p className="mt-2 rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">Needs work: {completion.decision.itemFeedback.find((f) => f.checklistItemId === item.id)?.note || "see decision reason"}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Card>

              {pending && (
                <Card className="md:col-span-2">
                  <CardHeader title="Your decision" subtitle="Both choices are recorded in the points history. You can cancel before confirming." />
                  <div className="flex flex-wrap items-end gap-3">
                    <TextField label="Points to award" type="number" inputMode="numeric" min={0} value={pts} onChange={(e) => setPoints(e.target.value)} className="w-40" />
                    <Button variant="primary" size="lg" onClick={() => setMode("award")}>⭐ Award points</Button>
                    <Button variant="secondary" size="lg" onClick={() => setMode("withhold")}>Withhold points</Button>
                  </div>
                </Card>
              )}

              {completion.decision && (
                <Card className="md:col-span-2">
                  <CardHeader title="Decision" />
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={completion.status} />
                    {completion.decision.kind === "award" && <PointsChip points={completion.decision.points} signed />}
                    <span className="text-sm text-ink-muted">{formatTimestamp(completion.decision.decidedAt)} by {members.find((m) => m.id === completion.decision!.decidedById)?.name ?? "Auto-approval"}</span>
                  </div>
                  {completion.decision.reason && <p className="mt-2 rounded-control bg-cream-100 px-3 py-2 text-ink-soft"><span className="font-semibold">Reason: </span>{completion.decision.reason}</p>}
                </Card>
              )}

              {appeals.length > 0 && (
                <Card className={cn("md:col-span-2", openAppeal && "border-gold-500/40 bg-gold-faint")}>
                  <CardHeader title="Second-look request" subtitle="Appeals are a normal, healthy part of fairness." />
                  <ul className="flex flex-col gap-3">
                    {appeals.map((a) => (
                      <li key={a.id} className="rounded-control bg-raised p-3 ring-1 ring-line">
                        <p className="text-sm text-ink-muted">{members.find((m) => m.id === a.requestedById)?.name} asked for {a.kind === "redo" ? "a redo" : "a review"} · <StatusPill status={a.status} /></p>
                        <p className="mt-1">“{a.message}”</p>
                        {a.resolution && <p className="mt-2 rounded-control bg-cream-100 px-3 py-2 text-sm text-ink-soft"><span className="font-semibold">Your reply: </span>{a.resolution.explanation || "—"}</p>}
                      </li>
                    ))}
                  </ul>
                  {openAppeal && <Button className="mt-3" variant="accent" onClick={() => setAppealOpen(true)}>Respond</Button>}
                </Card>
              )}
            </div>

            <ConfirmDialog
              open={mode === "award"}
              title={`Award ${pts} points to ${child.name}?`}
              description="Points are added once for this submission. This can't be awarded twice."
              confirmLabel="Award points"
              onCancel={() => { setMode(null); setReason(""); }}
              onConfirm={confirm}
            >
              <TextArea label="Encouraging note (optional)" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-3" rows={2} placeholder="Great job on the corners!" />
            </ConfirmDialog>
            <ConfirmDialog
              open={mode === "withhold"}
              title={`Withhold points for ${child.name}?`}
              description="A reason is required. The child will see it, along with how to ask for a second look."
              confirmLabel="Withhold points"
              tone="danger"
              onCancel={() => { setMode(null); setReasonError(null); setReason(""); }}
              onConfirm={confirm}
            >
              <div className="mt-3 flex flex-col gap-3">
                <TextArea label="Reason (required)" value={reason} error={reasonError} onChange={(e) => { setReason(e.target.value); setReasonError(null); }} rows={3} placeholder="Refer to the checklist, e.g. “The sink wasn't dried, so check 1 isn't met yet.”" />
                <EvidenceField value={evidence} onChange={setEvidence} />
              </div>
            </ConfirmDialog>
            {openAppeal && <AppealModal open={appealOpen} onClose={() => setAppealOpen(false)} appealId={openAppeal.id} childName={child.name} />}
          </>
        );
      }}
    </QueryBoundary>
  );
}

function AppealModal({ open, onClose, appealId, childName }: { open: boolean; onClose: () => void; appealId: string; childName: string }) {
  const repo = useRepository();
  const me = useMe();
  const toast = useToast();
  const [outcome, setOutcome] = useState<"approved" | "redo" | "maintained">("redo");
  const [explanation, setExplanation] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open={open}
      title={`Reply to ${childName}`}
      confirmLabel="Send reply"
      onCancel={onClose}
      onConfirm={async () => {
        try {
          await repo.resolveAppeal({ appealId, outcome, explanation }, me.id);
          toast.success("Reply sent and recorded");
          setError(null); setExplanation(""); onClose();
        } catch (e) { setError(errorMessage(e)); }
      }}
    >
      <div className="mt-2 flex flex-col gap-3">
        <SegmentedControl label="Outcome" value={outcome} onChange={setOutcome} options={[{ value: "redo", label: "Let them redo" }, { value: "approved", label: "Award points" }, { value: "maintained", label: "Keep decision" }]} />
        <TextArea label={outcome === "maintained" ? "Why the decision stands (required)" : "Message (optional)"} value={explanation} onChange={(e) => setExplanation(e.target.value)} error={error} rows={3} />
      </div>
    </ConfirmDialog>
  );
}
