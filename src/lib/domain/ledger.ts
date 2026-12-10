import type { DecisionKind, LedgerEventType } from "../contracts/types";
import { DomainError } from "./errors";
import { assertWholePoints } from "./rules";

export interface LedgerDraft {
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
}

export function ledgerDraft(
  partial: Partial<LedgerDraft> & Pick<LedgerDraft, "type" | "pointsDelta">,
): LedgerDraft {
  return {
    memberId: null,
    actorMemberId: null,
    status: null,
    choreId: null,
    assignmentId: null,
    completionId: null,
    rewardId: null,
    rewardRequestId: null,
    redemptionId: null,
    extraChoreRequestId: null,
    challengeId: null,
    reason: null,
    evidencePath: null,
    metadata: {},
    ...partial,
  };
}

export function balanceOf(
  events: { memberId: string | null; pointsDelta: number }[],
  memberId: string,
): number {
  return events
    .filter((event) => event.memberId === memberId)
    .reduce((sum, event) => sum + event.pointsDelta, 0);
}

export function hasAwardForCompletion(
  events: { type: string; completionId: string | null }[],
  completionId: string,
): boolean {
  return events.some((event) => event.type === "points_awarded" && event.completionId === completionId);
}

export function awardForCompletion(input: {
  memberId: string;
  actorMemberId: string;
  completionId: string;
  assignmentId: string | null;
  choreId: string | null;
  points: number;
  alreadyAwarded: boolean;
  evidencePath?: string | null;
}): LedgerDraft {
  if (input.alreadyAwarded) {
    throw new DomainError("Points were already awarded for this completion.");
  }
  assertWholePoints(input.points, "Award");
  if (input.points < 0) {
    throw new DomainError("An award cannot remove points.");
  }
  return ledgerDraft({
    type: "points_awarded",
    pointsDelta: input.points,
    memberId: input.memberId,
    actorMemberId: input.actorMemberId,
    completionId: input.completionId,
    assignmentId: input.assignmentId,
    choreId: input.choreId,
    status: "awarded",
    evidencePath: input.evidencePath ?? null,
  });
}

export function withholdForCompletion(input: {
  memberId: string;
  actorMemberId: string;
  completionId: string;
  assignmentId: string | null;
  choreId: string | null;
  reason?: string | null;
  alreadyAwarded: boolean;
  evidencePath?: string | null;
}): LedgerDraft {
  if (input.alreadyAwarded) {
    throw new DomainError("Points were already awarded for this completion.");
  }
  const reason = input.reason?.trim() ?? "";
  if (!reason) {
    throw new DomainError("Withholding points requires a reason.");
  }
  return ledgerDraft({
    type: "points_withheld",
    pointsDelta: 0,
    memberId: input.memberId,
    actorMemberId: input.actorMemberId,
    completionId: input.completionId,
    assignmentId: input.assignmentId,
    choreId: input.choreId,
    reason,
    status: "withheld",
    evidencePath: input.evidencePath ?? null,
  });
}

export interface CompletionDecisionInput {
  kind: DecisionKind;
  points: number;
  reason?: string | null;
  alreadyAwarded: boolean;
  existingDecisionKind: DecisionKind | null;
  appealApproved: boolean;
  memberId: string;
  actorMemberId: string;
  completionId: string;
  assignmentId: string | null;
  choreId: string | null;
  evidencePath?: string | null;
}

/** One decision per completion, unless a parent approved an appeal of a withhold and is now awarding. */
export function decideCompletionPoints(input: CompletionDecisionInput): LedgerDraft {
  if (input.existingDecisionKind === "award" || input.alreadyAwarded) {
    throw new DomainError("Points were already awarded for this completion.");
  }
  if (input.existingDecisionKind === "withhold" && !input.appealApproved) {
    throw new DomainError("This completion already has a decision.");
  }
  if (input.existingDecisionKind === "withhold" && input.kind === "withhold") {
    throw new DomainError("This completion was already withheld.");
  }
  if (input.kind === "award") {
    return awardForCompletion(input);
  }
  return withholdForCompletion(input);
}

export function adjustMemberPoints(input: {
  memberId: string;
  actorMemberId: string;
  pointsDelta: number;
  reason: string | null | undefined;
  evidencePath?: string | null;
}): LedgerDraft {
  const reason = input.reason?.trim() ?? "";
  assertWholePoints(input.pointsDelta, "Adjustment");
  if (input.pointsDelta === 0) {
    throw new DomainError("An adjustment has to change the balance.");
  }
  if (input.pointsDelta < 0) {
    if (!reason) throw new DomainError("A point deduction requires a reason.");
    return ledgerDraft({
      type: "points_deducted",
      pointsDelta: input.pointsDelta,
      memberId: input.memberId,
      actorMemberId: input.actorMemberId,
      reason,
      status: "deducted",
      evidencePath: input.evidencePath ?? null,
    });
  }
  if (!reason) throw new DomainError("A point adjustment requires a reason.");
  return ledgerDraft({
    type: "points_adjusted",
    pointsDelta: input.pointsDelta,
    memberId: input.memberId,
    actorMemberId: input.actorMemberId,
    reason,
    status: "adjusted",
    evidencePath: input.evidencePath ?? null,
  });
}

export function awardForChallenge(input: {
  memberId: string;
  actorMemberId: string;
  challengeId: string;
  points: number;
  alreadyAwarded: boolean;
}): LedgerDraft {
  if (input.alreadyAwarded) {
    throw new DomainError("Points were already awarded for this challenge.");
  }
  assertWholePoints(input.points, "Challenge");
  if (input.points <= 0) {
    throw new DomainError("A challenge award has to be more than zero points.");
  }
  return ledgerDraft({
    type: "bonus_challenge_completed",
    pointsDelta: input.points,
    memberId: input.memberId,
    actorMemberId: input.actorMemberId,
    challengeId: input.challengeId,
    status: "completed",
  });
}

export function withholdForChallenge(input: {
  memberId: string;
  actorMemberId: string;
  challengeId: string;
  reason: string | null | undefined;
}): LedgerDraft {
  const reason = input.reason?.trim() ?? "";
  if (!reason) throw new DomainError("Withholding points requires a reason.");
  return ledgerDraft({
    type: "points_withheld",
    pointsDelta: 0,
    memberId: input.memberId,
    actorMemberId: input.actorMemberId,
    challengeId: input.challengeId,
    reason,
    status: "withheld",
  });
}
