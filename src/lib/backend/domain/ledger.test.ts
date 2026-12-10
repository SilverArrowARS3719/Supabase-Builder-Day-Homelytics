import { describe, expect, it } from "vitest";
import {
  adjustMemberPoints,
  awardForCompletion,
  balanceOf,
  decideCompletionPoints,
  withholdForCompletion,
} from "./ledger";
import { DomainError } from "./errors";

const base = {
  memberId: "maya",
  actorMemberId: "avery",
  completionId: "completion-1",
  assignmentId: "assignment-1",
  choreId: "dishes",
};

describe("ledger", () => {
  it("derives the balance from the events", () => {
    const award = awardForCompletion({ ...base, points: 5, alreadyAwarded: false });
    const withhold = withholdForCompletion({
      ...base,
      completionId: "completion-2",
      reason: "The sink still had plates.",
      alreadyAwarded: false,
    });
    const deduct = adjustMemberPoints({
      memberId: "maya",
      actorMemberId: "avery",
      pointsDelta: -2,
      reason: "Points were entered on the wrong chore.",
    });
    expect(balanceOf([award, withhold, deduct], "maya")).toBe(3);
    expect(withhold.pointsDelta).toBe(0);
    expect(withhold.type).toBe("points_withheld");
  });

  it("rejects a second award for the same completion", () => {
    expect(() => awardForCompletion({ ...base, points: 5, alreadyAwarded: true })).toThrow(DomainError);
    expect(() =>
      decideCompletionPoints({
        ...base,
        kind: "award",
        points: 5,
        alreadyAwarded: true,
        existingDecisionKind: "award",
        appealApproved: false,
      }),
    ).toThrow(/already awarded/);
  });

  it("rejects a withhold without a reason", () => {
    expect(() => withholdForCompletion({ ...base, reason: "  ", alreadyAwarded: false })).toThrow(
      /requires a reason/,
    );
  });

  it("rejects a deduction without a reason", () => {
    expect(() =>
      adjustMemberPoints({ memberId: "maya", actorMemberId: "avery", pointsDelta: -4, reason: "" }),
    ).toThrow(/deduction requires a reason/);
  });

  it("allows an award after an approved appeal of a withhold", () => {
    const event = decideCompletionPoints({
      ...base,
      kind: "award",
      points: 5,
      alreadyAwarded: false,
      existingDecisionKind: "withhold",
      appealApproved: true,
    });
    expect(event).toMatchObject({ type: "points_awarded", pointsDelta: 5 });
  });
});
