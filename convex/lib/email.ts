import type { Doc } from "../_generated/dataModel";
import { env } from "../_generated/server";

// Sample neighbors and Clerk test accounts have addresses that would bounce
const UNREACHABLE = /\+clerk_test@|@example\.com$/i;

export function emailFor(user: Doc<"users"> | null) {
  if (env.EMAIL_NOTIFICATIONS !== "on" || !user?.email) return undefined;
  return UNREACHABLE.test(user.email) ? undefined : user.email;
}
