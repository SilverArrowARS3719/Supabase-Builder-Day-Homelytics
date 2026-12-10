import type { ExtraChoreRequestStatus, Role } from "../contracts/types";
import { DomainError } from "./errors";
import { isEligible, type EligibilityChore, type EligibilityMember, assertParent } from "./rules";

export function assertExtraNote(note: string): string {
  const trimmed = note.trim();
  if (!trimmed) throw new DomainError("An extra chore request needs a short note.");
  return trimmed;
}

export function decideExtraChore(input: {
  actorRole: Role;
  status: ExtraChoreRequestStatus;
  action: "approve" | "reject" | "assign";
  reason?: string | null;
  chore?: (EligibilityChore & { id: string; fixedMemberId: string | null }) | null;
  member?: EligibilityMember | null;
}): { status: ExtraChoreRequestStatus; choreId: string | null; rejectionReason: string | null } {
  assertParent(input.actorRole, "decide an extra chore request");
  const open = input.status === "pending" || (input.status === "approved" && input.action === "assign");
  if (!open) throw new DomainError("This extra chore request is already decided.");

  if (input.action === "reject") {
    if (input.status !== "pending") {
      throw new DomainError("This extra chore request is already decided.");
    }
    const reason = input.reason?.trim() ?? "";
    if (!reason) throw new DomainError("Rejecting an extra chore request requires a reason.");
    return { status: "rejected", choreId: null, rejectionReason: reason };
  }

  if (input.action === "approve" && !input.chore) {
    return { status: "approved", choreId: null, rejectionReason: null };
  }

  if (!input.chore || !input.member) {
    throw new DomainError("Assigning an extra chore needs an eligible chore.");
  }
  if (input.chore.fixedMemberId && input.chore.fixedMemberId !== input.member.id) {
    throw new DomainError("That chore is fixed to another person.");
  }
  if (!isEligible(input.chore, input.member)) {
    throw new DomainError("That chore is not eligible for this child.");
  }
  return { status: "approved", choreId: input.chore.id, rejectionReason: null };
}
