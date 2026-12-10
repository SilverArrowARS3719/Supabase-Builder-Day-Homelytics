"use client";

import { useState } from "react";
import { eligibilityLabel, isEligible } from "@/lib/contracts/eligibility";
import type { Chore, ChoreAssignment, Member } from "@/lib/contracts/types";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { addDays, formatDay, startOfWeek, todayString, weekDays } from "@/lib/dates";
import { useMe } from "@/lib/session/session";
import { Avatar, Badge, Button, Card, ConfirmDialog, Modal, PageHeader, Select, StatusPill, Toggle, cn, useToast } from "@/components/ui";
import { FairnessCard } from "@/components/app/FairnessCard";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";

function Chip({ a, chore, onOpen }: { a: ChoreAssignment; chore: Chore | undefined; onOpen: () => void }) {
  const done = a.status === "awarded";
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "w-full rounded-control border px-2.5 py-1.5 text-left text-sm leading-tight transition-colors hover:border-forest-500",
        done ? "border-success/30 bg-success-soft" : a.status === "submitted" ? "border-gold-500/40 bg-gold-faint" : "border-line bg-raised",
      )}
    >
      <span className="block font-semibold text-forest-900">{a.fixed ? "📌 " : ""}{chore?.name ?? "Chore"}</span>
      <span className="text-xs text-ink-muted">Effort {chore?.effortPoints}{a.status !== "assigned" ? ` · ${a.status === "awarded" ? "done" : a.status}` : ""}</span>
    </button>
  );
}

export default function PlannerPage() {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const toast = useToast();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(todayString()));
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ memberId: string; date: string } | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const days = weekDays(weekStart);
  const today = todayString();

  const q = useQuery(async (r) => {
    const [members, chores, assignments] = await Promise.all([
      r.listMembers(),
      r.listChores(),
      r.listAssignments({ from: weekStart, to: addDays(weekStart, 6) }),
    ]);
    return { members, chores, assignments: assignments.filter((a) => a.status !== "cancelled") };
  }, [weekStart]);

  async function autoPlan() {
    const res = await run(() => repo.planWeek(weekStart, me.id));
    if (!res) return;
    setSkipped(res.skipped.map((s) => s.reason));
    toast.success(res.created.length ? `Planned ${res.created.length} chore${res.created.length === 1 ? "" : "s"}, balanced by effort` : "Nothing new to plan: the week is already covered");
  }

  return (
    <>
      <PageHeader
        title="Weekly planner"
        subtitle="See who's doing what, day by day. Auto-plan balances effort and rotates chores; you can always move or pin anything."
        action={<Button variant="accent" loading={busy} onClick={autoPlan}>✨ Auto-plan this week</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Previous week">←</Button>
        <span className="min-w-44 text-center font-bold text-forest-900">{formatDay(weekStart)} – {formatDay(addDays(weekStart, 6))}</span>
        <Button variant="secondary" size="sm" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Next week">→</Button>
        <Button variant="ghost" size="sm" onClick={() => setWeekStart(startOfWeek(today))}>This week</Button>
      </div>
      <p className="mb-4 text-xs text-ink-muted">Demo auto-plan: simple effort balancing and rotation, respecting eligibility and pinned chores.</p>
      {skipped.length > 0 && (
        <div role="status" className="mb-4 rounded-control bg-warning-soft p-3 text-sm text-warning">
          <p className="font-semibold">Couldn&apos;t place everything:</p>
          <ul className="list-disc pl-5">{[...new Set(skipped)].map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      )}
      <QueryBoundary query={q} rows={4}>
        {({ members, chores, assignments }) => {
          const kids = members.filter((m) => m.role === "child");
          const choreOf = (id: string) => chores.find((c) => c.id === id);
          const open = assignments.find((a) => a.id === openId) ?? null;
          return (
            <div className="flex flex-col gap-5">
              {/* desktop grid */}
              <Card className="hidden overflow-x-auto p-0 md:block sm:p-0">
                <table className="w-full min-w-[56rem] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-cream-50">
                      <th scope="col" className="w-32 p-3 text-sm font-bold text-ink-muted">Member</th>
                      {days.map((d) => <th key={d} scope="col" className={cn("p-3 text-sm font-bold", d === today ? "text-forest-900" : "text-ink-muted")}>{formatDay(d)}{d === today && <Badge tone="sun" className="ml-1">Today</Badge>}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {kids.map((k) => (
                      <tr key={k.id} className="border-b border-line last:border-0 align-top">
                        <th scope="row" className="p-3"><span className="flex items-center gap-2"><Avatar member={k} size="sm" /><span className="font-semibold">{k.name}</span></span></th>
                        {days.map((d) => {
                          const list = assignments.filter((a) => a.assigneeId === k.id && a.dueDate === d);
                          return (
                            <td key={d} className={cn("p-1.5", d === today && "bg-sun-50/60")}>
                              <div className="flex flex-col gap-1.5">
                                {list.map((a) => <Chip key={a.id} a={a} chore={choreOf(a.choreId)} onOpen={() => setOpenId(a.id)} />)}
                                <button type="button" onClick={() => setAdding({ memberId: k.id, date: d })} className="min-h-8 rounded-control border border-dashed border-line text-sm text-ink-muted hover:border-forest-500 hover:text-forest-900" aria-label={`Add a chore for ${k.name} on ${formatDay(d)}`}>+</button>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>

              {/* mobile: day by day */}
              <div className="flex flex-col gap-3 md:hidden">
                {days.map((d) => (
                  <Card key={d} className={cn(d === today && "border-gold-500/40 bg-gold-faint/50")}>
                    <h2 className="mb-2 flex items-center gap-2 font-bold text-forest-900">{formatDay(d, { long: true })}{d === today && <Badge tone="sun">Today</Badge>}</h2>
                    <div className="flex flex-col gap-3">
                      {kids.map((k) => {
                        const list = assignments.filter((a) => a.assigneeId === k.id && a.dueDate === d);
                        return (
                          <div key={k.id}>
                            <p className="mb-1 flex items-center gap-2 text-sm font-semibold"><Avatar member={k} size="sm" />{k.name}</p>
                            <div className="flex flex-col gap-1.5">
                              {list.map((a) => <Chip key={a.id} a={a} chore={choreOf(a.choreId)} onOpen={() => setOpenId(a.id)} />)}
                              <button type="button" onClick={() => setAdding({ memberId: k.id, date: d })} className="min-h-9 rounded-control border border-dashed border-line text-sm text-ink-muted">+ Add chore</button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                ))}
              </div>

              <FairnessCard weekStart={weekStart} />

              <ManageModal assignment={open} members={members} chore={open ? choreOf(open.choreId) : undefined} onClose={() => setOpenId(null)} />
              <AddModal target={adding} members={members} chores={chores} onClose={() => setAdding(null)} />
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}

function ManageModal({ assignment, chore, members, onClose }: { assignment: ChoreAssignment | null; chore?: Chore; members: Member[]; onClose: () => void }) {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [confirm, setConfirm] = useState(false);
  if (!assignment || !chore) return <Modal open={false} onClose={onClose} title="Chore">{null}</Modal>;
  const editable = assignment.status === "assigned" || assignment.status === "redo";
  const who = members.find((m) => m.id === assignment.assigneeId);
  return (
    <>
      <Modal open onClose={onClose} title={chore.name} footer={editable ? <Button variant="danger" onClick={() => setConfirm(true)}>Remove from plan</Button> : undefined}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2"><Badge tone="brand">{chore.room}</Badge><Badge>Effort {chore.effortPoints}</Badge><StatusPill status={assignment.status} /><span className="text-sm text-ink-muted">{formatDay(assignment.dueDate, { long: true })}</span></div>
          {assignment.allocationNote && <p className="rounded-control bg-forest-50 p-3 text-sm text-ink-soft"><span className="font-semibold">Why {who?.name}? </span>{assignment.allocationNote}</p>}
          {editable ? (
            <>
              <Select label="Assigned to" value={assignment.assigneeId} disabled={busy} onChange={(e) => run(() => repo.reassign(assignment.id, e.target.value, true, me.id), "Reassigned and pinned")}>
                {members.filter((m) => m.role === "child").map((m) => (
                  <option key={m.id} value={m.id} disabled={!isEligible(chore, m)}>{m.name}{isEligible(chore, m) ? "" : ` (${eligibilityLabel(chore, m)})`}</option>
                ))}
              </Select>
              <Toggle label="Pin to this person" description="Pinned chores are never moved by auto-plan or rebalance." checked={assignment.fixed} onChange={(v) => run(() => repo.reassign(assignment.id, assignment.assigneeId, v, me.id), v ? "Pinned" : "Unpinned")} />
            </>
          ) : <p className="text-sm text-ink-muted">This chore has been submitted, so it can&apos;t be moved.</p>}
        </div>
      </Modal>
      <ConfirmDialog open={confirm} title="Remove from the plan?" description={`“${chore.name}” won't be on ${who?.name}'s list for that day.`} confirmLabel="Remove" tone="danger" onCancel={() => setConfirm(false)} onConfirm={async () => { await run(() => repo.cancelAssignment(assignment.id, me.id), "Removed from plan"); setConfirm(false); onClose(); }} />
    </>
  );
}

function AddModal({ target, chores, members, onClose }: { target: { memberId: string; date: string } | null; chores: Chore[]; members: Member[]; onClose: () => void }) {
  const repo = useRepository();
  const me = useMe();
  const { run, busy } = useAction();
  const [choreId, setChoreId] = useState("");
  const member = members.find((m) => m.id === target?.memberId);
  if (!target || !member) return <Modal open={false} onClose={onClose} title="Add a chore">{null}</Modal>;
  const eligible = chores.filter((c) => isEligible(c, member));
  const blocked = chores.filter((c) => !isEligible(c, member));
  const value = choreId || eligible[0]?.id || "";
  return (
    <Modal open onClose={onClose} title={`Add a chore for ${member.name}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!value} onClick={async () => { const r = await run(() => repo.assignChore({ choreId: value, assigneeId: member.id, dueDate: target.date, fixed: true }, me.id), "Chore added and pinned"); if (r) { setChoreId(""); onClose(); } }}>Add to plan</Button></>}>
      <p className="mb-3 text-sm text-ink-muted">{formatDay(target.date, { long: true })}. Only chores suitable for {member.name} are listed.</p>
      <Select label="Chore" value={value} onChange={(e) => setChoreId(e.target.value)}>
        {eligible.map((c) => <option key={c.id} value={c.id}>{c.name} (effort {c.effortPoints})</option>)}
      </Select>
      {blocked.length > 0 && <p className="mt-2 text-xs text-ink-muted">Not shown (not marked suitable): {blocked.map((c) => c.name).join(", ")}</p>}
    </Modal>
  );
}
