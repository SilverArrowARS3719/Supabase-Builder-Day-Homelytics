import type { Recurrence } from "../contracts/types";
import { DomainError } from "./errors";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function assertIsoDate(value: string, label: string): void {
  if (!ISO_DATE.test(value)) {
    throw new DomainError(`${label} has to be a YYYY-MM-DD date.`);
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new DomainError(`${label} is not a real calendar date.`);
  }
}

export function weekday(isoDate: string): number {
  assertIsoDate(isoDate, "Date");
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function addDays(isoDate: string, days: number): string {
  assertIsoDate(isoDate, "Date");
  const [year, month, day] = isoDate.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function assertMonday(isoDate: string): void {
  assertIsoDate(isoDate, "Week start");
  if (weekday(isoDate) !== 1) {
    throw new DomainError("Week start has to be a Monday.");
  }
}

export function weekDates(weekStart: string): string[] {
  assertMonday(weekStart);
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

export function weekEnd(weekStart: string): string {
  return addDays(weekStart, 6);
}

export function assertRecurrence(recurrence: Recurrence): void {
  if (recurrence.kind === "weekly") {
    if (recurrence.days.length === 0) {
      throw new DomainError("A weekly chore needs at least one day.");
    }
    if (recurrence.days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
      throw new DomainError("Weekly days have to be between 0 (Sunday) and 6 (Saturday).");
    }
  }
  if (recurrence.kind === "none" && recurrence.dueOn) {
    assertIsoDate(recurrence.dueOn, "Due date");
  }
}
