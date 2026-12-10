import type { HouseholdRules, OverduePolicy, Role } from "../contracts/types";
import { DomainError } from "./errors";

const OVERDUE_POLICIES: OverduePolicy[] = ["leave", "rollover", "reassign"];

export interface EligibilityChore {
  minAge: number | null;
  eligibleMemberIds: string[] | null;
}

export interface EligibilityMember {
  id: string;
  role: Role;
  age: number | null;
}

/**
 * Age is a parent setting, not a full judgment of what a child can do.
 * A chore with an allow-list or a minimum age is never given to someone outside it.
 */
export function isEligible(chore: EligibilityChore, member: EligibilityMember): boolean {
  if (member.role !== "child") return false;
  if (chore.minAge != null && (member.age == null || member.age < chore.minAge)) return false;
  if (chore.eligibleMemberIds != null && !chore.eligibleMemberIds.includes(member.id)) return false;
  return true;
}

export function assertParent(role: Role, action: string): void {
  if (role !== "parent") {
    throw new DomainError(`A parent has to ${action}.`);
  }
}

export function assertChild(role: Role, action: string): void {
  if (role !== "child") {
    throw new DomainError(`A child ${action}.`);
  }
}

export function assertHouseholdRulesShape(rules: Pick<HouseholdRules, "overduePolicy">): void {
  if (!OVERDUE_POLICIES.includes(rules.overduePolicy)) {
    throw new DomainError("Overdue policy is not recognized.");
  }
}

export function assertCanUpdateRules(role: Role): void {
  assertParent(role, "update household rules");
}

export function assertCanRequestReward(rules: HouseholdRules, role: Role): void {
  assertChild(role, "requests a custom reward");
  if (!rules.childrenCanRequestCustomRewards) {
    throw new DomainError("Custom reward requests are turned off for this household.");
  }
}

export function assertCanRequestExtra(rules: HouseholdRules, role: Role): void {
  assertChild(role, "requests an extra chore");
  if (!rules.childrenCanRequestExtraChores) {
    throw new DomainError("Extra chore requests are turned off for this household.");
  }
}

export function assertMemberProfile(input: { role: Role; age: number | null; name: string }): void {
  if (!input.name.trim()) {
    throw new DomainError("A profile needs a name.");
  }
  if (input.role === "child") {
    if (input.age == null || !Number.isInteger(input.age) || input.age < 0 || input.age > 120) {
      throw new DomainError("A child profile needs an age.");
    }
  } else if (input.age != null && (!Number.isInteger(input.age) || input.age < 0 || input.age > 120)) {
    throw new DomainError("Age has to be a whole number.");
  }
}

export function assertWholePoints(value: number, label: string): void {
  if (!Number.isInteger(value)) {
    throw new DomainError(`${label} has to be a whole number of points.`);
  }
}
