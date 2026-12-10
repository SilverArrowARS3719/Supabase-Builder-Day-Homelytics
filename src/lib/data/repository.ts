/**
 * HomelyticsRepository is the use-case API the UI calls.
 * Claude's in-memory DemoRepository and this Supabase implementation both satisfy it.
 * At integration, swap the provider. Do not add a second activity history.
 */

import type {
  Appeal,
  AppealStatus,
  AssignmentStatus,
  BonusChallenge,
  Chore,
  ChoreAssignment,
  ChoreStatus,
  Completion,
  Decision,
  DecisionKind,
  ExtraChoreRequest,
  FairnessSummary,
  Household,
  HouseholdRules,
  LedgerEvent,
  LedgerEventType,
  Member,
  OverduePolicy,
  QualityCriterion,
  Recurrence,
  Redemption,
  RedemptionAction,
  Reward,
  RewardRequest,
  Role,
} from "../contracts/types";

export interface CreateMemberInput {
  householdId: string;
  name: string;
  role: Role;
  age?: number | null;
}

export interface UpdateMemberInput {
  name?: string;
  age?: number | null;
}

export interface CreateChoreInput {
  householdId: string;
  name: string;
  description?: string;
  room?: string | null;
  difficultyPoints: number;
  estimatedMinutes?: number | null;
  minAge?: number | null;
  suitabilityTags?: string[];
  eligibleMemberIds?: string[] | null;
  fixedMemberId?: string | null;
  recurrence?: Recurrence;
  status?: ChoreStatus;
  qualityCriteria?: QualityCriterion[];
  evidenceRequired?: boolean;
  reviewRequired?: boolean;
  undesirable?: boolean;
  points?: number;
}

export interface UpdateChoreInput {
  name?: string;
  description?: string;
  room?: string | null;
  difficultyPoints?: number;
  estimatedMinutes?: number | null;
  minAge?: number | null;
  suitabilityTags?: string[];
  eligibleMemberIds?: string[] | null;
  fixedMemberId?: string | null;
  recurrence?: Recurrence;
  status?: ChoreStatus;
  qualityCriteria?: QualityCriterion[];
  evidenceRequired?: boolean;
  reviewRequired?: boolean;
  undesirable?: boolean;
  points?: number;
}

export interface PlanWeekInput {
  householdId: string;
  /** Monday, YYYY-MM-DD. */
  weekStart: string;
  overrides?: { choreId: string; dueOn: string; memberId: string }[];
}

export interface AssignmentFilter {
  memberId?: string;
  weekStart?: string;
  status?: AssignmentStatus;
}

export interface SubmitCompletionInput {
  assignmentId: string;
  checkedCriterionIds?: string[];
  note?: string | null;
  evidencePath?: string | null;
}

export interface DecideCompletionInput {
  completionId: string;
  kind: DecisionKind;
  reason?: string | null;
  feedbackCriterionIds?: string[];
  evidencePath?: string | null;
}

export interface DecideCompletionResult {
  decision: Decision;
  event: LedgerEvent;
}

export interface SubmitAppealInput {
  decisionId: string;
  message: string;
}

export interface ResolveAppealInput {
  appealId: string;
  resolution: Exclude<AppealStatus, "pending">;
  note?: string | null;
}

export interface CreateRewardInput {
  householdId: string;
  name: string;
  description?: string;
  cataloguePoints?: number | null;
}

export interface RequestRewardInput {
  proposedName: string;
  proposedDescription?: string;
}

export interface DecideRewardRequestInput {
  requestId: string;
  accept: boolean;
  targetPoints?: number;
  conditions?: string | null;
  rejectionReason?: string | null;
}

export interface RequestRedemptionInput {
  rewardRequestId?: string;
  rewardId?: string;
}

export interface DecideRedemptionInput {
  redemptionId: string;
  action: RedemptionAction;
  reason?: string | null;
}

export interface RequestExtraChoreInput {
  note: string;
}

export interface DecideExtraChoreInput {
  requestId: string;
  action: "approve" | "reject" | "assign";
  choreId?: string;
  dueOn?: string;
  reason?: string | null;
}

export interface LedgerFilter {
  memberId?: string;
  types?: LedgerEventType[];
  /** Withheld chore points and deductions, for the rejected-points history. */
  withheldOrDeductedOnly?: boolean;
  limit?: number;
}

export interface AdjustPointsInput {
  memberId: string;
  /** Negative deducts. Positive is an adjustment. Zero is rejected. */
  pointsDelta: number;
  reason: string;
  evidencePath?: string | null;
}

export interface UpdateHouseholdRulesInput {
  householdId: string;
  completionRequiresApproval: boolean;
  childrenCanRequestExtraChores: boolean;
  childrenCanRequestCustomRewards: boolean;
  bonusChallengesEnabled: boolean;
  overduePolicy: OverduePolicy;
}

export interface CreateBonusChallengeInput {
  householdId: string;
  title: string;
  objective: string;
  points: number;
  deadline?: string | null;
  eligibleMemberIds?: string[];
}

export interface DecideBonusChallengeInput {
  challengeId: string;
  kind: DecisionKind;
  reason?: string | null;
}

export interface UploadEvidenceInput {
  householdId: string;
  fileName: string;
  contentType: string;
  bytes: Uint8Array;
}

export interface HomelyticsRepository {
  getHousehold(householdId: string): Promise<Household | null>;

  listMembers(householdId: string): Promise<Member[]>;
  getMember(memberId: string): Promise<Member | null>;
  createMember(actorMemberId: string, input: CreateMemberInput): Promise<Member>;
  updateMember(actorMemberId: string, memberId: string, input: UpdateMemberInput): Promise<Member>;

  getHouseholdRules(householdId: string): Promise<HouseholdRules>;
  updateHouseholdRules(actorMemberId: string, input: UpdateHouseholdRulesInput): Promise<HouseholdRules>;

  listChores(householdId: string): Promise<Chore[]>;
  createChore(actorMemberId: string, input: CreateChoreInput): Promise<Chore>;
  updateChore(actorMemberId: string, choreId: string, patch: UpdateChoreInput): Promise<Chore>;

  planWeek(actorMemberId: string, input: PlanWeekInput): Promise<ChoreAssignment[]>;
  listAssignments(householdId: string, filter?: AssignmentFilter): Promise<ChoreAssignment[]>;

  submitCompletion(actorMemberId: string, input: SubmitCompletionInput): Promise<Completion>;
  decideCompletion(actorMemberId: string, input: DecideCompletionInput): Promise<DecideCompletionResult>;

  submitAppeal(actorMemberId: string, input: SubmitAppealInput): Promise<Appeal>;
  resolveAppeal(actorMemberId: string, input: ResolveAppealInput): Promise<Appeal>;

  listRewards(householdId: string): Promise<Reward[]>;
  createReward(actorMemberId: string, input: CreateRewardInput): Promise<Reward>;
  requestReward(actorMemberId: string, input: RequestRewardInput): Promise<RewardRequest>;
  listRewardRequests(householdId: string): Promise<RewardRequest[]>;
  decideRewardRequest(actorMemberId: string, input: DecideRewardRequestInput): Promise<RewardRequest>;

  requestRedemption(actorMemberId: string, input: RequestRedemptionInput): Promise<Redemption>;
  decideRedemption(actorMemberId: string, input: DecideRedemptionInput): Promise<Redemption>;
  listRedemptions(householdId: string, memberId?: string): Promise<Redemption[]>;

  requestExtraChore(actorMemberId: string, input: RequestExtraChoreInput): Promise<ExtraChoreRequest>;
  decideExtraChore(actorMemberId: string, input: DecideExtraChoreInput): Promise<ExtraChoreRequest>;
  listExtraChoreRequests(householdId: string): Promise<ExtraChoreRequest[]>;

  listLedger(householdId: string, filter?: LedgerFilter): Promise<LedgerEvent[]>;
  getBalance(householdId: string, memberId: string): Promise<number>;
  adjustPoints(actorMemberId: string, input: AdjustPointsInput): Promise<LedgerEvent>;

  summarizeFairness(householdId: string, weekStart: string): Promise<FairnessSummary>;

  createBonusChallenge(actorMemberId: string, input: CreateBonusChallengeInput): Promise<BonusChallenge>;
  submitBonusChallenge(actorMemberId: string, challengeId: string): Promise<BonusChallenge>;
  decideBonusChallenge(actorMemberId: string, input: DecideBonusChallengeInput): Promise<BonusChallenge>;

  /** Stores bytes in the private evidence bucket and returns the object path, never a public URL. */
  uploadEvidence(actorMemberId: string, input: UploadEvidenceInput): Promise<{ path: string }>;
}
