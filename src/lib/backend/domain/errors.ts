/** A rule the household already agreed on was broken. Safe to show to a parent or child. */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}
