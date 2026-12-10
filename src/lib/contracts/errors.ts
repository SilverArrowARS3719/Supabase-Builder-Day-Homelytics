/**
 * Domain errors every HomelyticsRepository implementation should throw, so the
 * UI can show a specific, kind message instead of a generic failure.
 * (Contract introduced by Claude / work/claude; Cursor may extend via PR to main.)
 */
export type ErrorCode =
  | "VALIDATION" // bad / missing input
  | "REASON_REQUIRED" // withhold / deduct / reject needs a reason
  | "DUPLICATE_AWARD" // a completion already has an award
  | "NOT_ELIGIBLE" // chore marked ineligible for that member
  | "FORBIDDEN" // role not allowed (enforced server-side in production)
  | "NOT_FOUND"
  | "INVALID_STATE" // e.g. redeeming an already fulfilled redemption
  | "INSUFFICIENT_POINTS"
  | "TARGET_LOCKED" // child tried to change a parent-set target
  | "RULE_DISABLED"; // household rules turned this feature off

export class HomelyticsError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "HomelyticsError";
    this.code = code;
  }
}

export function isHomelyticsError(e: unknown): e is HomelyticsError {
  return e instanceof HomelyticsError;
}
