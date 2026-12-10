import { describe, expect, it } from "vitest";
import { summarizeFairness } from "./fairness";

const WEEK = "2026-12-07";

describe("summarizeFairness", () => {
  it("separates assigned effort from completed effort", () => {
    const summary = summarizeFairness({
      weekStart: WEEK,
      members: [
        { id: "avery", name: "Avery", role: "parent" },
        { id: "maya", name: "Maya", role: "child" },
        { id: "jordan", name: "Jordan", role: "child" },
      ],
      rows: [
        { memberId: "maya", dueOn: WEEK, difficultyPoints: 4, completed: true },
        { memberId: "jordan", dueOn: WEEK, difficultyPoints: 12, completed: false },
      ],
    });
    expect(summary.members.map((member) => member.memberId)).toEqual(["jordan", "maya"]);
    expect(summary.members.find((member) => member.memberId === "maya")).toMatchObject({
      assignedEffort: 4,
      completedEffort: 4,
    });
    expect(summary.members.find((member) => member.memberId === "jordan")).toMatchObject({
      assignedEffort: 12,
      completedEffort: 0,
    });
    expect(summary.suggestion).toMatch(/runs from 4 to 12 points/);
    expect(summary.suggestion?.toLowerCase()).not.toMatch(/worst|last place|behind/);
  });

  it("stays quiet when the week is balanced", () => {
    const summary = summarizeFairness({
      weekStart: WEEK,
      members: [
        { id: "maya", name: "Maya", role: "child" },
        { id: "jordan", name: "Jordan", role: "child" },
      ],
      rows: [
        { memberId: "maya", dueOn: WEEK, difficultyPoints: 5, completed: true },
        { memberId: "jordan", dueOn: WEEK, difficultyPoints: 6, completed: true },
      ],
    });
    expect(summary.suggestion).toBeNull();
  });
});
