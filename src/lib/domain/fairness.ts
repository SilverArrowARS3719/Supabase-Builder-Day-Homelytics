import type { FairnessSummary, Role } from "../contracts/types";
import { weekEnd } from "./dates";

export interface FairnessRow {
  memberId: string;
  dueOn: string;
  difficultyPoints: number;
  completed: boolean;
}

const UNEVEN_GAP = 5;

/**
 * Assigned effort and completed effort, side by side.
 * The suggestion describes the gap. It does not rank children.
 */
export function summarizeFairness(input: {
  weekStart: string;
  members: { id: string; name: string; role: Role }[];
  rows: FairnessRow[];
}): FairnessSummary {
  const end = weekEnd(input.weekStart);
  const inWeek = input.rows.filter((row) => row.dueOn >= input.weekStart && row.dueOn <= end);
  const children = input.members.filter((member) => member.role === "child");

  const members = children
    .map((member) => {
      const mine = inWeek.filter((row) => row.memberId === member.id);
      return {
        memberId: member.id,
        memberName: member.name,
        assignedEffort: mine.reduce((sum, row) => sum + row.difficultyPoints, 0),
        completedEffort: mine
          .filter((row) => row.completed)
          .reduce((sum, row) => sum + row.difficultyPoints, 0),
        assignmentCount: mine.length,
      };
    })
    .sort((a, b) => a.memberId.localeCompare(b.memberId));

  let suggestion: string | null = null;
  if (members.length >= 2) {
    const efforts = members.map((member) => member.assignedEffort);
    const lowest = Math.min(...efforts);
    const highest = Math.max(...efforts);
    if (highest - lowest >= UNEVEN_GAP) {
      suggestion = `Assigned effort this week runs from ${lowest} to ${highest} points. A parent can move a chore if that fits the household.`;
    }
  }

  return { weekStart: input.weekStart, members, suggestion };
}
