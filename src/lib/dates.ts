import type { DateString } from "./contracts/types";

/** Local-calendar helpers. Dates are `YYYY-MM-DD` strings (no time zones). */

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function toDateString(d: Date): DateString {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDate(s: DateString): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function todayString(): DateString {
  return toDateString(new Date());
}

export function addDays(s: DateString, n: number): DateString {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateString(d);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekday(s: DateString): number {
  return parseDate(s).getDay();
}

/** Monday of the week containing `s`. */
export function startOfWeek(s: DateString): DateString {
  const wd = weekday(s);
  return addDays(s, wd === 0 ? -6 : 1 - wd);
}

export function weekDays(weekStart: DateString): DateString[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function weekdayShort(n: number) {
  return WEEKDAY_SHORT[n];
}
export function weekdayLong(n: number) {
  return WEEKDAY_LONG[n];
}

export function formatDay(s: DateString, opts?: { long?: boolean }): string {
  const d = parseDate(s);
  const base = `${WEEKDAY_SHORT[d.getDay()]} ${d.getDate()} ${d.toLocaleString("en", { month: "short" })}`;
  return opts?.long ? `${WEEKDAY_LONG[d.getDay()]}, ${d.getDate()} ${d.toLocaleString("en", { month: "long" })}` : base;
}

export function relativeDay(s: DateString): string {
  const t = todayString();
  if (s === t) return "Today";
  if (s === addDays(t, 1)) return "Tomorrow";
  if (s === addDays(t, -1)) return "Yesterday";
  return formatDay(s);
}

export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
