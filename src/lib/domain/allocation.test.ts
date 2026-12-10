import { describe, expect, it } from "vitest";
import { allocateWeek, type AllocationChore, type AllocationMember } from "./allocation";

const WEEK = "2026-12-07";

const maya: AllocationMember = { id: "maya", name: "Maya", role: "child", age: 8 };
const jordan: AllocationMember = { id: "jordan", name: "Jordan", role: "child", age: 12 };
const sam: AllocationMember = { id: "sam", name: "Sam", role: "child", age: 15 };
const avery: AllocationMember = { id: "avery", name: "Avery", role: "parent", age: null };

function chore(partial: Partial<AllocationChore> & Pick<AllocationChore, "id" | "difficultyPoints">): AllocationChore {
  return {
    name: partial.id,
    minAge: null,
    eligibleMemberIds: null,
    fixedMemberId: null,
    recurrence: { kind: "weekly", days: [1] },
    status: "active",
    undesirable: false,
    ...partial,
  };
}

describe("allocateWeek", () => {
  it("skips a child the chore marks ineligible", () => {
    const result = allocateWeek({
      members: [maya, jordan, sam],
      chores: [chore({ id: "lawn", difficultyPoints: 8, minAge: 14, name: "Mow the lawn" })],
      weekStart: WEEK,
      existing: [],
      history: [],
    });
    expect(result.assignments).toEqual([
      expect.objectContaining({ choreId: "lawn", memberId: "sam", dueOn: WEEK }),
    ]);
    expect(result.assignments.map((row) => row.memberId)).not.toContain("maya");
    expect(result.assignments.map((row) => row.memberId)).not.toContain("jordan");
  });

  it("keeps a parent-fixed chore on that child", () => {
    const result = allocateWeek({
      members: [maya, jordan],
      chores: [chore({ id: "trash", difficultyPoints: 4, fixedMemberId: "jordan", name: "Trash" })],
      weekStart: WEEK,
      existing: [],
      history: [],
    });
    expect(result.assignments).toEqual([
      expect.objectContaining({
        memberId: "jordan",
        source: "fixed",
        explanation: "Kept the parent-fixed assignment for Jordan.",
      }),
    ]);
  });

  it("does not assign a fixed chore when that child is ineligible", () => {
    const result = allocateWeek({
      members: [maya, sam],
      chores: [chore({ id: "lawn", difficultyPoints: 8, minAge: 14, fixedMemberId: "maya" })],
      weekStart: WEEK,
      existing: [],
      history: [],
    });
    expect(result.assignments).toEqual([]);
    expect(result.skipped[0]?.reason).toMatch(/fixed member is not eligible/);
  });

  it("gives the next chore to the child with the lowest assigned effort", () => {
    const result = allocateWeek({
      members: [maya, jordan],
      chores: [
        chore({ id: "beds", difficultyPoints: 2, status: "paused" }),
        chore({ id: "yard", difficultyPoints: 10, status: "paused" }),
        chore({ id: "dishes", difficultyPoints: 5 }),
      ],
      weekStart: WEEK,
      existing: [
        { choreId: "beds", memberId: "maya", dueOn: "2026-12-08", source: "allocated" },
        { choreId: "yard", memberId: "jordan", dueOn: "2026-12-08", source: "allocated" },
      ],
      history: [],
    });
    const dishes = result.assignments.find((row) => row.choreId === "dishes");
    expect(dishes?.memberId).toBe("maya");
    expect(dishes?.explanation).toMatch(/lowest among eligible/);
  });

  it("breaks an effort tie by member id", () => {
    const a: AllocationMember = { id: "a", name: "A", role: "child", age: 10 };
    const b: AllocationMember = { id: "b", name: "B", role: "child", age: 10 };
    const result = allocateWeek({
      members: [b, a],
      chores: [chore({ id: "sweep", difficultyPoints: 3 })],
      weekStart: WEEK,
      existing: [],
      history: [],
    });
    expect(result.assignments[0]).toMatchObject({ memberId: "a" });
    expect(result.assignments[0]?.explanation).toMatch(/stable member order/);
  });

  it("does not create a second instance for the same chore and day", () => {
    const input = {
      members: [maya, jordan],
      chores: [chore({ id: "beds", difficultyPoints: 2, recurrence: { kind: "daily" as const } })],
      weekStart: WEEK,
      history: [],
    };
    const first = allocateWeek({ ...input, existing: [] });
    expect(first.assignments).toHaveLength(7);
    const second = allocateWeek({
      ...input,
      existing: first.assignments.map((row) => ({ ...row })),
    });
    expect(second.assignments).toEqual([]);
  });

  it("rotates an undesirable chore off the person who did it most recently", () => {
    const result = allocateWeek({
      members: [maya, jordan],
      chores: [chore({ id: "dishes", difficultyPoints: 5, undesirable: true, recurrence: { kind: "weekly", days: [1] } })],
      weekStart: WEEK,
      existing: [],
      history: [{ choreId: "dishes", memberId: "maya", dueOn: "2026-11-30", source: "allocated" }],
    });
    expect(result.assignments[0]?.memberId).toBe("jordan");
    expect(result.assignments[0]?.explanation).toMatch(/undesirable/);
  });

  it("rotates a recurring chore when effort is tied", () => {
    const result = allocateWeek({
      members: [maya, jordan],
      chores: [chore({ id: "beds", difficultyPoints: 2 })],
      weekStart: WEEK,
      existing: [],
      history: [{ choreId: "beds", memberId: "jordan", dueOn: "2026-11-30", source: "allocated" }],
    });
    expect(result.assignments[0]?.memberId).toBe("maya");
  });

  it("never assigns a parent", () => {
    const result = allocateWeek({
      members: [avery, maya],
      chores: [chore({ id: "beds", difficultyPoints: 2 })],
      weekStart: WEEK,
      existing: [],
      history: [],
    });
    expect(result.assignments.map((row) => row.memberId)).toEqual(["maya"]);
  });
});
