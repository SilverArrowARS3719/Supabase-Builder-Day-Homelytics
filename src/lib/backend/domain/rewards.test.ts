import { describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import { balanceOf } from "./ledger";
import {
  changeRewardTarget,
  decideRewardRequest,
  requestRedemption,
  rewardProgress,
  transitionRedemption,
} from "./rewards";

describe("rewards", () => {
  it("lets a parent set a target and rejects a child who tries to change it", () => {
    const accepted = decideRewardRequest({
      actorRole: "parent",
      status: "pending",
      accept: true,
      targetPoints: 250,
      currentTarget: null,
    });
    expect(accepted).toMatchObject({ status: "accepted", targetPoints: 250 });
    expect(() => changeRewardTarget("child", 250, 20)).toThrow(/child cannot change a reward target/);
    expect(() => changeRewardTarget("parent", 250, 300)).toThrow(/cannot be changed/);
  });

  it("requires a reason to reject a request", () => {
    expect(() =>
      decideRewardRequest({
        actorRole: "parent",
        status: "pending",
        accept: false,
        currentTarget: null,
        rejectionReason: " ",
      }),
    ).toThrow(DomainError);
  });

  it("shows progress from the balance and the parent target", () => {
    expect(rewardProgress(100, 250)).toEqual({ target: 250, current: 100, remaining: 150, ready: false });
  });

  it("deducts points once when a redemption is approved and then fulfilled", () => {
    const requested = requestRedemption({
      actorRole: "child",
      accepted: true,
      targetPoints: 250,
      balance: 300,
      reservedPoints: 0,
      hasActiveRedemption: false,
    });
    const approved = transitionRedemption({
      actorRole: "parent",
      status: "requested",
      action: "approve",
      pointsCost: requested.pointsCost,
      alreadyDeducted: false,
    });
    const fulfilled = transitionRedemption({
      actorRole: "parent",
      status: "approved",
      action: "fulfill",
      pointsCost: requested.pointsCost,
      alreadyDeducted: true,
    });
    const again = transitionRedemption({
      actorRole: "parent",
      status: "requested",
      action: "approve",
      pointsCost: requested.pointsCost,
      alreadyDeducted: true,
    });
    expect(again.ledger).toBeNull();
    const events = [approved.ledger, fulfilled.ledger].filter((row) => row != null);
    expect(balanceOf(events.map((row) => ({ memberId: "maya", pointsDelta: row.pointsDelta })), "maya")).toBe(-250);
    expect(fulfilled.status).toBe("fulfilled");
  });

  it("writes one reversing entry when an approved redemption is cancelled", () => {
    const cancelled = transitionRedemption({
      actorRole: "parent",
      status: "approved",
      action: "cancel",
      pointsCost: 40,
      alreadyDeducted: true,
      reason: "Plans changed",
    });
    expect(cancelled.ledger).toMatchObject({ type: "redemption_cancelled", pointsDelta: 40 });
  });

  it("blocks a second redemption of the same reward", () => {
    expect(() =>
      requestRedemption({
        actorRole: "child",
        accepted: true,
        targetPoints: 20,
        balance: 100,
        reservedPoints: 0,
        hasActiveRedemption: true,
      }),
    ).toThrow(/already has a redemption/);
  });
});
