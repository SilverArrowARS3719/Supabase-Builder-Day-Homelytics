/**
 * Canonical Homelytics domain types.
 * Change this file on main so every workstream picks it up. Do not fork it.
 * The activity timeline reads LedgerEvent. There is no second history model.
 */

export type Role = "parent" | "child";

export type ChoreStatus = "draft" | "active" | "paused" | "ended";

export type AssignmentSource = "fixed" | "allocated" | "override" | "extra";

export type AssignmentStatus = "assigned" | "submitted" | "approved" | "withheld" | "redo";

export type CompletionStatus = "submitted" | "decided";

export type DecisionKind = "award" | "withhold";

export type AppealStatus = "pending" | "approved" | "redo" | "maintained";

export type RewardRequestStatus = "pending" | "accepted" | "rejected";

export type RedemptionStatus = "requested" | "approved" | "fulfilled" | "rejected" | "cancelled";

export type RedemptionAction = "approve" | "fulfill" | "reject" | "cancel";

export type ExtraChoreRequestStatus = "pending" | "approved" | "rejected";

export type BonusChallengeStatus = "open" | "submitted" | "completed" | "withheld" | "cancelled";

export type OverduePolicy = "leave" | "rollover" | "reassign";

/** Sunday is 0, matching JavaScript dates. Saturday is 6. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Recurrence =
  | { kind: "none"; dueOn?: string }
  | { kind: "daily" }
  | { kind: "weekly"; days: Weekday[] };

export type LedgerEventType =
  | "chore_created"
  | "chore_updated"
  | "chore_assigned"
  | "completion_submitted"
  | "points_awarded"
  | "points_withheld"
  | "points_deducted"
  | "points_adjusted"
  | "appeal_submitted"
  | "appeal_resolved"
  | "reward_requested"
  | "reward_accepted"
  | "reward_rejected"
  | "redemption_requested"
  | "redemption_approved"
  | "redemption_fulfilled"
  | "redemption_rejected"
  | "redemption_cancelled"
  | "extra_chore_requested"
  | "extra_chore_approved"
  | "extra_chore_rejected"
  | "bonus_challenge_created"
  | "bonus_challenge_submitted"
  | "bonus_challenge_completed"
  | "household_rules_changed";

export interface Household {
  id: string;
  name: string;
  demoMode: boolean;
  createdAt: string;
}

export interface Member {
  id: string;
  householdId: string;
  name: string;
  role: Role;
  age: number | null;
  authUserId: string | null;
  createdAt: string;
}

export interface QualityCriterion {
  id: string;
  label: string;
}

export interface Chore {
  id: string;
  householdId: string;
  name: string;
  description: string;
  room: string | null;
  difficultyPoints: number;
  estimatedMinutes: number | null;
  minAge: number | null;
  suitabilityTags: string[];
  /** Null means any child who meets minAge. An empty list means nobody. */
  eligibleMemberIds: string[] | null;
  fixedMemberId: string | null;
  recurrence: Recurrence;
  status: ChoreStatus;
  qualityCriteria: QualityCriterion[];
  evidenceRequired: boolean;
  reviewRequired: boolean;
  undesirable: boolean;
  points: number;
  createdAt: string;
}

export interface ChoreAssignment {
  id: string;
  householdId: string;
  choreId: string;
  memberId: string;
  dueOn: string;
  source: AssignmentSource;
  status: AssignmentStatus;
  explanation: string;
  createdAt: string;
}

export interface Completion {
  id: string;
  householdId: string;
  assignmentId: string;
  memberId: string;
  checkedCriterionIds: string[];
  note: string | null;
  evidencePath: string | null;
  status: CompletionStatus;
  submittedAt: string;
}

export interface Decision {
  id: string;
  householdId: string;
  completionId: string;
  actorMemberId: string;
  kind: DecisionKind;
  pointsDelta: number;
  reason: string | null;
  feedbackCriterionIds: string[];
  evidencePath: string | null;
  createdAt: string;
}

export interface Appeal {
  id: string;
  householdId: string;
  decisionId: string;
  memberId: string;
  message: string;
  status: AppealStatus;
  resolutionNote: string | null;
  resolvedByMemberId: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface LedgerEvent {
  id: string;
  householdId: string;
  memberId: string | null;
  actorMemberId: string | null;
  type: LedgerEventType;
  status: string | null;
  pointsDelta: number;
  choreId: string | null;
  assignmentId: string | null;
  completionId: string | null;
  rewardId: string | null;
  rewardRequestId: string | null;
  redemptionId: string | null;
  extraChoreRequestId: string | null;
  challengeId: string | null;
  reason: string | null;
  evidencePath: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Reward {
  id: string;
  householdId: string;
  name: string;
  description: string;
  cataloguePoints: number | null;
  createdAt: string;
}

export interface RewardRequest {
  id: string;
  householdId: string;
  memberId: string;
  rewardId: string | null;
  proposedName: string;
  proposedDescription: string;
  status: RewardRequestStatus;
  targetPoints: number | null;
  conditions: string | null;
  rejectionReason: string | null;
  decidedByMemberId: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface Redemption {
  id: string;
  householdId: string;
  memberId: string;
  rewardRequestId: string | null;
  rewardId: string | null;
  pointsCost: number;
  status: RedemptionStatus;
  reason: string | null;
  decidedByMemberId: string | null;
  createdAt: string;
  decidedAt: string | null;
  fulfilledAt: string | null;
}

export interface ExtraChoreRequest {
  id: string;
  householdId: string;
  memberId: string;
  note: string;
  status: ExtraChoreRequestStatus;
  assignedChoreId: string | null;
  assignmentId: string | null;
  rejectionReason: string | null;
  decidedByMemberId: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface BonusChallenge {
  id: string;
  householdId: string;
  title: string;
  objective: string;
  points: number;
  deadline: string | null;
  eligibleMemberIds: string[];
  status: BonusChallengeStatus;
  createdByMemberId: string;
  submittedByMemberId: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface HouseholdRules {
  householdId: string;
  completionRequiresApproval: boolean;
  childrenCanRequestExtraChores: boolean;
  childrenCanRequestCustomRewards: boolean;
  bonusChallengesEnabled: boolean;
  overduePolicy: OverduePolicy;
  updatedAt: string;
}

export interface MemberFairness {
  memberId: string;
  memberName: string;
  assignedEffort: number;
  completedEffort: number;
  assignmentCount: number;
}

export interface FairnessSummary {
  weekStart: string;
  members: MemberFairness[];
  suggestion: string | null;
}
