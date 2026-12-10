import { describe, expect, it } from "vitest";
import { decideExtraChore } from "./extra-chores";
import { assertCanRequestExtra } from "./rules";
import type { HouseholdRules } from "../contracts/types";

const rules = (allowed: boolean): HouseholdRules => ({
  householdId: "home",
  completionRequiresApproval: true,
  childrenCanRequestExtraChores: allowed,
  childrenCanRequestCustomRewards: true,
  bonusChallengesEnabled: true,
  overduePolicy: "leave",
  updatedAt: "2026-12-10T00:00:00.000Z",
});

const maya = { id: "maya", role: "child" as const, age: 8 };

describe("extra chores", () => {
  it("blocks a request when household rules turn extra chores off", () => {
    expect(() => assertCanRequestExtra(rules(false), "child")).toThrow(/turned off/);
  });

  it("does not assign a chore the child is ineligible for", () => {
    expect(() =>
      decideExtraChore({
        actorRole: "parent",
        status: "pending",
        action: "assign",
        member: maya,
        chore: { id: "lawn", minAge: 14, eligibleMemberIds: null, fixedMemberId: null },
      }),
    ).toThrow(/not eligible/);
  });

  it("assigns an eligible chore to the child who asked", () => {
    const result = decideExtraChore({
      actorRole: "parent",
      status: "pending",
      action: "assign",
      member: maya,
      chore: { id: "beds", minAge: 6, eligibleMemberIds: null, fixedMemberId: null },
    });
    expect(result).toEqual({ status: "approved", choreId: "beds", rejectionReason: null });
  });
});
