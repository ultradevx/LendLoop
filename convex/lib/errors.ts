import { ConvexError } from "convex/values";

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID"
  | "CONFLICT";

/**
 * An error whose message is safe to show to the user. Convex hides the text of
 * ordinary errors from clients in production, but passes ConvexError data on.
 */
export function appError(code: ErrorCode, message: string) {
  return new ConvexError({ code, message });
}
