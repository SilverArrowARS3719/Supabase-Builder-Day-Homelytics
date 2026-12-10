import type { AssignmentSource, ChoreStatus, Recurrence, Role } from "../contracts/types";
import { addDays, weekDates, weekEnd } from "./dates";
import { isEligible, type EligibilityMember } from "./rules";

export interface AllocationMember extends EligibilityMember {
  name: string;
  role: Role;
}

export interface AllocationChore {
  id: string;
  name: string;
  difficultyPoints: number;
  minAge: number | null;
  eligibleMemberIds: string[] | null;
  fixedMemberId: string | null;
  recurrence: Recurrence;
  status: ChoreStatus;
  undesirable: boolean;
}

export interface AllocationExisting {
  choreId: string;
  memberId: string;
  dueOn: string;
  source: AssignmentSource;
}

export interface AllocationOverride {
  choreId: string;
  dueOn: string;
  memberId: string;
}

export interface AllocationInput {
  members: AllocationMember[];
  chores: AllocationChore[];
  weekStart: string;
  existing: AllocationExisting[];
  history: AllocationExisting[];
  overrides?: AllocationOverride[];
}

export interface PlannedAssignment {
  choreId: string;
  memberId: string;
  dueOn: string;
  source: AssignmentSource;
  explanation: string;
}

export interface SkippedInstance {
  choreId: string;
  dueOn: string;
  reason: string;
}

export interface AllocationResult {
  assignments: PlannedAssignment[];
  skipped: SkippedInstance[];
}

function instanceDates(chore: AllocationChore, weekStart: string): string[] {
  if (chore.status !== "active") return [];
  const days = weekDates(weekStart);
  if (chore.recurrence.kind === "daily") return days;
  if (chore.recurrence.kind === "weekly") {
    const wanted = new Set<number>(chore.recurrence.days);
    return days.filter((date) => wanted.has(weekdayOf(date)));
  }
  const dueOn = chore.recurrence.dueOn;
  if (!dueOn) return [];
  const end = addDays(weekStart, 6);
  return dueOn >= weekStart && dueOn <= end ? [dueOn] : [];
}

function weekdayOf(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function keyOf(choreId: string, dueOn: string): string {
  return `${choreId}|${dueOn}`;
}

function lastDueOn(
  trail: AllocationExisting[],
  choreId: string,
  memberId: string,
  before: string,
): string | null {
  let latest: string | null = null;
  for (const row of trail) {
    if (row.choreId !== choreId || row.memberId !== memberId || row.dueOn >= before) continue;
    if (latest == null || row.dueOn > latest) latest = row.dueOn;
  }
  return latest;
}

/**
 * Effort is difficulty points already assigned this week, not a count of chores.
 * Undesirable chores add a full difficulty penalty for the person who did it most recently,
 * so the chore moves unless that person is still clearly carrying less work.
 * Other recurring chores rotate only when effort is tied.
 * The final tie-break is member id, so the same inputs always produce the same plan.
 */
export function allocateWeek(input: AllocationInput): AllocationResult {
  const end = weekEnd(input.weekStart);
  const choresById = new Map(input.chores.map((chore) => [chore.id, chore]));
  const membersById = new Map(input.members.map((member) => [member.id, member]));
  const workload = new Map<string, number>();

  for (const row of input.existing) {
    if (row.dueOn < input.weekStart || row.dueOn > end) continue;
    const difficulty = choresById.get(row.choreId)?.difficultyPoints ?? 0;
    workload.set(row.memberId, (workload.get(row.memberId) ?? 0) + difficulty);
  }

  const taken = new Set(input.existing.map((row) => keyOf(row.choreId, row.dueOn)));
  const trail: AllocationExisting[] = [...input.history, ...input.existing];
  const overrides = new Map((input.overrides ?? []).map((row) => [keyOf(row.choreId, row.dueOn), row]));

  const instances: { chore: AllocationChore; dueOn: string }[] = [];
  for (const chore of input.chores) {
    for (const dueOn of instanceDates(chore, input.weekStart)) {
      instances.push({ chore, dueOn });
    }
  }
  instances.sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.chore.id.localeCompare(b.chore.id));

  const assignments: PlannedAssignment[] = [];
  const skipped: SkippedInstance[] = [];

  const remember = (planned: PlannedAssignment, difficulty: number) => {
    assignments.push(planned);
    taken.add(keyOf(planned.choreId, planned.dueOn));
    workload.set(planned.memberId, (workload.get(planned.memberId) ?? 0) + difficulty);
    trail.push(planned);
  };

  for (const { chore, dueOn } of instances) {
    if (taken.has(keyOf(chore.id, dueOn))) continue;

    const override = overrides.get(keyOf(chore.id, dueOn));
    if (override) {
      const member = membersById.get(override.memberId);
      if (!member || !isEligible(chore, member)) {
        skipped.push({
          choreId: chore.id,
          dueOn,
          reason: "Skipped. The parent override is not eligible for this chore.",
        });
        continue;
      }
      remember(
        {
          choreId: chore.id,
          memberId: member.id,
          dueOn,
          source: "override",
          explanation: `Kept the parent override for ${member.name}.`,
        },
        chore.difficultyPoints,
      );
      continue;
    }

    if (chore.fixedMemberId) {
      const member = membersById.get(chore.fixedMemberId);
      if (!member || !isEligible(chore, member)) {
        skipped.push({
          choreId: chore.id,
          dueOn,
          reason: "Skipped. The fixed member is not eligible for this chore.",
        });
        continue;
      }
      remember(
        {
          choreId: chore.id,
          memberId: member.id,
          dueOn,
          source: "fixed",
          explanation: `Kept the parent-fixed assignment for ${member.name}.`,
        },
        chore.difficultyPoints,
      );
      continue;
    }

    const eligible = input.members.filter((member) => isEligible(chore, member));
    if (eligible.length === 0) {
      skipped.push({
        choreId: chore.id,
        dueOn,
        reason: `Skipped. No eligible member for this chore on ${dueOn}.`,
      });
      continue;
    }

    const recentDates = eligible.map((member) => ({
      member,
      last: lastDueOn(trail, chore.id, member.id, dueOn),
    }));
    const latest = recentDates.reduce<string | null>((max, row) => {
      if (row.last == null) return max;
      if (max == null || row.last > max) return row.last;
      return max;
    }, null);

    const ranked = eligible
      .map((member) => {
        const effort = workload.get(member.id) ?? 0;
        const last = lastDueOn(trail, chore.id, member.id, dueOn);
        const didMostRecently = latest != null && last === latest;
        const penalty = didMostRecently ? (chore.undesirable ? chore.difficultyPoints : 0.5) : 0;
        return { member, effort, score: effort + penalty, didMostRecently };
      })
      .sort((a, b) => a.score - b.score || a.member.id.localeCompare(b.member.id));

    const winner = ranked[0];
    if (!winner) {
      skipped.push({
        choreId: chore.id,
        dueOn,
        reason: `Skipped. No eligible member for this chore on ${dueOn}.`,
      });
      continue;
    }
    const tiedOnEffort = ranked.filter((row) => row.effort === winner.effort).length > 1;
    const rotated = winner.didMostRecently === false && ranked.some((row) => row.didMostRecently);
    remember(
      {
        choreId: chore.id,
        memberId: winner.member.id,
        dueOn,
        source: "allocated",
        explanation: explain(winner.member.name, winner.effort, chore.undesirable, rotated, tiedOnEffort && !rotated),
      },
      chore.difficultyPoints,
    );
  }

  return { assignments, skipped };
}

function explain(
  name: string,
  effort: number,
  undesirable: boolean,
  rotated: boolean,
  tied: boolean,
): string {
  if (undesirable && rotated) {
    return `Assigned to ${name}. This undesirable chore rotates off the person who did it most recently. ${name}'s assigned effort this week is ${effort} points.`;
  }
  if (tied) {
    return `Assigned to ${name}. Eligible members were tied on assigned effort (${effort} points), so the result follows a stable member order.`;
  }
  return `Assigned to ${name}. Their assigned effort this week is ${effort} points, the lowest among eligible members.`;
}
