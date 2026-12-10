"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Member, Role } from "@/lib/contracts/types";
import { errorMessage, useQuery } from "@/lib/data/hooks";
import { useRepository } from "@/lib/data/provider";
import { DEMO_SETUP_ACTOR } from "@/lib/data/demo/demo-repository";
import { startOfWeek, todayString } from "@/lib/dates";
import { useAuth } from "@/lib/session/auth";
import { useSession } from "@/lib/session/session";
import { Avatar, Badge, Button, Card, Modal, TextField, Toggle, cn, useToast } from "@/components/ui";
import { DemoBanner } from "@/components/app/DemoBanner";
import { Logo } from "@/components/app/Logo";
import { MemberForm } from "@/components/app/MemberForm";
import { QueryBoundary } from "@/components/app/QueryBoundary";

const STEPS = ["Family", "Who's home", "Personalise", "All set"] as const;
const ACTOR = DEMO_SETUP_ACTOR;

function Stepper({ step }: { step: number }) {
  return (
    <ol aria-label="Setup progress" className="mb-10 flex items-center justify-center gap-1.5 sm:gap-2">
      {STEPS.map((label, i) => (
        <li key={label} aria-current={i === step ? "step" : undefined} className="flex items-center gap-1.5 sm:gap-2">
          <span className={cn("grid size-8 place-items-center rounded-full text-sm font-bold transition-colors duration-200", i < step ? "bg-gold-500 text-indigo-900" : i === step ? "bg-gold-soft text-gold-400 ring-2 ring-gold-500" : "bg-raised text-ink-muted")}>
            {i < step ? "✓" : i + 1}
          </span>
          <span className={cn("hidden text-sm font-semibold sm:inline", i === step ? "text-heading" : "text-ink-muted")}>{label}</span>
          {i < STEPS.length - 1 && <span aria-hidden className={cn("h-0.5 w-5 rounded-full sm:w-8", i < step ? "bg-gold-500" : "bg-indigo-500")} />}
        </li>
      ))}
    </ol>
  );
}

function Choice<T extends string>({ value, current, onPick, icon, title, text }: { value: T; current: T; onPick: (v: T) => void; icon: string; title: string; text: string }) {
  const on = value === current;
  return (
    <button type="button" role="radio" aria-checked={on} onClick={() => onPick(value)} className={cn("lift flex w-full items-start gap-3 rounded-card border bg-surface p-4 text-left", on ? "border-gold-500 shadow-glow" : "border-line")}>
      <span aria-hidden className="text-2xl">{icon}</span>
      <span className="min-w-0"><span className="block font-bold text-heading">{title}</span><span className="block text-sm text-ink-muted">{text}</span></span>
    </button>
  );
}

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div><h2 className="text-lg font-bold">{title}</h2>{hint && <p className="text-sm text-ink-muted">{hint}</p>}</div>
      {children}
    </section>
  );
}

/** Sign-up → onboarding: family, people, personalisation, done. */
export default function OnboardingPage() {
  const router = useRouter();
  const repo = useRepository();
  const { account, ready } = useAuth();
  const { signOut } = useSession();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Member | { role: Role } | null>(null);
  // personalisation
  const [review, setReview] = useState<"check" | "trust">("check");
  const [motivation, setMotivation] = useState<"small" | "mix" | "big">("mix");
  const [kidsSuggest, setKidsSuggest] = useState(true);
  const [kidsExtra, setKidsExtra] = useState(true);
  const [challenges, setChallenges] = useState(true);
  const [planNow, setPlanNow] = useState(true);
  const q = useQuery(async (r) => ({ household: await r.getHousehold(), members: await r.listMembers() }));

  useEffect(() => {
    if (ready && !account) router.replace("/auth?mode=signup");
  }, [ready, account, router]);

  async function saveFamily(currentName: string, members: Member[]) {
    const familyName = (name ?? currentName).trim();
    if (!familyName) return setError("Give your family a name, like “The Tan Family”.");
    setError(null);
    setBusy(true);
    try {
      await repo.updateHousehold({ name: familyName });
      // The person who signed up is the first grown-up.
      if (account && !members.some((m) => m.role === "parent")) {
        await repo.createMember({ name: account.name, role: "parent", age: null, avatar: "🌻", color: "sun" }, ACTOR);
      }
      setStep(1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function savePersonalisation() {
    setBusy(true);
    try {
      await repo.updateRules({ requireApproval: review === "check", allowCustomRewardRequests: kidsSuggest, allowExtraChoreRequests: kidsExtra, allowBonusChallenges: challenges }, ACTOR);
      if (review === "trust") {
        for (const c of await repo.listChores()) if (c.requiresReview && c.effortPoints <= 2) await repo.updateChore(c.id, { requiresReview: false }, ACTOR);
      }
      const scale = motivation === "small" ? 0.6 : motivation === "big" ? 1.5 : 1;
      if (scale !== 1) {
        for (const r of await repo.listRewards()) if (r.origin === "catalogue") await repo.updateReward(r.id, { pointsCost: Math.max(10, Math.round((r.pointsCost * scale) / 10) * 10) }, ACTOR);
      }
      const kids = (await repo.listMembers()).filter((m) => m.role === "child");
      if (planNow && kids.length) {
        const res = await repo.planWeek(startOfWeek(todayString()), ACTOR);
        toast.success(`Your first week is planned: ${res.created.length} chores shared fairly`);
      }
      setStep(3);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh">
      <DemoBanner />
      <main id="main" className="mx-auto max-w-2xl px-6 pb-[calc(3rem+var(--sab))] pt-10 sm:py-14">
        <Logo className="mx-auto mb-8 w-44" priority />
        <Stepper step={step} />
        <QueryBoundary query={q}>
          {({ household, members }) => {
            const parents = members.filter((m) => m.role === "parent");
            const kids = members.filter((m) => m.role === "child");

            if (step === 0) {
              return (
                <section aria-labelledby="s0" className="flex flex-col gap-6">
                  <div className="text-center">
                    <h1 id="s0" className="text-3xl font-extrabold">Welcome{account ? `, ${account.name}` : ""} 👋</h1>
                    <p className="mx-auto mt-3 max-w-md leading-relaxed text-ink-soft">Let&apos;s set up your home. It takes about two minutes, and you can change anything later.</p>
                  </div>
                  <Card>
                    <TextField label="What's your family called?" value={name ?? household.name} onChange={(e) => setName(e.target.value)} placeholder="e.g. The Tan Family" error={error} />
                  </Card>
                  <div className="flex justify-end">
                    <Button size="lg" loading={busy} onClick={() => saveFamily(household.name, members)}>Continue</Button>
                  </div>
                </section>
              );
            }

            if (step === 1) {
              const group = (title: string, list: Member[], role: Role, addLabel: string, hint: string) => (
                <Card>
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                    <div><h2 className="text-lg font-bold">{title}</h2><p className="text-sm text-ink-muted">{hint}</p></div>
                    <Button size="sm" variant="secondary" onClick={() => setEditing({ role })}>+ {addLabel}</Button>
                  </div>
                  {list.length === 0 ? (
                    <p className="rounded-control border border-dashed border-line px-4 py-6 text-center text-sm text-ink-muted">No one added yet.</p>
                  ) : (
                    <ul className="grid gap-4 sm:grid-cols-2">
                      {list.map((m) => (
                        <li key={m.id}>
                          <button type="button" onClick={() => setEditing(m)} className="lift flex w-full items-center gap-3 rounded-control border border-line bg-raised p-3.5 text-left" aria-label={`Edit ${m.name}`}>
                            <Avatar member={m} />
                            <span className="min-w-0 flex-1"><span className="block truncate font-bold text-heading">{m.name}</span><span className="text-xs text-ink-muted">{m.role === "child" ? `Age ${m.age}` : "Grown-up"}</span></span>
                            <span className="text-sm font-semibold text-gold-400">Edit</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              );
              return (
                <section aria-labelledby="s1" className="flex flex-col gap-5">
                  <div className="text-center">
                    <h1 id="s1" className="text-3xl font-extrabold">Who&apos;s at home?</h1>
                    <p className="mx-auto mt-3 max-w-md leading-relaxed text-ink-soft">Just a first name, an age for children, and a fun avatar. Nothing else.</p>
                  </div>
                  {group("Grown-ups", parents, "parent", "Add a grown-up", "They manage chores, rewards and rules.")}
                  {group("Children", kids, "child", "Add a child", "Ages only suggest suitable chores. You always decide.")}
                  <div className="flex justify-between gap-3">
                    <Button variant="ghost" onClick={() => setStep(0)}>Back</Button>
                    <Button size="lg" disabled={parents.length === 0} onClick={() => setStep(2)}>{parents.length === 0 ? "Add a grown-up to continue" : kids.length === 0 ? "Continue without kids" : "Continue"}</Button>
                  </div>
                  <Modal open={!!editing} onClose={() => setEditing(null)} title={editing && "id" in editing ? `Edit ${editing.name}` : editing?.role === "parent" ? "Add a grown-up" : "Add a child"}>
                    {editing && (
                      <MemberForm
                        key={"id" in editing ? editing.id : `new-${editing.role}`}
                        initial={"id" in editing ? editing : undefined}
                        defaultRole={editing.role}
                        seed={members.length}
                        lockRole
                        submitLabel={"id" in editing ? "Save" : "Add"}
                        onCancel={() => setEditing(null)}
                        onSubmit={async (v) => {
                          if ("id" in editing) await repo.updateMember(editing.id, v, ACTOR);
                          else await repo.createMember(v, ACTOR);
                          toast.success("id" in editing ? `${v.name} updated` : `${v.name} added`);
                          setEditing(null);
                        }}
                      />
                    )}
                  </Modal>
                </section>
              );
            }

            if (step === 2) {
              return (
                <section aria-labelledby="s2" className="flex flex-col gap-8">
                  <div className="text-center">
                    <h1 id="s2" className="text-3xl font-extrabold">Make it yours</h1>
                    <p className="mx-auto mt-3 max-w-md leading-relaxed text-ink-soft">A few quick choices so Homelytics fits how your family works.</p>
                  </div>
                  <Question title="When a chore is done…" hint="You can change this per chore later.">
                    <div role="radiogroup" aria-label="Review style" className="grid gap-4 sm:grid-cols-2">
                      <Choice value="check" current={review} onPick={setReview} icon="🔍" title="I'll check each one" text="Points are added after you review." />
                      <Choice value="trust" current={review} onPick={setReview} icon="🤝" title="Trust, then spot-check" text="Quick chores award points straight away." />
                    </div>
                  </Question>
                  <Question title="What motivates your kids most?">
                    <div role="radiogroup" aria-label="Reward style" className="grid gap-4 sm:grid-cols-3">
                      <Choice value="small" current={motivation} onPick={setMotivation} icon="🍦" title="Small treats often" text="Cheaper rewards, quick wins." />
                      <Choice value="mix" current={motivation} onPick={setMotivation} icon="🎁" title="A bit of both" text="Balanced reward prices." />
                      <Choice value="big" current={motivation} onPick={setMotivation} icon="🎯" title="Saving for big goals" text="Bigger rewards worth waiting for." />
                    </div>
                  </Question>
                  <Question title="Kids can…">
                    <Card className="flex flex-col gap-1 py-3">
                      <Toggle label="Suggest their own rewards" description="You approve and set the points target." checked={kidsSuggest} onChange={setKidsSuggest} />
                      <Toggle label="Ask for extra chores" description="To earn more points when they want to." checked={kidsExtra} onChange={setKidsExtra} />
                      <Toggle label="Join bonus challenges" description="Optional team goals you create." checked={challenges} onChange={setChallenges} />
                    </Card>
                  </Question>
                  {kids.length > 0 && (
                    <Card className="border-gold-500/40 bg-gold-faint">
                      <Toggle label="Plan this week for me" description={`Share starter chores fairly between ${kids.map((k) => k.name).join(" and ")}, by effort and age.`} checked={planNow} onChange={setPlanNow} />
                    </Card>
                  )}
                  <div className="flex justify-between gap-3">
                    <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
                    <Button size="lg" loading={busy} onClick={savePersonalisation}>Save & continue</Button>
                  </div>
                </section>
              );
            }

            return (
              <section aria-labelledby="s3" className="flex flex-col items-center gap-7 text-center">
                <h1 id="s3" className="text-3xl font-extrabold">You&apos;re all set, {household.name}! 🎉</h1>
                <ul className="flex flex-wrap justify-center gap-5">
                  {members.map((m) => (
                    <li key={m.id} className="flex flex-col items-center gap-1.5"><Avatar member={m} size="lg" /><span className="font-semibold text-heading">{m.name}</span><Badge tone={m.role === "parent" ? "brand" : "sun"}>{m.role === "parent" ? "Grown-up" : `Age ${m.age}`}</Badge></li>
                  ))}
                </ul>
                <Card className="w-full text-left">
                  <h2 className="mb-3 font-bold">What happens next</h2>
                  <ol className="list-decimal space-y-2 pl-5 leading-relaxed text-ink-soft">
                    <li>Grown-ups review the plan and tweak anything in <b className="text-heading">Chores</b>.</li>
                    <li>Kids open their profile to see today&apos;s chores and what &ldquo;done well&rdquo; looks like.</li>
                    <li>Points add up towards rewards you agree on together.</li>
                  </ol>
                </Card>
                <Button size="lg" onClick={() => { signOut(); router.push("/profiles"); }}>Choose who&apos;s using the app →</Button>
              </section>
            );
          }}
        </QueryBoundary>
      </main>
    </div>
  );
}
