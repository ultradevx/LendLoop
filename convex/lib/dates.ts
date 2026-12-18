import { appError } from "./errors";

// Loan dates are calendar days stored as "YYYY-MM-DD", so plain string
// comparison is also date comparison.

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** True only for real calendar days: "2026-02-30" is rejected. */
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

/**
 * Today's date in the last time zone to reach it (UTC-12). A day before this is
 * over everywhere, so nobody is told "that's in the past" while it is still
 * today for them. Mutations only: queries must not read the clock.
 */
export function earliestToday(now: number): string {
  return new Date(now - 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Both ranges include their first and last day. */
export function rangesOverlap(
  a: { startDate: string; endDate: string },
  b: { startDate: string; endDate: string },
): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}
