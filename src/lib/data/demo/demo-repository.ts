import { HomelyticsError } from "../../contracts/errors";
import { isEligible } from "../../contracts/eligibility";
import type {
  Appeal,
  Chore,
  ChoreAssignment,
  Completion,
  DateString,
  ExtraChoreRequest,
  Household,
  HouseholdRules,
  ID,
  LedgerEvent,
  LedgerEventRefs,
  LedgerEventType,
  Member,
  Redemption,
  RecurrenceStatus,
  Reward,
  RewardRequest,
  WorkloadSummary,
} from "../../contracts/types";
import { addDays, todayString, weekDays, weekday } from "../../dates";
import type {
  AdjustPointsInput,
  AssignInput,
  AssignmentFilter,
  ChoreInput,
  DecideCompletionInput,
  DecideExtraChoreInput,
  DecideRedemptionInput,
  DecideRewardRequestInput,
  HomelyticsRepository,
  LedgerFilter,
  NewMemberInput,
  PlanWeekResult,
  ResolveAppealInput,
  RewardInput,
  SubmitAppealInput,
  SubmitCompletionInput,
  Unsubscribe,
} from "../repository";
import { seedState, type DemoState, type SeedOptions } from "./seed";

/**
 * DEMO MODE ONLY. In-memory repository persisted to localStorage.
 *
 * It enforces the same business rules the real backend must (reasons required,
 * one award per completion, redemption states, eligibility, rules toggles) so
 * the UI behaves honestly, but none of this is real security: the "actor" is
 * whoever the profile switcher says. Cursor's Supabase repository replaces it.
 *
 * Allocation in `planWeek` is a PLACEHOLDER for Cursor's fairness engine
 * (src/lib/domain): lightest effort load among eligible children, rotating
 * away from the previous assignee, deterministic tie-breaks.
 */

const STORAGE_KEY = "homelytics.demo.v1";
export const DEMO_SETUP_ACTOR = "setup"; // onboarding actor before any profile exists
const SETUP_ACTOR = DEMO_SETUP_ACTOR;
const SYSTEM_ACTOR = "system:auto-approve";

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const nowIso = () => new Date().toISOString();

export class DemoRepository implements HomelyticsRepository {
  readonly isDemo = true;
  private state: DemoState;
  private listeners = new Set<() => void>();

  constructor() {
    this.state = this.load() ?? seedState();
  }

  /* ---------------------------- plumbing ---------------------------- */

  private load(): DemoState | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as DemoState;
      return parsed.version === 1 ? parsed : null;
    } catch {
      return null;
    }
  }

  private commit() {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch {
        /* storage full / blocked: keep working in memory */
      }
    }
    this.listeners.forEach((l) => l());
  }

  subscribe(listener: () => void): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Demo-only: restart with the seeded family or a blank household. */
  reset(opts: SeedOptions = {}) {
    this.state = seedState(opts);
    this.commit();
  }

  private id(prefix: string): ID {
    this.state.counter += 1;
    return `${prefix}_${this.state.counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  }

  private member(id: ID): Member {
    const m = this.state.members.find((x) => x.id === id);
    if (!m) throw new HomelyticsError("NOT_FOUND", "That family member could not be found.");
    return m;
  }

  private assertParent(actorId: ID) {
    if (actorId === SETUP_ACTOR || actorId === SYSTEM_ACTOR) return;
    const m = this.state.members.find((x) => x.id === actorId);
    if (!m || m.role !== "parent") {
      throw new HomelyticsError("FORBIDDEN", "Only a parent can do this.");
    }
  }

  private actor(actorId: ID): Member | null {
    return this.state.members.find((x) => x.id === actorId) ?? null;
  }

  private nameOf(id: ID | null): string {
    if (!id) return "Someone";
    if (id === SYSTEM_ACTOR) return "Auto-approval";
    if (id === SETUP_ACTOR) return "Setup";
    return this.state.members.find((m) => m.id === id)?.name ?? "Someone";
  }

  private log(e: {
    type: LedgerEventType;
    memberId: ID | null;
    actorId: ID;
    status: string;
    summary: string;
    pointsDelta?: number;
    refs?: LedgerEventRefs;
    reason?: string;
    evidenceRef?: string | null;
    idempotencyKey?: string | null;
    metadata?: Record<string, unknown>;
  }): LedgerEvent {
    if (e.idempotencyKey && this.state.ledger.some((x) => x.idempotencyKey === e.idempotencyKey)) {
      throw new HomelyticsError("DUPLICATE_AWARD", "That has already been recorded, so it was not applied twice.");
    }
    const ev: LedgerEvent = {
      id: this.id("le"),
      householdId: this.state.household.id,
      memberId: e.memberId,
      type: e.type,
      status: e.status,
      pointsDelta: e.pointsDelta ?? 0,
      refs: e.refs ?? {},
      actorId: e.actorId,
      reason: e.reason ?? "",
      evidenceRef: e.evidenceRef ?? null,
      summary: e.summary,
      metadata: e.metadata ?? {},
      idempotencyKey: e.idempotencyKey ?? null,
      createdAt: nowIso(),
    };
    this.state.ledger.push(ev);
    return ev;
  }

  private balanceOf(memberId: ID): number {
    return this.state.ledger.reduce((sum, e) => (e.memberId === memberId ? sum + e.pointsDelta : sum), 0);
  }

  private choreOf(id: ID): Chore {
    const c = this.state.chores.find((x) => x.id === id);
    if (!c) throw new HomelyticsError("NOT_FOUND", "That chore could not be found.");
    return c;
  }

  private assignmentOf(id: ID): ChoreAssignment {
    const a = this.state.assignments.find((x) => x.id === id);
    if (!a) throw new HomelyticsError("NOT_FOUND", "That assignment could not be found.");
    return a;
  }

  private completionOf(id: ID): Completion {
    const c = this.state.completions.find((x) => x.id === id);
    if (!c) throw new HomelyticsError("NOT_FOUND", "That submission could not be found.");
    return c;
  }

  /* ---------------------- household / members / rules ---------------------- */

  async getHousehold(): Promise<Household> {
    return clone(this.state.household);
  }

  async updateHousehold(patch: Pick<Household, "name">): Promise<Household> {
    const name = patch.name.trim();
    if (!name) throw new HomelyticsError("VALIDATION", "Give your family a name.");
    this.state.household.name = name;
    this.commit();
    return clone(this.state.household);
  }

  async listMembers(): Promise<Member[]> {
    return clone(this.state.members);
  }

  async createMember(input: NewMemberInput, actorId: ID): Promise<Member> {
    // Allowed for the setup actor, or any parent. If no parent exists yet (blank household), setup creates the first one.
    if (actorId !== SETUP_ACTOR) this.assertParent(actorId);
    const name = input.name.trim();
    if (!name) throw new HomelyticsError("VALIDATION", "Please enter a name.");
    if (input.role === "child" && (input.age == null || input.age < 1 || input.age > 19)) {
      throw new HomelyticsError("VALIDATION", "Enter the child's age (1–19).");
    }
    const m: Member = {
      id: this.id("m"),
      householdId: this.state.household.id,
      name,
      role: input.role,
      age: input.role === "child" ? input.age : null,
      avatar: input.avatar,
      color: input.color,
      createdAt: nowIso(),
    };
    this.state.members.push(m);
    this.commit();
    return clone(m);
  }

  async updateMember(id: ID, patch: Partial<NewMemberInput>, actorId: ID): Promise<Member> {
    this.assertParent(actorId);
    const m = this.member(id);
    if (patch.name !== undefined) {
      if (!patch.name.trim()) throw new HomelyticsError("VALIDATION", "Please enter a name.");
      m.name = patch.name.trim();
    }
    if (patch.age !== undefined && m.role === "child") m.age = patch.age;
    if (patch.avatar !== undefined) m.avatar = patch.avatar;
    if (patch.color !== undefined) m.color = patch.color;
    this.commit();
    return clone(m);
  }

  async getRules(): Promise<HouseholdRules> {
    return clone(this.state.rules);
  }

  async updateRules(
    patch: Partial<Omit<HouseholdRules, "householdId" | "updatedAt">>,
    actorId: ID,
  ): Promise<HouseholdRules> {
    this.assertParent(actorId);
    const changed = Object.keys(patch).join(", ");
    this.state.rules = { ...this.state.rules, ...patch, updatedAt: nowIso() };
    this.log({
      type: "rule_changed",
      memberId: null,
      actorId,
      status: "changed",
      summary: `${this.nameOf(actorId)} changed household rules (${changed})`,
      metadata: { patch },
    });
    this.commit();
    return clone(this.state.rules);
  }

  /* ------------------------------ chores ------------------------------ */

  async listChores(opts?: { includeArchived?: boolean }): Promise<Chore[]> {
    const list = opts?.includeArchived ? this.state.chores : this.state.chores.filter((c) => !c.archived);
    return clone(list);
  }

  async getChore(id: ID): Promise<Chore> {
    return clone(this.choreOf(id));
  }

  private validateChoreInput(input: Partial<ChoreInput>, partial: boolean) {
    if (!partial || input.name !== undefined) {
      if (!input.name || !input.name.trim()) throw new HomelyticsError("VALIDATION", "Give the chore a name.");
    }
    if (input.effortPoints !== undefined && (input.effortPoints < 1 || input.effortPoints > 10)) {
      throw new HomelyticsError("VALIDATION", "Effort should be between 1 and 10.");
    }
    if (input.rewardPoints !== undefined && input.rewardPoints < 0) {
      throw new HomelyticsError("VALIDATION", "Points can't be negative.");
    }
  }

  async createChore(input: ChoreInput, actorId: ID): Promise<Chore> {
    this.assertParent(actorId);
    this.validateChoreInput(input, false);
    const id = this.id("ch");
    const chore: Chore = {
      id,
      householdId: this.state.household.id,
      name: input.name.trim(),
      description: input.description.trim(),
      room: input.room.trim() || "Home",
      effortPoints: input.effortPoints,
      rewardPoints: input.rewardPoints,
      estimatedMinutes: input.estimatedMinutes,
      eligibility: clone(input.eligibility),
      checklist: input.checklist
        .filter((c) => c.text.trim())
        .map((c, i) => ({ id: `${id}_c${i + 1}`, text: c.text.trim() })),
      recurrence: { ...input.recurrence, status: input.recurrence.status ?? "active" },
      requiresReview: input.requiresReview,
      evidenceRequired: input.evidenceRequired,
      archived: false,
      createdById: actorId,
      createdAt: nowIso(),
    };
    this.state.chores.push(chore);
    this.log({
      type: "chore_created",
      memberId: null,
      actorId,
      status: "created",
      summary: `${this.nameOf(actorId)} created the chore “${chore.name}”`,
      refs: { choreId: id },
    });
    this.commit();
    return clone(chore);
  }

  async updateChore(id: ID, patch: Partial<ChoreInput>, actorId: ID): Promise<Chore> {
    this.assertParent(actorId);
    this.validateChoreInput(patch, true);
    const c = this.choreOf(id);
    if (patch.name !== undefined) c.name = patch.name.trim();
    if (patch.description !== undefined) c.description = patch.description.trim();
    if (patch.room !== undefined) c.room = patch.room.trim() || "Home";
    if (patch.effortPoints !== undefined) c.effortPoints = patch.effortPoints;
    if (patch.rewardPoints !== undefined) c.rewardPoints = patch.rewardPoints;
    if (patch.estimatedMinutes !== undefined) c.estimatedMinutes = patch.estimatedMinutes;
    if (patch.eligibility !== undefined) c.eligibility = clone(patch.eligibility);
    if (patch.checklist !== undefined) {
      // keep ids stable for items that still exist (matched by text), mint new ones for new items
      const used = new Set<string>();
      c.checklist = patch.checklist
        .filter((i) => i.text.trim())
        .map((i, idx) => {
          const existing = c.checklist.find((o) => o.text === i.text.trim() && !used.has(o.id));
          if (existing) {
            used.add(existing.id);
            return existing;
          }
          const nid = `${c.id}_c${Date.now().toString(36)}${idx}`;
          used.add(nid);
          return { id: nid, text: i.text.trim() };
        });
    }
    if (patch.recurrence !== undefined) c.recurrence = { ...patch.recurrence, status: patch.recurrence.status ?? c.recurrence.status };
    if (patch.requiresReview !== undefined) c.requiresReview = patch.requiresReview;
    if (patch.evidenceRequired !== undefined) c.evidenceRequired = patch.evidenceRequired;
    this.commit();
    return clone(c);
  }

  async setRecurrenceStatus(choreId: ID, status: RecurrenceStatus, actorId: ID): Promise<Chore> {
    this.assertParent(actorId);
    const c = this.choreOf(choreId);
    c.recurrence.status = status;
    if (status === "ended") c.recurrence.endsOn = todayString();
    this.commit();
    return clone(c);
  }

  async archiveChore(id: ID, actorId: ID): Promise<Chore> {
    this.assertParent(actorId);
    const c = this.choreOf(id);
    c.archived = true;
    this.commit();
    return clone(c);
  }

  /* --------------------------- assignments --------------------------- */

  async listAssignments(filter?: AssignmentFilter): Promise<ChoreAssignment[]> {
    let list = this.state.assignments;
    if (filter?.from) list = list.filter((a) => a.dueDate >= filter.from!);
    if (filter?.to) list = list.filter((a) => a.dueDate <= filter.to!);
    if (filter?.memberId) list = list.filter((a) => a.assigneeId === filter.memberId);
    if (filter?.status) list = list.filter((a) => filter.status!.includes(a.status));
    return clone([...list].sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
  }

  async getAssignment(id: ID): Promise<ChoreAssignment> {
    return clone(this.assignmentOf(id));
  }

  private createAssignment(input: AssignInput, actorId: ID, note: string | null): ChoreAssignment {
    const chore = this.choreOf(input.choreId);
    const assignee = this.member(input.assigneeId);
    if (!isEligible(chore, assignee)) {
      throw new HomelyticsError("NOT_ELIGIBLE", `${assignee.name} isn't marked as eligible for “${chore.name}”. You can change eligibility on the chore.`);
    }
    const dup = this.state.assignments.find(
      (a) => a.choreId === chore.id && a.assigneeId === assignee.id && a.dueDate === input.dueDate && a.status !== "cancelled",
    );
    if (dup) throw new HomelyticsError("INVALID_STATE", `“${chore.name}” is already assigned to ${assignee.name} on that day.`);
    const a: ChoreAssignment = {
      id: this.id("as"),
      householdId: this.state.household.id,
      choreId: chore.id,
      assigneeId: assignee.id,
      dueDate: input.dueDate,
      fixed: input.fixed ?? false,
      source: input.source ?? "manual",
      status: "assigned",
      allocationNote: note,
      createdById: actorId,
      createdAt: nowIso(),
    };
    this.state.assignments.push(a);
    this.log({
      type: "chore_assigned",
      memberId: assignee.id,
      actorId,
      status: "assigned",
      summary: `“${chore.name}” was assigned to ${assignee.name} for ${input.dueDate}`,
      refs: { choreId: chore.id, assignmentId: a.id },
    });
    return a;
  }

  async assignChore(input: AssignInput, actorId: ID): Promise<ChoreAssignment> {
    this.assertParent(actorId);
    const a = this.createAssignment({ ...input, fixed: input.fixed ?? true }, actorId, input.fixed === false ? null : "Placed by a parent.");
    this.commit();
    return clone(a);
  }

  async reassign(assignmentId: ID, assigneeId: ID, fixed: boolean, actorId: ID): Promise<ChoreAssignment> {
    this.assertParent(actorId);
    const a = this.assignmentOf(assignmentId);
    if (a.status !== "assigned" && a.status !== "redo") {
      throw new HomelyticsError("INVALID_STATE", "This chore has already been submitted, so it can't be moved.");
    }
    const chore = this.choreOf(a.choreId);
    const to = this.member(assigneeId);
    if (!isEligible(chore, to)) {
      throw new HomelyticsError("NOT_ELIGIBLE", `${to.name} isn't marked as eligible for “${chore.name}”.`);
    }
    a.assigneeId = to.id;
    a.fixed = fixed;
    a.allocationNote = "Set by a parent.";
    this.log({
      type: "chore_assigned",
      memberId: to.id,
      actorId,
      status: "reassigned",
      summary: `${this.nameOf(actorId)} moved “${chore.name}” to ${to.name}${fixed ? " (pinned)" : ""}`,
      refs: { choreId: chore.id, assignmentId: a.id },
    });
    this.commit();
    return clone(a);
  }

  async cancelAssignment(assignmentId: ID, actorId: ID): Promise<ChoreAssignment> {
    this.assertParent(actorId);
    const a = this.assignmentOf(assignmentId);
    if (a.status === "awarded" || a.status === "withheld") {
      throw new HomelyticsError("INVALID_STATE", "That chore already has a decision, so it can't be removed.");
    }
    a.status = "cancelled";
    this.commit();
    return clone(a);
  }

  async planWeek(weekStart: DateString, actorId: ID): Promise<PlanWeekResult> {
    this.assertParent(actorId);
    const today = todayString();
    const days = weekDays(weekStart).filter((d) => d >= today);
    const kids = this.state.members.filter((m) => m.role === "child");
    const created: ChoreAssignment[] = [];
    const skipped: PlanWeekResult["skipped"] = [];

    const weekEnd = addDays(weekStart, 6);
    const live = () => this.state.assignments.filter((a) => a.status !== "cancelled");
    const loadOf = (memberId: ID) =>
      live()
        .filter((a) => a.assigneeId === memberId && a.dueDate >= weekStart && a.dueDate <= weekEnd)
        .reduce((sum, a) => sum + this.choreOf(a.choreId).effortPoints, 0);

    // heaviest first so big tasks are spread before small ones; stable by id
    const chores = this.state.chores
      .filter((c) => !c.archived && c.recurrence.status === "active")
      .sort((a, b) => b.effortPoints - a.effortPoints || a.id.localeCompare(b.id));

    const occursOn = (c: Chore, date: DateString): boolean => {
      const r = c.recurrence;
      if (date < r.startsOn || (r.endsOn && date > r.endsOn)) return false;
      if (r.kind === "daily") return true;
      if (r.kind === "days" || r.kind === "weekly") return r.days.includes(weekday(date));
      return false;
    };

    for (const chore of chores) {
      let dates: DateString[];
      if (chore.recurrence.kind === "none") {
        const hasAny = live().some((a) => a.choreId === chore.id);
        dates = hasAny || days.length === 0 ? [] : [days[0]];
      } else {
        dates = days.filter((d) => occursOn(chore, d));
      }
      for (const date of dates) {
        if (live().some((a) => a.choreId === chore.id && a.dueDate === date)) continue; // no duplicates
        const eligible = kids.filter((k) => isEligible(chore, k));
        if (eligible.length === 0) {
          skipped.push({ choreId: chore.id, dueDate: date, reason: `No child is marked eligible for “${chore.name}”.` });
          continue;
        }
        const lastAssignee = live()
          .filter((a) => a.choreId === chore.id && a.dueDate < date)
          .sort((a, b) => b.dueDate.localeCompare(a.dueDate))[0]?.assigneeId;
        const sameDayLoad = (k: Member) => live().filter((a) => a.assigneeId === k.id && a.dueDate === date).length;
        const ranked = [...eligible].sort((a, b) => {
          const la = loadOf(a.id);
          const lb = loadOf(b.id);
          if (la !== lb) return la - lb;
          const ra = a.id === lastAssignee ? 1 : 0;
          const rb = b.id === lastAssignee ? 1 : 0;
          if (ra !== rb) return ra - rb;
          if (sameDayLoad(a) !== sameDayLoad(b)) return sameDayLoad(a) - sameDayLoad(b);
          return a.id.localeCompare(b.id);
        });
        const pick = ranked[0];
        const others = ranked.slice(1);
        const note =
          others.length === 0
            ? `${pick.name} is the only eligible child.`
            : `${pick.name} has the lightest effort load this week (${loadOf(pick.id)} pts vs ${others.map((o) => `${o.name} ${loadOf(o.id)}`).join(", ")})${pick.id !== lastAssignee && lastAssignee ? "; rotated from the last assignee" : ""}.`;
        created.push(this.createAssignment({ choreId: chore.id, assigneeId: pick.id, dueDate: date, fixed: false, source: chore.recurrence.kind === "none" ? "allocated" : "recurring" }, actorId, note));
      }
    }
    this.commit();
    return clone({ created, skipped });
  }

  async getWorkload(from: DateString, to: DateString): Promise<WorkloadSummary[]> {
    return this.state.members
      .filter((m) => m.role === "child")
      .map((m) => {
        const mine = this.state.assignments.filter(
          (a) => a.assigneeId === m.id && a.status !== "cancelled" && a.dueDate >= from && a.dueDate <= to,
        );
        const done = mine.filter((a) => a.status === "awarded");
        const effort = (list: ChoreAssignment[]) => list.reduce((s, a) => s + this.choreOf(a.choreId).effortPoints, 0);
        return {
          memberId: m.id,
          assignedEffort: effort(mine),
          completedEffort: effort(done),
          assignedCount: mine.length,
          completedCount: done.length,
        };
      });
  }

  /* ------------------------ completion + decisions ------------------------ */

  async submitCompletion(input: SubmitCompletionInput, actorId: ID): Promise<Completion> {
    const a = this.assignmentOf(input.assignmentId);
    const chore = this.choreOf(a.choreId);
    const actor = this.actor(actorId);
    if (!actor || (actor.role === "child" && a.assigneeId !== actorId)) {
      throw new HomelyticsError("FORBIDDEN", "You can only submit your own chores.");
    }
    if (a.status !== "assigned" && a.status !== "redo") {
      throw new HomelyticsError("INVALID_STATE", "This chore has already been submitted.");
    }
    const evidenceNeeded = chore.evidenceRequired || this.state.rules.evidenceRequiredChoreIds.includes(chore.id);
    if (evidenceNeeded && !input.evidenceRef) {
      throw new HomelyticsError("VALIDATION", "This chore needs a photo or evidence note before you submit it.");
    }
    const c: Completion = {
      id: this.id("cp"),
      householdId: this.state.household.id,
      assignmentId: a.id,
      choreId: chore.id,
      submittedById: actorId,
      submittedAt: nowIso(),
      checkedItemIds: input.checkedItemIds,
      note: (input.note ?? "").trim(),
      evidenceRef: input.evidenceRef ?? null,
      status: "submitted",
      decision: null,
    };
    this.state.completions.push(c);
    a.status = "submitted";
    this.log({
      type: "chore_submitted",
      memberId: a.assigneeId,
      actorId,
      status: "submitted",
      summary: `${this.nameOf(a.assigneeId)} submitted “${chore.name}”`,
      refs: { choreId: chore.id, assignmentId: a.id, completionId: c.id },
      evidenceRef: c.evidenceRef,
    });
    // No review needed? Auto-award once, through the same guarded path.
    if (!chore.requiresReview && !this.state.rules.requireApproval) {
      this.applyDecision(c, { completionId: c.id, kind: "award" }, SYSTEM_ACTOR);
    }
    this.commit();
    return clone(c);
  }

  async listCompletions(filter?: { status?: Completion["status"][]; memberId?: ID }): Promise<Completion[]> {
    let list = this.state.completions;
    if (filter?.status) list = list.filter((c) => filter.status!.includes(c.status));
    if (filter?.memberId) list = list.filter((c) => c.submittedById === filter.memberId);
    return clone([...list].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)));
  }

  async getCompletion(id: ID): Promise<Completion> {
    return clone(this.completionOf(id));
  }

  private applyDecision(c: Completion, input: DecideCompletionInput, actorId: ID): void {
    const a = this.assignmentOf(c.assignmentId);
    const chore = this.choreOf(c.choreId);
    const reason = (input.reason ?? "").trim();
    if (input.kind === "withhold" && !reason) {
      throw new HomelyticsError("REASON_REQUIRED", "Please explain why points are being withheld. The child will see this.");
    }
    if (input.kind === "award") {
      const key = `award:${c.id}`;
      if (this.state.ledger.some((e) => e.idempotencyKey === key)) {
        throw new HomelyticsError("DUPLICATE_AWARD", "Points were already awarded for this submission.");
      }
    }
    const points = input.kind === "award" ? Math.max(0, Math.round(input.points ?? chore.rewardPoints)) : 0;
    const decisionId = this.id("dc");
    const decision = {
      id: decisionId,
      completionId: c.id,
      kind: input.kind,
      points,
      reason,
      evidenceRef: input.evidenceRef ?? null,
      itemFeedback: input.itemFeedback ?? [],
      decidedById: actorId,
      decidedAt: nowIso(),
    };
    if (input.kind === "award") {
      this.log({
        type: "points_awarded",
        memberId: c.submittedById,
        actorId,
        status: "awarded",
        pointsDelta: points,
        summary: `${points} points awarded to ${this.nameOf(c.submittedById)} for “${chore.name}”`,
        refs: { choreId: chore.id, assignmentId: a.id, completionId: c.id },
        reason,
        idempotencyKey: `award:${c.id}`,
      });
      c.status = "awarded";
      a.status = "awarded";
    } else {
      this.log({
        type: "points_withheld",
        memberId: c.submittedById,
        actorId,
        status: "withheld",
        pointsDelta: 0,
        summary: `Points withheld for ${this.nameOf(c.submittedById)}’s “${chore.name}”`,
        refs: { choreId: chore.id, assignmentId: a.id, completionId: c.id },
        reason,
        evidenceRef: input.evidenceRef ?? null,
      });
      c.status = "withheld";
      a.status = "withheld";
    }
    c.decision = decision;
  }

  async decideCompletion(input: DecideCompletionInput, actorId: ID): Promise<Completion> {
    this.assertParent(actorId);
    const c = this.completionOf(input.completionId);
    if (input.kind === "award" && c.status === "awarded") {
      throw new HomelyticsError("DUPLICATE_AWARD", "Points were already awarded for this submission.");
    }
    if (c.status !== "submitted") {
      throw new HomelyticsError("INVALID_STATE", "This submission already has a decision.");
    }
    this.applyDecision(c, input, actorId);
    this.commit();
    return clone(c);
  }

  /* ------------------------------ appeals ------------------------------ */

  async submitAppeal(input: SubmitAppealInput, actorId: ID): Promise<Appeal> {
    const c = this.completionOf(input.completionId);
    if (c.submittedById !== actorId) throw new HomelyticsError("FORBIDDEN", "You can only ask about your own chores.");
    if (c.status !== "withheld") {
      throw new HomelyticsError("INVALID_STATE", "You can ask for a second look when points were withheld.");
    }
    if (this.state.appeals.some((x) => x.completionId === c.id && x.status === "open")) {
      throw new HomelyticsError("INVALID_STATE", "You've already asked for a second look. A parent will reply soon.");
    }
    const message = input.message.trim();
    if (!message) throw new HomelyticsError("VALIDATION", "Tell your parent what you'd like them to look at again.");
    const chore = this.choreOf(c.choreId);
    const ap: Appeal = {
      id: this.id("ap"),
      householdId: this.state.household.id,
      completionId: c.id,
      requestedById: actorId,
      kind: input.kind,
      message,
      status: "open",
      resolution: null,
      createdAt: nowIso(),
    };
    this.state.appeals.push(ap);
    this.log({
      type: "appeal_submitted",
      memberId: actorId,
      actorId,
      status: "open",
      summary: `${this.nameOf(actorId)} asked for ${input.kind === "redo" ? "a redo" : "a review"} of “${chore.name}”`,
      refs: { choreId: chore.id, completionId: c.id, appealId: ap.id },
      reason: message,
    });
    this.commit();
    return clone(ap);
  }

  async listAppeals(filter?: { status?: Appeal["status"][]; memberId?: ID }): Promise<Appeal[]> {
    let list = this.state.appeals;
    if (filter?.status) list = list.filter((a) => filter.status!.includes(a.status));
    if (filter?.memberId) list = list.filter((a) => a.requestedById === filter.memberId);
    return clone([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async resolveAppeal(input: ResolveAppealInput, actorId: ID): Promise<Appeal> {
    this.assertParent(actorId);
    const ap = this.state.appeals.find((x) => x.id === input.appealId);
    if (!ap) throw new HomelyticsError("NOT_FOUND", "That request could not be found.");
    if (ap.status !== "open") throw new HomelyticsError("INVALID_STATE", "This request has already been answered.");
    const explanation = input.explanation.trim();
    if (input.outcome === "maintained" && !explanation) {
      throw new HomelyticsError("REASON_REQUIRED", "Please explain why the decision stands, kindly and specifically.");
    }
    const c = this.completionOf(ap.completionId);
    const a = this.assignmentOf(c.assignmentId);
    const chore = this.choreOf(c.choreId);

    if (input.outcome === "approved") {
      const key = `award:${c.id}`;
      if (this.state.ledger.some((e) => e.idempotencyKey === key)) {
        throw new HomelyticsError("DUPLICATE_AWARD", "Points were already awarded for this submission.");
      }
      const points = chore.rewardPoints;
      this.log({
        type: "points_awarded",
        memberId: c.submittedById,
        actorId,
        status: "awarded",
        pointsDelta: points,
        summary: `${points} points awarded to ${this.nameOf(c.submittedById)} for “${chore.name}” after review`,
        refs: { choreId: chore.id, assignmentId: a.id, completionId: c.id, appealId: ap.id },
        reason: explanation || "Appeal approved",
        idempotencyKey: key,
      });
      c.status = "awarded";
      a.status = "awarded";
      c.decision = {
        id: this.id("dc"),
        completionId: c.id,
        kind: "award",
        points,
        reason: explanation || "Appeal approved",
        evidenceRef: null,
        itemFeedback: [],
        decidedById: actorId,
        decidedAt: nowIso(),
      };
    } else if (input.outcome === "redo") {
      a.status = "redo";
      this.log({
        type: "chore_redo_granted",
        memberId: c.submittedById,
        actorId,
        status: "redo",
        summary: `${this.nameOf(actorId)} gave ${this.nameOf(c.submittedById)} a chance to redo “${chore.name}”`,
        refs: { choreId: chore.id, assignmentId: a.id, completionId: c.id, appealId: ap.id },
        reason: explanation,
      });
    }
    ap.status = input.outcome;
    ap.resolution = { resolvedById: actorId, resolvedAt: nowIso(), explanation };
    this.log({
      type: "appeal_resolved",
      memberId: c.submittedById,
      actorId,
      status: input.outcome,
      summary: `${this.nameOf(actorId)} ${input.outcome === "maintained" ? "kept the decision" : input.outcome === "redo" ? "allowed a redo" : "approved the request"} for “${chore.name}”`,
      refs: { choreId: chore.id, completionId: c.id, appealId: ap.id },
      reason: explanation,
    });
    this.commit();
    return clone(ap);
  }

  /* ----------------------------- points / ledger ----------------------------- */

  async listLedger(filter?: LedgerFilter): Promise<LedgerEvent[]> {
    const categoryOf = (t: LedgerEventType) =>
      t.startsWith("points_")
        ? "points"
        : t.startsWith("chore_")
          ? "chores"
          : t.startsWith("appeal_")
            ? "appeals"
            : t.startsWith("reward_") || t.startsWith("redemption_")
              ? "rewards"
              : t.startsWith("extra_")
                ? "extra_chores"
                : t === "challenge_event"
                  ? "challenges"
                  : "rules";
    let list = this.state.ledger;
    if (filter?.memberId) list = list.filter((e) => e.memberId === filter.memberId);
    if (filter?.categories?.length) list = list.filter((e) => filter.categories!.includes(categoryOf(e.type)));
    if (filter?.onlyWithheldOrDeducted) list = list.filter((e) => e.type === "points_withheld" || e.type === "points_deducted");
    const sorted = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    return clone(filter?.limit ? sorted.slice(0, filter.limit) : sorted);
  }

  async getBalance(memberId: ID): Promise<number> {
    this.member(memberId);
    return this.balanceOf(memberId);
  }

  async adjustPoints(input: AdjustPointsInput, actorId: ID): Promise<LedgerEvent> {
    this.assertParent(actorId);
    const m = this.member(input.memberId);
    const reason = input.reason.trim();
    if (!reason) throw new HomelyticsError("REASON_REQUIRED", "A reason is required so the family can see why points changed.");
    const delta = Math.round(input.delta);
    if (!delta) throw new HomelyticsError("VALIDATION", "Enter a number of points other than zero.");
    const bal = this.balanceOf(m.id);
    if (bal + delta < 0) {
      throw new HomelyticsError("INSUFFICIENT_POINTS", `${m.name} has ${bal} points, so ${Math.abs(delta)} can't be removed.`);
    }
    const ev = this.log({
      type: delta > 0 ? "points_adjusted" : "points_deducted",
      memberId: m.id,
      actorId,
      status: delta > 0 ? "adjusted" : "deducted",
      pointsDelta: delta,
      summary: delta > 0 ? `${delta} points added to ${m.name}` : `${Math.abs(delta)} points removed from ${m.name}`,
      reason,
      evidenceRef: input.evidenceRef ?? null,
    });
    this.commit();
    return clone(ev);
  }

  /* ------------------------------- rewards ------------------------------- */

  async listRewards(opts?: { includeInactive?: boolean }): Promise<Reward[]> {
    const list = opts?.includeInactive ? this.state.rewards : this.state.rewards.filter((r) => r.active);
    return clone(list);
  }

  private validateReward(input: Partial<RewardInput>, partial: boolean) {
    if (!partial || input.title !== undefined) {
      if (!input.title?.trim()) throw new HomelyticsError("VALIDATION", "Give the reward a title.");
    }
    if (input.pointsCost !== undefined && (!Number.isInteger(input.pointsCost) || input.pointsCost < 1)) {
      throw new HomelyticsError("VALIDATION", "Points cost should be a whole number of 1 or more.");
    }
  }

  async createReward(input: RewardInput, actorId: ID): Promise<Reward> {
    this.assertParent(actorId);
    this.validateReward(input, false);
    const r: Reward = {
      id: this.id("rw"),
      householdId: this.state.household.id,
      title: input.title.trim(),
      description: input.description.trim(),
      emoji: input.emoji || "🎁",
      pointsCost: input.pointsCost,
      origin: "catalogue",
      forMemberId: null,
      conditions: (input.conditions ?? "").trim(),
      active: true,
      createdById: actorId,
      createdAt: nowIso(),
    };
    this.state.rewards.push(r);
    this.commit();
    return clone(r);
  }

  async updateReward(id: ID, patch: Partial<RewardInput> & { active?: boolean }, actorId: ID): Promise<Reward> {
    const actor = this.actor(actorId);
    if (actor?.role === "child") {
      throw new HomelyticsError("TARGET_LOCKED", "Only a parent can change a reward or its points target.");
    }
    this.assertParent(actorId);
    this.validateReward(patch, true);
    const r = this.state.rewards.find((x) => x.id === id);
    if (!r) throw new HomelyticsError("NOT_FOUND", "That reward could not be found.");
    if (patch.title !== undefined) r.title = patch.title.trim();
    if (patch.description !== undefined) r.description = patch.description.trim();
    if (patch.emoji !== undefined) r.emoji = patch.emoji;
    if (patch.pointsCost !== undefined) r.pointsCost = patch.pointsCost;
    if (patch.conditions !== undefined) r.conditions = patch.conditions.trim();
    if (patch.active !== undefined) r.active = patch.active;
    this.commit();
    return clone(r);
  }

  async listRewardRequests(filter?: { status?: RewardRequest["status"][]; memberId?: ID }): Promise<RewardRequest[]> {
    let list = this.state.rewardRequests;
    if (filter?.status) list = list.filter((r) => filter.status!.includes(r.status));
    if (filter?.memberId) list = list.filter((r) => r.requestedById === filter.memberId);
    return clone([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async requestReward(input: { title: string; description: string }, actorId: ID): Promise<RewardRequest> {
    if (!this.state.rules.allowCustomRewardRequests) {
      throw new HomelyticsError("RULE_DISABLED", "Your family has turned off custom reward requests for now.");
    }
    const m = this.member(actorId);
    const title = input.title.trim();
    if (!title) throw new HomelyticsError("VALIDATION", "What would you like to work towards?");
    const rq: RewardRequest = {
      id: this.id("rq"),
      householdId: this.state.household.id,
      requestedById: m.id,
      title,
      description: input.description.trim(),
      status: "pending",
      targetPoints: null,
      conditions: "",
      decisionReason: "",
      decidedById: null,
      decidedAt: null,
      rewardId: null,
      createdAt: nowIso(),
    };
    this.state.rewardRequests.push(rq);
    this.log({
      type: "reward_requested",
      memberId: m.id,
      actorId: m.id,
      status: "pending",
      summary: `${m.name} suggested a reward: “${title}”`,
      refs: { rewardRequestId: rq.id },
    });
    this.commit();
    return clone(rq);
  }

  async decideRewardRequest(input: DecideRewardRequestInput, actorId: ID): Promise<RewardRequest> {
    this.assertParent(actorId);
    const rq = this.state.rewardRequests.find((x) => x.id === input.requestId);
    if (!rq) throw new HomelyticsError("NOT_FOUND", "That request could not be found.");
    if (rq.status !== "pending") throw new HomelyticsError("INVALID_STATE", "This request has already been decided.");
    if (input.decision === "accept") {
      const target = input.targetPoints;
      if (!target || !Number.isInteger(target) || target < 1) {
        throw new HomelyticsError("VALIDATION", "Set a points target (a whole number, e.g. 250) so the goal can be tracked.");
      }
      const reward: Reward = {
        id: this.id("rw"),
        householdId: this.state.household.id,
        title: rq.title,
        description: rq.description,
        emoji: "⭐",
        pointsCost: target,
        origin: "child_request",
        forMemberId: rq.requestedById,
        conditions: (input.conditions ?? "").trim(),
        active: true,
        createdById: actorId,
        createdAt: nowIso(),
      };
      this.state.rewards.push(reward);
      rq.status = "accepted";
      rq.targetPoints = target;
      rq.conditions = reward.conditions;
      rq.rewardId = reward.id;
      rq.decisionReason = (input.reason ?? "").trim();
      this.log({
        type: "reward_accepted",
        memberId: rq.requestedById,
        actorId,
        status: "accepted",
        summary: `${this.nameOf(actorId)} accepted “${rq.title}” with a target of ${target} points`,
        refs: { rewardRequestId: rq.id, rewardId: reward.id },
        reason: rq.decisionReason,
        metadata: { targetPoints: target },
      });
    } else {
      const reason = (input.reason ?? "").trim();
      if (!reason) throw new HomelyticsError("REASON_REQUIRED", "Please add a short, kind reason so they understand.");
      rq.status = "rejected";
      rq.decisionReason = reason;
      this.log({
        type: "reward_rejected",
        memberId: rq.requestedById,
        actorId,
        status: "rejected",
        summary: `${this.nameOf(actorId)} declined “${rq.title}”`,
        refs: { rewardRequestId: rq.id },
        reason,
      });
    }
    rq.decidedById = actorId;
    rq.decidedAt = nowIso();
    this.commit();
    return clone(rq);
  }

  async listRedemptions(filter?: { status?: Redemption["status"][]; memberId?: ID }): Promise<Redemption[]> {
    let list = this.state.redemptions;
    if (filter?.status) list = list.filter((r) => filter.status!.includes(r.status));
    if (filter?.memberId) list = list.filter((r) => r.memberId === filter.memberId);
    return clone([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async requestRedemption(rewardId: ID, actorId: ID): Promise<Redemption> {
    const m = this.member(actorId);
    const reward = this.state.rewards.find((r) => r.id === rewardId && r.active);
    if (!reward) throw new HomelyticsError("NOT_FOUND", "That reward isn't available.");
    if (reward.forMemberId && reward.forMemberId !== m.id) {
      throw new HomelyticsError("FORBIDDEN", "This goal belongs to someone else.");
    }
    if (this.state.redemptions.some((r) => r.rewardId === rewardId && r.memberId === m.id && (r.status === "requested" || r.status === "approved"))) {
      throw new HomelyticsError("INVALID_STATE", "You've already asked for this reward. Hang tight!");
    }
    if (reward.origin === "child_request" && this.state.redemptions.some((r) => r.rewardId === rewardId && r.status === "fulfilled")) {
      throw new HomelyticsError("INVALID_STATE", "This goal has already been redeemed.");
    }
    const bal = this.balanceOf(m.id);
    if (bal < reward.pointsCost) {
      throw new HomelyticsError("INSUFFICIENT_POINTS", `You need ${reward.pointsCost - bal} more points for this one.`);
    }
    const now = nowIso();
    const rd: Redemption = {
      id: this.id("rd"),
      householdId: this.state.household.id,
      rewardId,
      memberId: m.id,
      pointsCost: reward.pointsCost,
      status: "requested",
      decisionReason: "",
      decidedById: null,
      createdAt: now,
      updatedAt: now,
    };
    this.state.redemptions.push(rd);
    this.log({
      type: "redemption_requested",
      memberId: m.id,
      actorId: m.id,
      status: "requested",
      summary: `${m.name} asked to redeem “${reward.title}”`,
      refs: { rewardId, redemptionId: rd.id },
    });
    this.commit();
    return clone(rd);
  }

  async decideRedemption(input: DecideRedemptionInput, actorId: ID): Promise<Redemption> {
    this.assertParent(actorId);
    const rd = this.state.redemptions.find((x) => x.id === input.redemptionId);
    if (!rd) throw new HomelyticsError("NOT_FOUND", "That redemption could not be found.");
    const reward = this.state.rewards.find((r) => r.id === rd.rewardId);
    const title = reward?.title ?? "reward";
    const who = this.nameOf(rd.memberId);
    if (input.decision === "approve") {
      if (rd.status !== "requested") throw new HomelyticsError("INVALID_STATE", "This redemption was already decided.");
      const bal = this.balanceOf(rd.memberId);
      if (bal < rd.pointsCost) {
        throw new HomelyticsError("INSUFFICIENT_POINTS", `${who} now has ${bal} points, which is less than the ${rd.pointsCost} needed.`);
      }
      // spend exactly once (idempotency key guards double-spend)
      this.log({
        type: "points_redeemed",
        memberId: rd.memberId,
        actorId,
        status: "redeemed",
        pointsDelta: -rd.pointsCost,
        summary: `${rd.pointsCost} points spent by ${who} on “${title}”`,
        refs: { rewardId: rd.rewardId, redemptionId: rd.id },
        idempotencyKey: `redeem:${rd.id}`,
      });
      this.log({
        type: "redemption_approved",
        memberId: rd.memberId,
        actorId,
        status: "approved",
        summary: `${this.nameOf(actorId)} approved ${who}’s “${title}”`,
        refs: { rewardId: rd.rewardId, redemptionId: rd.id },
      });
      rd.status = "approved";
    } else if (input.decision === "fulfil") {
      if (rd.status !== "approved") {
        throw new HomelyticsError("INVALID_STATE", rd.status === "fulfilled" ? "This reward was already fulfilled." : "Approve this redemption before marking it fulfilled.");
      }
      this.log({
        type: "redemption_fulfilled",
        memberId: rd.memberId,
        actorId,
        status: "fulfilled",
        summary: `“${title}” was fulfilled for ${who}`,
        refs: { rewardId: rd.rewardId, redemptionId: rd.id },
      });
      rd.status = "fulfilled";
    } else {
      if (rd.status !== "requested") {
        throw new HomelyticsError("INVALID_STATE", "Only a waiting request can be declined. Points for approved rewards were already spent.");
      }
      const reason = (input.reason ?? "").trim();
      if (!reason) throw new HomelyticsError("REASON_REQUIRED", "Please add a short reason so they understand.");
      this.log({
        type: "redemption_rejected",
        memberId: rd.memberId,
        actorId,
        status: "rejected",
        summary: `${this.nameOf(actorId)} declined ${who}’s “${title}”`,
        refs: { rewardId: rd.rewardId, redemptionId: rd.id },
        reason,
      });
      rd.status = "rejected";
      rd.decisionReason = reason;
    }
    rd.decidedById = actorId;
    rd.updatedAt = nowIso();
    this.commit();
    return clone(rd);
  }

  async cancelRedemption(redemptionId: ID, actorId: ID): Promise<Redemption> {
    const rd = this.state.redemptions.find((x) => x.id === redemptionId);
    if (!rd) throw new HomelyticsError("NOT_FOUND", "That redemption could not be found.");
    if (rd.memberId !== actorId) throw new HomelyticsError("FORBIDDEN", "You can only cancel your own request.");
    if (rd.status !== "requested") throw new HomelyticsError("INVALID_STATE", "Only a waiting request can be cancelled.");
    rd.status = "cancelled";
    rd.updatedAt = nowIso();
    this.commit();
    return clone(rd);
  }

  /* ---------------------------- extra chores ---------------------------- */

  async listExtraRequests(filter?: { status?: ExtraChoreRequest["status"][]; memberId?: ID }): Promise<ExtraChoreRequest[]> {
    let list = this.state.extraRequests;
    if (filter?.status) list = list.filter((r) => filter.status!.includes(r.status));
    if (filter?.memberId) list = list.filter((r) => r.requestedById === filter.memberId);
    return clone([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async requestExtraChore(input: { message: string; preferredChoreId?: ID | null }, actorId: ID): Promise<ExtraChoreRequest> {
    if (!this.state.rules.allowExtraChoreRequests) {
      throw new HomelyticsError("RULE_DISABLED", "Your family has turned off extra chore requests for now.");
    }
    const m = this.member(actorId);
    const message = input.message.trim();
    if (!message && !input.preferredChoreId) {
      throw new HomelyticsError("VALIDATION", "Tell your parent what you'd like to help with.");
    }
    if (input.preferredChoreId) {
      const chore = this.choreOf(input.preferredChoreId);
      if (!isEligible(chore, m)) {
        throw new HomelyticsError("NOT_ELIGIBLE", `“${chore.name}” isn't one your parent has marked as suitable for you right now.`);
      }
    }
    const r: ExtraChoreRequest = {
      id: this.id("ex"),
      householdId: this.state.household.id,
      requestedById: m.id,
      message,
      preferredChoreId: input.preferredChoreId ?? null,
      status: "pending",
      assignmentId: null,
      decisionReason: "",
      decidedById: null,
      createdAt: nowIso(),
    };
    this.state.extraRequests.push(r);
    this.log({
      type: "extra_requested",
      memberId: m.id,
      actorId: m.id,
      status: "pending",
      summary: `${m.name} offered to do an extra chore`,
      refs: { extraRequestId: r.id, ...(r.preferredChoreId ? { choreId: r.preferredChoreId } : {}) },
      reason: message,
    });
    this.commit();
    return clone(r);
  }

  async decideExtraChore(input: DecideExtraChoreInput, actorId: ID): Promise<ExtraChoreRequest> {
    this.assertParent(actorId);
    const r = this.state.extraRequests.find((x) => x.id === input.requestId);
    if (!r) throw new HomelyticsError("NOT_FOUND", "That request could not be found.");
    if (r.status !== "pending") throw new HomelyticsError("INVALID_STATE", "This request has already been decided.");
    if (input.decision === "approve") {
      const choreId = input.choreId ?? r.preferredChoreId;
      if (!choreId) throw new HomelyticsError("VALIDATION", "Pick a suitable chore to assign.");
      const a = this.createAssignment(
        { choreId, assigneeId: r.requestedById, dueDate: input.dueDate ?? todayString(), fixed: true, source: "extra_request" },
        actorId,
        "Extra chore approved by a parent.",
      );
      r.status = "approved";
      r.assignmentId = a.id;
      r.decisionReason = (input.reason ?? "").trim();
      this.log({
        type: "extra_approved",
        memberId: r.requestedById,
        actorId,
        status: "approved",
        summary: `${this.nameOf(actorId)} approved an extra chore for ${this.nameOf(r.requestedById)}: “${this.choreOf(choreId).name}”`,
        refs: { extraRequestId: r.id, choreId, assignmentId: a.id },
        reason: r.decisionReason,
      });
    } else {
      const reason = (input.reason ?? "").trim();
      if (!reason) throw new HomelyticsError("REASON_REQUIRED", "Please add a short, kind reason so they understand.");
      r.status = "rejected";
      r.decisionReason = reason;
      this.log({
        type: "extra_rejected",
        memberId: r.requestedById,
        actorId,
        status: "rejected",
        summary: `${this.nameOf(actorId)} declined an extra chore request from ${this.nameOf(r.requestedById)}`,
        refs: { extraRequestId: r.id },
        reason,
      });
    }
    r.decidedById = actorId;
    this.commit();
    return clone(r);
  }
}

export function isDemoRepository(repo: HomelyticsRepository): repo is DemoRepository {
  return repo instanceof DemoRepository;
}
