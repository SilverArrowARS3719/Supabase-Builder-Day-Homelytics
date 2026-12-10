import { DomainError } from "./errors";

export const EVIDENCE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"] as const;

export const EVIDENCE_MAX_BYTES = 5 * 1024 * 1024;

export function assertEvidenceAllowed(contentType: string, sizeBytes: number): void {
  if (!EVIDENCE_MIME_TYPES.includes(contentType as (typeof EVIDENCE_MIME_TYPES)[number])) {
    throw new DomainError("Evidence must be a JPEG, PNG, WEBP, or HEIC image.");
  }
  if (!Number.isInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > EVIDENCE_MAX_BYTES) {
    throw new DomainError("Evidence must be between 1 byte and 5 MB.");
  }
}

/** Evidence stays a private storage path. Public http(s) URLs are rejected. */
export function assertPrivateEvidencePath(path: string | null | undefined, required: boolean): void {
  if (!path?.trim()) {
    if (required) {
      throw new DomainError("This chore needs a photo before it can be submitted.");
    }
    return;
  }
  if (/^https?:\/\//i.test(path.trim())) {
    throw new DomainError("Evidence has to stay in private storage.");
  }
}
