"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Badge, Button, Card, Checkbox, EmptyState, PageHeader, Select, TextField } from "@/components/ui";
import { QueryBoundary } from "@/components/app/QueryBoundary";
import { useAction } from "@/components/app/useAction";
import { useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { useMe } from "@/lib/session/session";
import type { Member } from "@/lib/contracts/types";

type ChallengeStatus = "open" | "awaiting" | "celebrated";

interface Challenge {
  id: string;
  title: string;
  detail: string;
  points: number;
  due: string;
  status: ChallengeStatus;
  eligibleIds: string[];
  submittedById: string | null;
}

const STORAGE_KEY = "homelytics.challenges.v1";

const STATUS_LABEL: Record<ChallengeStatus, string> = {
  open: "Open",
  awaiting: "Waiting for review",
  celebrated: "Celebrated",
};

function readStored(): Challenge[] | null {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw == null) return null;
  try {
    const parsed = JSON.parse(raw) as Challenge[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function starter(children: Member[]): Challenge[] {
  const ids = children.map((child) => child.id);
  if (ids.length === 0) return [];
  return [
    {
      id: "seed-nook",
      title: "Tidy the reading nook",
      detail: "Put books back and fluff the cushions. Optional — skipping has no penalty.",
      points: 15,
      due: "This week",
      status: "open",
      eligibleIds: ids,
      submittedById: null,
    },
    {
      id: "seed-herbs",
      title: "Water the herb pots",
      detail: "Check the soil first, then give each pot a little water.",
      points: 10,
      due: "Tomorrow",
      status: "open",
      eligibleIds: [ids[0]],
      submittedById: null,
    },
  ];
}

export default function ChallengesPage() {
  const me = useMe();
  const repo = useRepository();
  const { run, busy } = useAction();
  const q = useQuery(async (r) => {
    const [rules, members] = await Promise.all([r.getRules(), r.listMembers()]);
    return { rules, members };
  });
  // Client-only page (renders inside <AppFrame> after the profile resolves), so reading localStorage lazily is safe.
  const [storedChallenges, setChallenges] = useState<Challenge[] | null>(() => readStored());
  const [open, setOpen] = useState(false);
  const [pickedEligible, setEligible] = useState<string[]>([]);

  const challengesOn = q.status === "ready" ? q.data.rules.allowBonusChallenges : false;
  const kidIds = q.status === "ready" ? q.data.members.filter((m) => m.role === "child").map((m) => m.id) : [];
  const membersData = q.status === "ready" ? q.data.members : null;
  const challenges = useMemo<Challenge[] | null>(
    () => storedChallenges ?? (membersData ? (challengesOn ? starter(membersData.filter((m) => m.role === "child")) : []) : null),
    [storedChallenges, membersData, challengesOn],
  );
  const eligible = pickedEligible.length ? pickedEligible : kidIds;

  // Persist the first seeded set once (no state updates here).
  useEffect(() => {
    if (storedChallenges == null && challenges) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(challenges));
  }, [storedChallenges, challenges]);

  function save(next: Challenge[]) {
    setChallenges(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  return (
    <>
      <PageHeader
        title="Bonus challenges"
        subtitle="Optional extras with a clear point value. Skipping one never costs points."
        action={
          me.role === "parent" && challengesOn ? (
            <Button onClick={() => setOpen((v) => !v)}>{open ? "Close" : "Create a challenge"}</Button>
          ) : undefined
        }
      />
      <QueryBoundary query={q}>
        {({ rules, members }) => {
          const kids = members.filter((m) => m.role === "child");
          const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? "Someone";
          if (!rules.allowBonusChallenges) {
            return (
              <EmptyState
                icon="🏆"
                title="Bonus challenges are off"
                description="A parent can turn them on in household rules. Regular chores are unchanged."
                action={me.role === "parent" ? <Link href="/parent/settings/rules" className="font-semibold text-gold-400 underline underline-offset-4">Open rules</Link> : undefined}
              />
            );
          }
          if (challenges == null) return null;
          return (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Card><p className="text-2xl font-extrabold text-heading">{challenges.filter((c) => c.status === "open").length}</p><p className="text-xs text-ink-muted">open now</p></Card>
                <Card><p className="text-2xl font-extrabold text-heading">{challenges.filter((c) => c.status === "celebrated").length}</p><p className="text-xs text-ink-muted">celebrated</p></Card>
                <Card><p className="text-2xl font-extrabold text-gold-400">Optional</p><p className="text-xs text-ink-muted">no penalty for skipping</p></Card>
              </div>

              {open && me.role === "parent" && (
                <Card>
                  <h2 className="text-lg font-extrabold text-heading">New challenge</h2>
                  <form
                    className="mt-3 grid gap-3 md:grid-cols-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      const title = String(data.get("title") || "").trim();
                      const detail = String(data.get("detail") || "").trim();
                      const points = Math.max(1, Math.round(Number(data.get("points")) || 10));
                      const due = String(data.get("due") || "This week");
                      if (!title || !detail) return;
                      save([
                        {
                          id: `ch-${Date.now()}`,
                          title,
                          detail,
                          points,
                          due,
                          status: "open",
                          eligibleIds: eligible.length ? eligible : kids.map((kid) => kid.id),
                          submittedById: null,
                        },
                        ...challenges,
                      ]);
                      event.currentTarget.reset();
                      setOpen(false);
                    }}
                  >
                    <TextField name="title" label="Name" required maxLength={70} placeholder="Make the entryway welcoming" />
                    <TextField name="detail" label="What done looks like" required maxLength={140} placeholder="A clear, kind description" />
                    <TextField name="points" label="Points" type="number" min={1} max={100} defaultValue={10} />
                    <Select name="due" label="Deadline" defaultValue="This week">
                      <option>Today</option>
                      <option>Tomorrow</option>
                      <option>This week</option>
                    </Select>
                    <fieldset className="md:col-span-2">
                      <legend className="mb-1 text-sm font-semibold text-heading">Who can join?</legend>
                      <div className="flex flex-wrap gap-x-4">
                        {kids.map((kid) => (
                          <Checkbox
                            key={kid.id}
                            label={kid.name}
                            checked={eligible.includes(kid.id)}
                            onChange={(on) => setEligible((current) => (on ? [...current, kid.id] : current.filter((id) => id !== kid.id)))}
                          />
                        ))}
                      </div>
                    </fieldset>
                    <div className="md:col-span-2">
                      <Button type="submit">Add challenge</Button>
                    </div>
                  </form>
                </Card>
              )}

              {challenges.length === 0 ? (
                <EmptyState icon="✨" title="No challenges yet" description={me.role === "parent" ? "Create an optional challenge when the family wants a little extra." : "A parent can add an optional challenge. Your usual chores stay as they are."} />
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {challenges.map((challenge) => {
                    const mine = challenge.eligibleIds.includes(me.id);
                    const people = challenge.eligibleIds.map(nameOf).join(", ");
                    return (
                      <Card key={challenge.id} className="relative overflow-hidden">
                        <div className={`absolute inset-y-0 left-0 w-1.5 ${challenge.status === "celebrated" ? "bg-celadon-500" : "bg-gold-500"}`} />
                        <div className="flex flex-col gap-3 pl-2 sm:flex-row sm:items-start">
                          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-raised text-2xl" aria-hidden>{challenge.status === "celebrated" ? "🌼" : "✨"}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-extrabold text-heading">{challenge.title}</h3>
                              <Badge tone={challenge.status === "celebrated" ? "success" : challenge.status === "awaiting" ? "info" : "sun"}>{STATUS_LABEL[challenge.status]}</Badge>
                            </div>
                            <p className="mt-1 text-sm leading-6 text-ink-soft">{challenge.detail}</p>
                            <p className="mt-3 text-xs font-semibold text-ink-muted">{challenge.points} bonus points · Due {challenge.due} · {people || "Anyone"}</p>
                            {challenge.submittedById && <p className="mt-1 text-xs text-ink-muted">{nameOf(challenge.submittedById)} asked for a review.</p>}
                          </div>
                          <div className="flex shrink-0 flex-col gap-2">
                            {challenge.status === "open" && me.role === "child" && mine && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => save(challenges.map((item) => (item.id === challenge.id ? { ...item, status: "awaiting", submittedById: me.id } : item)))}
                              >
                                I did this
                              </Button>
                            )}
                            {challenge.status === "awaiting" && me.role === "parent" && challenge.submittedById && (
                              <Button
                                size="sm"
                                loading={busy}
                                onClick={() => {
                                  const childId = challenge.submittedById;
                                  if (!childId) return;
                                  void run(async () => {
                                    await repo.adjustPoints(
                                      {
                                        memberId: childId,
                                        delta: challenge.points,
                                        reason: `Bonus challenge “${challenge.title}” celebrated.`,
                                      },
                                      me.id,
                                    );
                                    save(challenges.map((item) => (item.id === challenge.id ? { ...item, status: "celebrated" } : item)));
                                  }, "Points added");
                                }}
                              >
                                Award points
                              </Button>
                            )}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
              <p className="text-xs text-ink-muted">Challenge lists stay on this device. Awarded points are written to the family points history.</p>
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}
