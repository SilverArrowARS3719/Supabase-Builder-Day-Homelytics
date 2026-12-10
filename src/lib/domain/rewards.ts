import type { LedgerEventType, RedemptionAction, RedemptionStatus, RewardRequestStatus, Role } from "../contracts/types";
import { DomainError } from "./errors";
import { assertWholePoints, assertChild, assertParent } from "./rules";

export function assertChildCannotChangeTarget(role: Role): void {
  if (role !== "parent") {
    throw new DomainError("A child cannot change a reward target.");
  }
}

export function decideRewardRequest(input: {
  actorRole: Role;
  status: RewardRequestStatus;
  accept: boolean;
  targetPoints?: number | null;
  rejectionReason?: string | null;
  currentTarget: number | null;
}): { status: RewardRequestStatus; targetPoints: number | null; rejectionReason: string | null } {
  assertParent(input.actorRole, "decide a reward request");
  if (input.status !== "pending") {
    throw new DomainError("This reward request is already decided.");
  }
  if (input.accept) {
    assertChildCannotChangeTarget(input.actorRole);
    if (input.currentTarget != null) {
      throw new DomainError("Reward targets cannot be changed after a parent sets them.");
    }
    if (input.targetPoints == null) {
      throw new DomainError("An accepted reward needs a point target.");
    }
    assertWholePoints(input.targetPoints, "Reward target");
    if (input.targetPoints <= 0) {
      throw new DomainError("An accepted reward needs a point target.");
    }
    return { status: "accepted", targetPoints: input.targetPoints, rejectionReason: null };
  }
  const reason = input.rejectionReason?.trim() ?? "";
  if (!reason) throw new DomainError("Rejecting a reward request requires a reason.");
  return { status: "rejected", targetPoints: null, rejectionReason: reason };
}

/** Targets are set once, by a parent, when the request is accepted. */
export function changeRewardTarget(role: Role, current: number | null, next: number): number {
  assertChildCannotChangeTarget(role);
  assertWholePoints(next, "Reward target");
  if (next <= 0) throw new DomainError("An accepted reward needs a point target.");
  if (current != null && current !== next) {
    throw new DomainError("Reward targets cannot be changed after a parent sets them.");
  }
  return next;
}

export function rewardProgress(balance: number, target: number): {
  target: number;
  current: number;
  remaining: number;
  ready: boolean;
} {
  const current = Math.max(0, balance);
  const remaining = Math.max(0, target - current);
  return { target, current, remaining, ready: current >= target };
}

export function requestRedemption(input: {
  actorRole: Role;
  accepted: boolean;
  targetPoints: number | null;
  balance: number;
  reservedPoints: number;
  hasActiveRedemption: boolean;
}): { pointsCost: number } {
  assertChild(input.actorRole, "requests a redemption");
  if (!input.accepted || input.targetPoints == null || input.targetPoints <= 0) {
    throw new DomainError("This reward is not an accepted target yet.");
  }
  if (input.hasActiveRedemption) {
    throw new DomainError("This reward already has a redemption.");
  }
  const available = input.balance - input.reservedPoints;
  if (available < input.targetPoints) {
    throw new DomainError("There are not enough points for this reward yet.");
  }
  return { pointsCost: input.targetPoints };
}

export interface RedemptionLedgerEffect {
  type: LedgerEventType;
  pointsDelta: number;
  reason: string | null;
}

export interface RedemptionTransition {
  status: RedemptionStatus;
  ledger: RedemptionLedgerEffect | null;
}

/**
 * requested → approved → fulfilled, or rejected / cancelled.
 * Points are deducted once, when a parent approves. Fulfillment does not deduct again.
 * Cancelling an approved redemption writes one reversing entry.
 */
export function transitionRedemption(input: {
  actorRole: Role;
  status: RedemptionStatus;
  action: RedemptionAction;
  pointsCost: number;
  alreadyDeducted: boolean;
  reason?: string | null;
}): RedemptionTransition {
  const reason = input.reason?.trim() || null;
  if (input.action === "approve") {
    assertParent(input.actorRole, "approve a redemption");
    if (input.status !== "requested") {
      throw new DomainError("Only a requested redemption can be approved.");
    }
    return {
      status: "approved",
      ledger: input.alreadyDeducted
        ? null
        : { type: "redemption_approved", pointsDelta: -input.pointsCost, reason: null },
    };
  }
  if (input.action === "fulfill") {
    assertParent(input.actorRole, "fulfill a redemption");
    if (input.status !== "approved") {
      throw new DomainError("Only an approved redemption can be fulfilled.");
    }
    return {
      status: "fulfilled",
      ledger: { type: "redemption_fulfilled", pointsDelta: 0, reason: null },
    };
  }
  if (input.action === "reject") {
    assertParent(input.actorRole, "reject a redemption");
    if (input.status !== "requested") {
      throw new DomainError("Only a requested redemption can be rejected.");
    }
    if (!reason) throw new DomainError("Rejecting a redemption requires a reason.");
    return { status: "rejected", ledger: { type: "redemption_rejected", pointsDelta: 0, reason } };
  }
  if (input.status === "requested") {
    return { status: "cancelled", ledger: { type: "redemption_cancelled", pointsDelta: 0, reason } };
  }
  if (input.status === "approved") {
    assertParent(input.actorRole, "cancel an approved redemption");
    return {
      status: "cancelled",
      ledger: {
        type: "redemption_cancelled",
        pointsDelta: input.alreadyDeducted ? input.pointsCost : 0,
        reason: reason ?? "Redemption cancelled",
      },
    };
  }
  throw new DomainError("This redemption can no longer be changed.");
}
