import type { Recurrence } from "./contracts/types";
import { weekdayLong, weekdayShort } from "./dates";

export function recurrenceLabel(r: Recurrence): string {
  const suffix = r.status === "paused" ? " (paused)" : r.status === "ended" ? " (ended)" : "";
  switch (r.kind) {
    case "none":
      return "One-off";
    case "daily":
      return `Every day${suffix}`;
    case "weekly":
      return `Every ${weekdayLong(r.days[0] ?? 1)}${suffix}`;
    case "days":
      return r.days.length ? `${[...r.days].sort((a, b) => a - b).map(weekdayShort).join(", ")}${suffix}` : `No days chosen${suffix}`;
  }
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
