import type {
  Appeal,
  AppealKind,
  Chore,
  ChoreAssignment,
  Completion,
  DateString,
  DecisionKind,
  ExtraChoreRequest,
  Household,
  HouseholdRules,
  ID,
  ItemFeedback,
  LedgerCategory,
  LedgerEvent,
  Member,
  Recurrence,
  RecurrenceStatus,
  Redemption,
  Reward,
  RewardRequest,
  AssignmentStatus,
  WorkloadSummary,
} from "../contracts/types";

/**
 * HomelyticsRepository: the one data-access contract the UI talks to.
 *
 * - Claude (work/claude) ships `DemoRepository` (in-memory + localStorage,
 *   clearly labelled demo mode) at src/lib/data/demo/.
 * - Cursor (work/cursor) ships the Supabase implementation at
 *   src/lib/data/supabase/ plus the domain rules in src/lib/domain/ (allocation,
 *   ledger, reward rules). Integration = swap the provider in
 *   src/lib/data/provider.tsx; screens do not change.
 *
 * `actorId` is passed explicitly so the demo can simulate profile switching.
 * In production the actor MUST be derived from the authenticated session on
 * the server; permissions are enforced server/database-side (RLS), never just
 * by hiding UI controls.
 *
 * Every implementation must throw `HomelyticsError` (../contracts/errors) with
 * the documented codes for business-rule violations.
 */

export type Unsubscribe = () => void;

/* ---------------------------- inputs ---------------------------- */

export interface NewMemberInput {
  name: string;
  role: Member["role"];
  age: number | null;
  avatar: string;
  color: string;
}

export interface ChoreInput {
  name: string;
  description: string;
  room: string;
  effortPoints: number;
  rewardPoints: number;
  estimatedMinutes: number | null;
  eligibility: Chore["eligibility"];
  checklist: { text: string }[];
  recurrence: Omit<Recurrence, "status"> & { status?: RecurrenceStatus };
  requiresReview: boolean;
  evidenceRequired: boolean;
}

export interface AssignmentFilter {
  from?: DateString;
  to?: DateString;
  memberId?: ID;
  status?: AssignmentStatus[];
}

export interface AssignInput {
  choreId: ID;
  assigneeId: ID;
  dueDate: DateString;
  fixed?: boolean;
  source?: ChoreAssignment["source"];
}

/** Result of planning a week: what was created and why. */
export interface PlanWeekResult {
  created: ChoreAssignment[];
  /** Chores that could not be placed (e.g. no eligible member) with a reason. */
  skipped: { choreId: ID; dueDate: DateString; reason: string }[];
}

export interface SubmitCompletionInput {
  assignmentId: ID;
  checkedItemIds: ID[];
  note?: string;
  evidenceRef?: string | null;
}

export interface DecideCompletionInput {
  completionId: ID;
  kind: DecisionKind;
  /** Optional override of chore.rewardPoints when awarding. */
  points?: number;
  /** REQUIRED when kind === "withhold". */
  reason?: string;
  evidenceRef?: string | null;
  itemFeedback?: ItemFeedback[];
}

export interface SubmitAppealInput {
  completionId: ID;
  kind: AppealKind;
  message: string;
}

export interface ResolveAppealInput {
  appealId: ID;
  /**
   * approved   -> parent reverses a withhold; points awarded (once).
   * redo       -> assignment goes back to the child.
   * maintained -> decision stands; explanation required.
   */
  outcome: "approved" | "redo" | "maintained";
  explanation: string;
}

export interface AdjustPointsInput {
  memberId: ID;
  /** Signed. Negative = deduction. Zero is not allowed. */
  delta: number;
  /** REQUIRED (also for positive adjustments, for the audit trail). */
  reason: string;
  evidenceRef?: string | null;
}

export interface LedgerFilter {
  memberId?: ID;
  categories?: LedgerCategory[];
  /** Only withheld chore points and deductions. */
  onlyWithheldOrDeducted?: boolean;
  limit?: number;
}

export interface RewardInput {
  title: string;
  description: string;
  emoji: string;
  pointsCost: number;
  conditions?: string;
}

export interface DecideRewardRequestInput {
  requestId: ID;
  decision: "accept" | "reject";
  /** REQUIRED on accept (parent-defined target, e.g. 250). */
  targetPoints?: number;
  conditions?: string;
  /** REQUIRED on reject. */
  reason?: string;
}

export interface DecideRedemptionInput {
  redemptionId: ID;
  /** approve = parent OKs and points are spent once; fulfil = delivered. */
  decision: "approve" | "reject" | "fulfil";
  reason?: string;
}

export interface DecideExtraChoreInput {
  requestId: ID;
  decision: "approve" | "reject";
  /** Required on approve: which chore to assign (must be eligible). */
  choreId?: ID;
  dueDate?: DateString;
  reason?: string;
}

/* ---------------------------- contract ---------------------------- */

export interface HomelyticsRepository {
  /** True for the in-memory demo adapter. The UI shows a DEMO banner. */
  readonly isDemo: boolean;

  /** Notify when any data changes so hooks can refetch. */
  subscribe(listener: () => void): Unsubscribe;

  /* household / members / rules */
  getHousehold(): Promise<Household>;
  updateHousehold(patch: Pick<Household, "name">): Promise<Household>;
  listMembers(): Promise<Member[]>;
  createMember(input: NewMemberInput, actorId: ID): Promise<Member>;
  updateMember(id: ID, patch: Partial<NewMemberInput>, actorId: ID): Promise<Member>;
  getRules(): Promise<HouseholdRules>;
  updateRules(
    patch: Partial<Omit<HouseholdRules, "householdId" | "updatedAt">>,
    actorId: ID,
  ): Promise<HouseholdRules>;

  /* chores (templates) */
  listChores(opts?: { includeArchived?: boolean }): Promise<Chore[]>;
  getChore(id: ID): Promise<Chore>;
  createChore(input: ChoreInput, actorId: ID): Promise<Chore>;
  updateChore(id: ID, patch: Partial<ChoreInput>, actorId: ID): Promise<Chore>;
  setRecurrenceStatus(choreId: ID, status: RecurrenceStatus, actorId: ID): Promise<Chore>;
  archiveChore(id: ID, actorId: ID): Promise<Chore>;

  /* assignments (instances) + planner */
  listAssignments(filter?: AssignmentFilter): Promise<ChoreAssignment[]>;
  getAssignment(id: ID): Promise<ChoreAssignment>;
  /** Throws NOT_ELIGIBLE for a chore marked ineligible for the assignee. */
  assignChore(input: AssignInput, actorId: ID): Promise<ChoreAssignment>;
  reassign(assignmentId: ID, assigneeId: ID, fixed: boolean, actorId: ID): Promise<ChoreAssignment>;
  cancelAssignment(assignmentId: ID, actorId: ID): Promise<ChoreAssignment>;
  /**
   * Allocates the week's recurring + unassigned chores across eligible
   * members by effort, rotating fairly, respecting fixed assignments.
   * Idempotent: running twice must not create duplicates.
   * (Demo adapter = simple placeholder; Cursor's engine replaces it.)
   */
  planWeek(weekStart: DateString, actorId: ID): Promise<PlanWeekResult>;
  getWorkload(from: DateString, to: DateString): Promise<WorkloadSummary[]>;

  /* completion + decisions */
  submitCompletion(input: SubmitCompletionInput, actorId: ID): Promise<Completion>;
  listCompletions(filter?: {
    status?: Completion["status"][];
    memberId?: ID;
  }): Promise<Completion[]>;
  getCompletion(id: ID): Promise<Completion>;
  /** Throws REASON_REQUIRED (withhold) and DUPLICATE_AWARD. */
  decideCompletion(input: DecideCompletionInput, actorId: ID): Promise<Completion>;

  /* appeals */
  submitAppeal(input: SubmitAppealInput, actorId: ID): Promise<Appeal>;
  listAppeals(filter?: { status?: Appeal["status"][]; memberId?: ID }): Promise<Appeal[]>;
  resolveAppeal(input: ResolveAppealInput, actorId: ID): Promise<Appeal>;

  /* points / ledger */
  listLedger(filter?: LedgerFilter): Promise<LedgerEvent[]>;
  /** Always derived from the ledger. */
  getBalance(memberId: ID): Promise<number>;
  /** Throws REASON_REQUIRED. */
  adjustPoints(input: AdjustPointsInput, actorId: ID): Promise<LedgerEvent>;

  /* rewards */
  listRewards(opts?: { includeInactive?: boolean }): Promise<Reward[]>;
  createReward(input: RewardInput, actorId: ID): Promise<Reward>;
  updateReward(id: ID, patch: Partial<RewardInput> & { active?: boolean }, actorId: ID): Promise<Reward>;
  listRewardRequests(filter?: { status?: RewardRequest["status"][]; memberId?: ID }): Promise<RewardRequest[]>;
  /** Throws RULE_DISABLED if the household turned custom requests off. */
  requestReward(input: { title: string; description: string }, actorId: ID): Promise<RewardRequest>;
  /** Parent only. Children can never change targets (TARGET_LOCKED / FORBIDDEN). */
  decideRewardRequest(input: DecideRewardRequestInput, actorId: ID): Promise<RewardRequest>;
  listRedemptions(filter?: { status?: Redemption["status"][]; memberId?: ID }): Promise<Redemption[]>;
  /** Throws INSUFFICIENT_POINTS / INVALID_STATE (duplicate open redemption). */
  requestRedemption(rewardId: ID, actorId: ID): Promise<Redemption>;
  /** Points are spent exactly once, on approve. */
  decideRedemption(input: DecideRedemptionInput, actorId: ID): Promise<Redemption>;
  cancelRedemption(redemptionId: ID, actorId: ID): Promise<Redemption>;

  /* extra chores */
  listExtraRequests(filter?: { status?: ExtraChoreRequest["status"][]; memberId?: ID }): Promise<ExtraChoreRequest[]>;
  /** Throws RULE_DISABLED if the household turned extra requests off. */
  requestExtraChore(
    input: { message: string; preferredChoreId?: ID | null },
    actorId: ID,
  ): Promise<ExtraChoreRequest>;
  decideExtraChore(input: DecideExtraChoreInput, actorId: ID): Promise<ExtraChoreRequest>;
}
