/**
 * Homelytics shared domain contract (UI <-> data layer).
 *
 * OWNERSHIP: Cursor owns the canonical database schema (supabase/migrations).
 * These types are the UI contract introduced by Claude (work/claude) so all
 * three workstreams can build against one shape. If the migration needs a
 * different shape, change THIS file through a small PR to `main` so every
 * branch can pull it. Do not fork it on a private branch.
 *
 * Conventions
 * - Ids are opaque strings (uuid in Supabase, short ids in the demo adapter).
 * - Timestamps are ISO-8601 strings. Calendar days are `YYYY-MM-DD` strings.
 * - Points are integers.
 * - The ledger (`LedgerEvent`) is the ONE shared audit / activity source. The
 *   Activity Timeline, points history and rejected-points filters all read it.
 */

export type ID = string;
/** ISO-8601 timestamp, e.g. 2026-12-10T11:24:00.000Z */
export type ISODateTime = string;
/** Calendar day, e.g. 2026-12-10 */
export type DateString = string;

/* ------------------------------------------------------------------ */
/* Household & members                                                 */
/* ------------------------------------------------------------------ */

export type Role = "parent" | "child";

export interface Household {
  id: ID;
  name: string;
  createdAt: ISODateTime;
}

export interface Member {
  id: ID;
  householdId: ID;
  name: string;
  role: Role;
  /** Children: age in years (used only as ONE input to eligibility). */
  age: number | null;
  /** Emoji or avatar key. Kept deliberately minimal: we collect little about children. */
  avatar: string;
  /** Token key from the design system palette (e.g. "leaf", "sun", "sky", "berry"). */
  color: string;
  createdAt: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* Household rules (AGENTS.md section 12)                              */
/* ------------------------------------------------------------------ */

export type OverdueHandling = "keep_open" | "reassign" | "no_penalty_reminder";

export interface HouseholdRules {
  householdId: ID;
  /** Whether completions need parent review before points are awarded. */
  requireApproval: boolean;
  /** Chores for which evidence is required regardless of per-chore setting. */
  evidenceRequiredChoreIds: ID[];
  allowExtraChoreRequests: boolean;
  allowCustomRewardRequests: boolean;
  allowBonusChallenges: boolean;
  overdueHandling: OverdueHandling;
  /** Free text, shown to children where relevant. */
  pointsPolicyNote: string;
  updatedAt: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* Chores (template) and assignments (instance)                        */
/* ------------------------------------------------------------------ */

/**
 * Parent-configured eligibility. Age alone is never treated as a complete
 * assessment of capability:
 *  - blockedMemberIds  -> never eligible (hard rule)
 *  - allowedMemberIds  -> eligible even below suggestedMinAge (parent override)
 *  - otherwise         -> eligible when age >= suggestedMinAge (or no minimum)
 * See `isEligible` in ./eligibility.ts.
 */
export interface ChoreEligibility {
  suggestedMinAge: number | null;
  allowedMemberIds: ID[];
  blockedMemberIds: ID[];
}

export interface ChecklistItem {
  id: ID;
  text: string;
}

export type RecurrenceKind = "none" | "daily" | "weekly" | "days";
export type RecurrenceStatus = "active" | "paused" | "ended";

export interface Recurrence {
  kind: RecurrenceKind;
  /** 0 = Sunday ... 6 = Saturday. Used for "days" (and the weekday for "weekly"). */
  days: number[];
  status: RecurrenceStatus;
  startsOn: DateString;
  endsOn: DateString | null;
}

export interface Chore {
  id: ID;
  householdId: ID;
  name: string;
  description: string;
  /** Room / category, e.g. "Kitchen". */
  room: string;
  /** Workload used for fairness (effort, not just task count). 1-10. */
  effortPoints: number;
  /** Points awarded on approval (defaults to effortPoints). */
  rewardPoints: number;
  estimatedMinutes: number | null;
  eligibility: ChoreEligibility;
  checklist: ChecklistItem[];
  recurrence: Recurrence;
  /** Per-chore: parent review required before awarding. */
  requiresReview: boolean;
  /** Per-chore: photo/evidence reference required on submission. */
  evidenceRequired: boolean;
  /** Archived chores can't be newly assigned but keep history. */
  archived: boolean;
  createdById: ID;
  createdAt: ISODateTime;
}

export type AssignmentSource =
  | "manual"
  | "allocated"
  | "recurring"
  | "extra_request"
  | "challenge";

export type AssignmentStatus =
  | "assigned" // waiting for the child
  | "submitted" // child submitted; waiting for parent (if review needed)
  | "redo" // parent granted a redo
  | "awarded" // points awarded
  | "withheld" // points withheld (with reason)
  | "cancelled";

export interface ChoreAssignment {
  id: ID;
  householdId: ID;
  choreId: ID;
  assigneeId: ID;
  dueDate: DateString;
  /** Parent pinned this assignment; allocation must not move it. */
  fixed: boolean;
  source: AssignmentSource;
  status: AssignmentStatus;
  /** Human-readable "why this person" explanation from allocation. */
  allocationNote: string | null;
  createdById: ID;
  createdAt: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* Completion, decision, appeal                                        */
/* ------------------------------------------------------------------ */

export type CompletionStatus = "submitted" | "awarded" | "withheld";

export interface Completion {
  id: ID;
  householdId: ID;
  assignmentId: ID;
  choreId: ID;
  submittedById: ID;
  submittedAt: ISODateTime;
  checkedItemIds: ID[];
  note: string;
  /** Reference to private storage object, never a public URL. */
  evidenceRef: string | null;
  status: CompletionStatus;
  /** Latest decision (a maintained/approved appeal may add a later one). */
  decision: Decision | null;
}

export type DecisionKind = "award" | "withhold";

/** Feedback that points at a specific checklist item (not vague criticism). */
export interface ItemFeedback {
  checklistItemId: ID;
  met: boolean;
  note: string;
}

export interface Decision {
  id: ID;
  completionId: ID;
  kind: DecisionKind;
  /** Points awarded (0 when withheld). */
  points: number;
  /** REQUIRED when kind === "withhold". */
  reason: string;
  evidenceRef: string | null;
  itemFeedback: ItemFeedback[];
  decidedById: ID;
  decidedAt: ISODateTime;
}

export type AppealKind = "review" | "redo";
export type AppealStatus = "open" | "approved" | "redo" | "maintained";

export interface Appeal {
  id: ID;
  householdId: ID;
  completionId: ID;
  requestedById: ID;
  kind: AppealKind;
  message: string;
  status: AppealStatus;
  resolution: {
    resolvedById: ID;
    resolvedAt: ISODateTime;
    explanation: string;
  } | null;
  createdAt: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* Rewards, requests, redemptions                                      */
/* ------------------------------------------------------------------ */

export interface Reward {
  id: ID;
  householdId: ID;
  title: string;
  description: string;
  emoji: string;
  /** Parent-set. Children can never change it. */
  pointsCost: number;
  origin: "catalogue" | "child_request";
  /** Set when origin === "child_request": the member the goal is for. */
  forMemberId: ID | null;
  conditions: string;
  active: boolean;
  createdById: ID;
  createdAt: ISODateTime;
}

export type RewardRequestStatus = "pending" | "accepted" | "rejected";

export interface RewardRequest {
  id: ID;
  householdId: ID;
  requestedById: ID;
  title: string;
  description: string;
  status: RewardRequestStatus;
  /** Parent-defined target, set on acceptance (e.g. 250). */
  targetPoints: number | null;
  conditions: string;
  decisionReason: string;
  decidedById: ID | null;
  decidedAt: ISODateTime | null;
  /** Reward created on acceptance. */
  rewardId: ID | null;
  createdAt: ISODateTime;
}

export type RedemptionStatus =
  | "requested"
  | "approved"
  | "fulfilled"
  | "rejected"
  | "cancelled";

export interface Redemption {
  id: ID;
  householdId: ID;
  rewardId: ID;
  memberId: ID;
  /** Snapshot of the cost at request time. */
  pointsCost: number;
  status: RedemptionStatus;
  decisionReason: string;
  decidedById: ID | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* Extra chore requests                                                */
/* ------------------------------------------------------------------ */

export type ExtraChoreRequestStatus = "pending" | "approved" | "rejected";

export interface ExtraChoreRequest {
  id: ID;
  householdId: ID;
  requestedById: ID;
  message: string;
  preferredChoreId: ID | null;
  status: ExtraChoreRequestStatus;
  /** Assignment created when approved / assigned. */
  assignmentId: ID | null;
  decisionReason: string;
  decidedById: ID | null;
  createdAt: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* Ledger / activity events (single shared audit source)               */
/* ------------------------------------------------------------------ */

export type LedgerEventType =
  // points
  | "points_awarded"
  | "points_withheld" // zero-point decision + reason
  | "points_adjusted" // manual +/- by a parent
  | "points_deducted" // previously awarded points removed
  | "points_redeemed" // spent on an approved redemption
  // chore flow
  | "chore_created"
  | "chore_assigned"
  | "chore_submitted"
  | "chore_redo_granted"
  // appeals
  | "appeal_submitted"
  | "appeal_resolved"
  // rewards
  | "reward_requested"
  | "reward_accepted"
  | "reward_rejected"
  | "redemption_requested"
  | "redemption_approved"
  | "redemption_fulfilled"
  | "redemption_rejected"
  // extra chores
  | "extra_requested"
  | "extra_approved"
  | "extra_rejected"
  // owned by other workstreams but part of the same stream
  | "challenge_event"
  | "rule_changed";

export type LedgerCategory =
  | "points"
  | "chores"
  | "appeals"
  | "rewards"
  | "extra_chores"
  | "challenges"
  | "rules";

export interface LedgerEventRefs {
  choreId?: ID;
  assignmentId?: ID;
  completionId?: ID;
  appealId?: ID;
  rewardId?: ID;
  rewardRequestId?: ID;
  redemptionId?: ID;
  extraRequestId?: ID;
  challengeId?: ID;
}

export interface LedgerEvent {
  id: ID;
  householdId: ID;
  /** The member the event is about (whose balance a delta applies to). */
  memberId: ID | null;
  type: LedgerEventType;
  /** Free status label, e.g. "awarded", "withheld", "pending". */
  status: string;
  /** Signed integer. 0 for non-points events. Balance = sum of deltas. */
  pointsDelta: number;
  refs: LedgerEventRefs;
  /** Who made the decision / took the action. */
  actorId: ID;
  reason: string;
  evidenceRef: string | null;
  /** Short human-readable line for timelines. */
  summary: string;
  metadata: Record<string, unknown>;
  /** Used to make awards idempotent, e.g. `award:<completionId>`. */
  idempotencyKey: string | null;
  createdAt: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* Fairness summary (decision support, not a judgement)                */
/* ------------------------------------------------------------------ */

export interface WorkloadSummary {
  memberId: ID;
  /** Effort points of chores assigned in the period. */
  assignedEffort: number;
  /** Effort points of chores completed (approved) in the period. */
  completedEffort: number;
  assignedCount: number;
  completedCount: number;
}
