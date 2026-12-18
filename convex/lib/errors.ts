import { ConvexError } from "convex/values";

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID"
  | "CONFLICT";

// Convex hides ordinary error messages in production, but not ConvexError data.
export function appError(code: ErrorCode, message: string) {
  return new ConvexError({ code, message });
}
