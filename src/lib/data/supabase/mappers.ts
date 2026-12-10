import type {
  Appeal,
  AssignmentSource,
  AssignmentStatus,
  BonusChallenge,
  BonusChallengeStatus,
  Chore,
  ChoreAssignment,
  ChoreStatus,
  Completion,
  CompletionStatus,
  Decision,
  DecisionKind,
  ExtraChoreRequest,
  ExtraChoreRequestStatus,
  Household,
  HouseholdRules,
  LedgerEvent,
  LedgerEventType,
  Member,
  OverduePolicy,
  QualityCriterion,
  Recurrence,
  Redemption,
  RedemptionStatus,
  Reward,
  RewardRequest,
  RewardRequestStatus,
  Role,
  Weekday,
} from "../../contracts/types";

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function isWeekday(value: unknown): value is Weekday {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 6;
}

export function mapRecurrence(value: unknown): Recurrence {
  const record = asRecord(value);
  if (record.kind === "daily") return { kind: "daily" };
  if (record.kind === "weekly") {
    const days = Array.isArray(record.days) ? record.days.filter(isWeekday) : [];
    return { kind: "weekly", days };
  }
  return typeof record.dueOn === "string" ? { kind: "none", dueOn: record.dueOn } : { kind: "none" };
}

function mapCriteria(value: unknown): QualityCriterion[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const record = asRecord(item);
    if (typeof record.id !== "string" || typeof record.label !== "string") return [];
    return [{ id: record.id, label: record.label }];
  });
}

function mapMetadata(value: unknown): Record<string, unknown> {
  return asRecord(value);
}

export interface HouseholdRow {
  id: string;
  name: string;
  demo_mode: boolean;
  created_at: string;
}

export interface MemberRow {
  id: string;
  household_id: string;
  name: string;
  role: Role;
  age: number | null;
  auth_user_id: string | null;
  created_at: string;
}

export interface RulesRow {
  household_id: string;
  completion_requires_approval: boolean;
  children_can_request_extra_chores: boolean;
  children_can_request_custom_rewards: boolean;
  bonus_challenges_enabled: boolean;
  overdue_policy: OverduePolicy;
  updated_at: string;
}

export interface ChoreRow {
  id: string;
  household_id: string;
  name: string;
  description: string;
  room: string | null;
  difficulty_points: number;
  estimated_minutes: number | null;
  min_age: number | null;
  suitability_tags: string[] | null;
  eligible_member_ids: string[] | null;
  fixed_member_id: string | null;
  recurrence: unknown;
  status: ChoreStatus;
  quality_criteria: unknown;
  evidence_required: boolean;
  review_required: boolean;
  undesirable: boolean;
  points: number;
  created_at: string;
}

export interface AssignmentRow {
  id: string;
  household_id: string;
  chore_id: string;
  member_id: string;
  due_on: string;
  source: AssignmentSource;
  status: AssignmentStatus;
  explanation: string;
  created_at: string;
}

export interface CompletionRow {
  id: string;
  household_id: string;
  assignment_id: string;
  member_id: string;
  checked_criterion_ids: string[] | null;
  note: string | null;
  evidence_path: string | null;
  status: CompletionStatus;
  submitted_at: string;
}

export interface DecisionRow {
  id: string;
  household_id: string;
  completion_id: string;
  actor_member_id: string;
  kind: DecisionKind;
  points_delta: number;
  reason: string | null;
  feedback_criterion_ids: string[] | null;
  evidence_path: string | null;
  created_at: string;
}

export interface AppealRow {
  id: string;
  household_id: string;
  decision_id: string;
  member_id: string;
  message: string;
  status: Appeal["status"];
  resolution_note: string | null;
  resolved_by_member_id: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface RewardRow {
  id: string;
  household_id: string;
  name: string;
  description: string;
  catalogue_points: number | null;
  created_at: string;
}

export interface RewardRequestRow {
  id: string;
  household_id: string;
  member_id: string;
  reward_id: string | null;
  proposed_name: string;
  proposed_description: string;
  status: RewardRequestStatus;
  target_points: number | null;
  conditions: string | null;
  rejection_reason: string | null;
  decided_by_member_id: string | null;
  created_at: string;
  decided_at: string | null;
}

export interface RedemptionRow {
  id: string;
  household_id: string;
  member_id: string;
  reward_request_id: string | null;
  reward_id: string | null;
  points_cost: number;
  status: RedemptionStatus;
  reason: string | null;
  decided_by_member_id: string | null;
  created_at: string;
  decided_at: string | null;
  fulfilled_at: string | null;
}

export interface ExtraRow {
  id: string;
  household_id: string;
  member_id: string;
  note: string;
  status: ExtraChoreRequestStatus;
  assigned_chore_id: string | null;
  assignment_id: string | null;
  rejection_reason: string | null;
  decided_by_member_id: string | null;
  created_at: string;
  decided_at: string | null;
}

export interface ChallengeRow {
  id: string;
  household_id: string;
  title: string;
  objective: string;
  points: number;
  deadline: string | null;
  eligible_member_ids: string[] | null;
  status: BonusChallengeStatus;
  created_by_member_id: string;
  submitted_by_member_id: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface LedgerRow {
  id: string;
  household_id: string;
  member_id: string | null;
  actor_member_id: string | null;
  type: LedgerEventType;
  status: string | null;
  points_delta: number;
  chore_id: string | null;
  assignment_id: string | null;
  completion_id: string | null;
  reward_id: string | null;
  reward_request_id: string | null;
  redemption_id: string | null;
  extra_chore_request_id: string | null;
  challenge_id: string | null;
  reason: string | null;
  evidence_path: string | null;
  metadata: unknown;
  created_at: string;
}

export function mapHousehold(row: HouseholdRow): Household {
  return { id: row.id, name: row.name, demoMode: row.demo_mode, createdAt: row.created_at };
}

export function mapMember(row: MemberRow): Member {
  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    role: row.role,
    age: row.age,
    authUserId: row.auth_user_id,
    createdAt: row.created_at,
  };
}

export function mapRules(row: RulesRow): HouseholdRules {
  return {
    householdId: row.household_id,
    completionRequiresApproval: row.completion_requires_approval,
    childrenCanRequestExtraChores: row.children_can_request_extra_chores,
    childrenCanRequestCustomRewards: row.children_can_request_custom_rewards,
    bonusChallengesEnabled: row.bonus_challenges_enabled,
    overduePolicy: row.overdue_policy,
    updatedAt: row.updated_at,
  };
}

export function mapChore(row: ChoreRow): Chore {
  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    description: row.description,
    room: row.room,
    difficultyPoints: row.difficulty_points,
    estimatedMinutes: row.estimated_minutes,
    minAge: row.min_age,
    suitabilityTags: row.suitability_tags ?? [],
    eligibleMemberIds: row.eligible_member_ids,
    fixedMemberId: row.fixed_member_id,
    recurrence: mapRecurrence(row.recurrence),
    status: row.status,
    qualityCriteria: mapCriteria(row.quality_criteria),
    evidenceRequired: row.evidence_required,
    reviewRequired: row.review_required,
    undesirable: row.undesirable,
    points: row.points,
    createdAt: row.created_at,
  };
}

export function mapAssignment(row: AssignmentRow): ChoreAssignment {
  return {
    id: row.id,
    householdId: row.household_id,
    choreId: row.chore_id,
    memberId: row.member_id,
    dueOn: row.due_on,
    source: row.source,
    status: row.status,
    explanation: row.explanation,
    createdAt: row.created_at,
  };
}

export function mapCompletion(row: CompletionRow): Completion {
  return {
    id: row.id,
    householdId: row.household_id,
    assignmentId: row.assignment_id,
    memberId: row.member_id,
    checkedCriterionIds: row.checked_criterion_ids ?? [],
    note: row.note,
    evidencePath: row.evidence_path,
    status: row.status,
    submittedAt: row.submitted_at,
  };
}

export function mapDecision(row: DecisionRow): Decision {
  return {
    id: row.id,
    householdId: row.household_id,
    completionId: row.completion_id,
    actorMemberId: row.actor_member_id,
    kind: row.kind,
    pointsDelta: row.points_delta,
    reason: row.reason,
    feedbackCriterionIds: row.feedback_criterion_ids ?? [],
    evidencePath: row.evidence_path,
    createdAt: row.created_at,
  };
}

export function mapAppeal(row: AppealRow): Appeal {
  return {
    id: row.id,
    householdId: row.household_id,
    decisionId: row.decision_id,
    memberId: row.member_id,
    message: row.message,
    status: row.status,
    resolutionNote: row.resolution_note,
    resolvedByMemberId: row.resolved_by_member_id,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
  };
}

export function mapReward(row: RewardRow): Reward {
  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    description: row.description,
    cataloguePoints: row.catalogue_points,
    createdAt: row.created_at,
  };
}

export function mapRewardRequest(row: RewardRequestRow): RewardRequest {
  return {
    id: row.id,
    householdId: row.household_id,
    memberId: row.member_id,
    rewardId: row.reward_id,
    proposedName: row.proposed_name,
    proposedDescription: row.proposed_description,
    status: row.status,
    targetPoints: row.target_points,
    conditions: row.conditions,
    rejectionReason: row.rejection_reason,
    decidedByMemberId: row.decided_by_member_id,
    createdAt: row.created_at,
    decidedAt: row.decided_at,
  };
}

export function mapRedemption(row: RedemptionRow): Redemption {
  return {
    id: row.id,
    householdId: row.household_id,
    memberId: row.member_id,
    rewardRequestId: row.reward_request_id,
    rewardId: row.reward_id,
    pointsCost: row.points_cost,
    status: row.status,
    reason: row.reason,
    decidedByMemberId: row.decided_by_member_id,
    createdAt: row.created_at,
    decidedAt: row.decided_at,
    fulfilledAt: row.fulfilled_at,
  };
}

export function mapExtra(row: ExtraRow): ExtraChoreRequest {
  return {
    id: row.id,
    householdId: row.household_id,
    memberId: row.member_id,
    note: row.note,
    status: row.status,
    assignedChoreId: row.assigned_chore_id,
    assignmentId: row.assignment_id,
    rejectionReason: row.rejection_reason,
    decidedByMemberId: row.decided_by_member_id,
    createdAt: row.created_at,
    decidedAt: row.decided_at,
  };
}

export function mapChallenge(row: ChallengeRow): BonusChallenge {
  return {
    id: row.id,
    householdId: row.household_id,
    title: row.title,
    objective: row.objective,
    points: row.points,
    deadline: row.deadline,
    eligibleMemberIds: row.eligible_member_ids ?? [],
    status: row.status,
    createdByMemberId: row.created_by_member_id,
    submittedByMemberId: row.submitted_by_member_id,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

export function mapLedger(row: LedgerRow): LedgerEvent {
  return {
    id: row.id,
    householdId: row.household_id,
    memberId: row.member_id,
    actorMemberId: row.actor_member_id,
    type: row.type,
    status: row.status,
    pointsDelta: row.points_delta,
    choreId: row.chore_id,
    assignmentId: row.assignment_id,
    completionId: row.completion_id,
    rewardId: row.reward_id,
    rewardRequestId: row.reward_request_id,
    redemptionId: row.redemption_id,
    extraChoreRequestId: row.extra_chore_request_id,
    challengeId: row.challenge_id,
    reason: row.reason,
    evidencePath: row.evidence_path,
    metadata: mapMetadata(row.metadata),
    createdAt: row.created_at,
  };
}
