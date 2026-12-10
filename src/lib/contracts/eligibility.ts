import type { Chore, Member } from "./types";

/**
 * The single documented eligibility rule (AGENTS.md section 5 & 12):
 *  1. blockedMemberIds always wins  -> never eligible
 *  2. allowedMemberIds              -> eligible (parent override below the age hint)
 *  3. otherwise                     -> age >= suggestedMinAge (no minimum = eligible)
 * Age is a hint, never a complete assessment of capability.
 *
 * Cursor's allocation engine (src/lib/domain) must apply the same rule; this
 * helper exists so the UI can label eligibility consistently.
 */
export function isEligible(chore: Pick<Chore, "eligibility">, member: Member): boolean {
  if (member.role !== "child") return true;
  const { blockedMemberIds, allowedMemberIds, suggestedMinAge } = chore.eligibility;
  if (blockedMemberIds.includes(member.id)) return false;
  if (allowedMemberIds.includes(member.id)) return true;
  if (suggestedMinAge == null) return true;
  return (member.age ?? 0) >= suggestedMinAge;
}

/** Short explanation for UI chips ("Parent-approved", "Age 8+", "Not eligible"). */
export function eligibilityLabel(chore: Pick<Chore, "eligibility">, member: Member): string {
  const { blockedMemberIds, allowedMemberIds, suggestedMinAge } = chore.eligibility;
  if (blockedMemberIds.includes(member.id)) return "Parent marked not suitable";
  if (allowedMemberIds.includes(member.id)) return "Parent-approved";
  if (suggestedMinAge == null) return "Open to everyone";
  return (member.age ?? 0) >= suggestedMinAge
    ? `Suggested age ${suggestedMinAge}+`
    : `Below suggested age ${suggestedMinAge}+`;
}
