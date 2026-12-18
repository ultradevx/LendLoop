import { appError } from "./errors";

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isCalendarDay(value: string): boolean {
  if (!DAY_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function assertCalendarDay(value: string) {
  if (!isCalendarDay(value)) {
    throw appError("INVALID", "Please enter a valid date.");
  }
}

// Today in UTC-12, the last time zone to get there, so nobody's "today" counts
// as the past.
export function earliestToday(now: number): string {
  return new Date(now - 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function rangesOverlap(
  a: { startDate: string; endDate: string },
  b: { startDate: string; endDate: string },
): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}
