import type { AppealStatus, Role } from "../contracts/types";
import { DomainError } from "./errors";
import { assertChild, assertParent } from "./rules";

export function submitAppeal(input: {
  actorRole: Role;
  actorId: string;
  completionMemberId: string;
  message: string;
  pendingExists: boolean;
}): string {
  assertChild(input.actorRole, "submits an appeal");
  if (input.actorId !== input.completionMemberId) {
    throw new DomainError("An appeal has to come from the child who did the chore.");
  }
  const message = input.message.trim();
  if (!message) throw new DomainError("An appeal needs a short note.");
  if (input.pendingExists) throw new DomainError("This decision already has an open appeal.");
  return message;
}

export function resolveAppeal(input: {
  actorRole: Role;
  status: AppealStatus;
  resolution: Exclude<AppealStatus, "pending">;
  note?: string | null;
}): { status: Exclude<AppealStatus, "pending">; note: string | null } {
  assertParent(input.actorRole, "resolve an appeal");
  if (input.status !== "pending") throw new DomainError("This appeal is already resolved.");
  const note = input.note?.trim() || null;
  if (input.resolution === "maintained" && !note) {
    throw new DomainError("Keeping the decision requires an explanation.");
  }
  return { status: input.resolution, note };
}
