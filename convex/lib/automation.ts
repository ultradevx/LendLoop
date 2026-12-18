import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type LoanStatus = Doc<"loans">["status"];

const NOTIFICATION_TYPE = {
  pending: "loan_requested",
  approved: "loan_approved",
  declined: "loan_declined",
  returned: "loan_returned",
} as const satisfies Record<LoanStatus, Doc<"automationEvents">["type"]>;

export type NotificationType =
  (typeof NOTIFICATION_TYPE)[keyof typeof NOTIFICATION_TYPE];

export function isNotification(
  type: Doc<"automationEvents">["type"],
): type is NotificationType {
  return Object.values<string>(NOTIFICATION_TYPE).includes(type);
}

/**
 * Convex has no unique indexes. Looking the key up and inserting in the same
 * mutation is equivalent: mutations are serializable, so two racing inserts of
 * one key can't both commit.
 */
export async function findByKey(ctx: MutationCtx, idempotencyKey: string) {
  return await ctx.db
    .query("automationEvents")
    .withIndex("by_idempotency_key", (q) =>
      q.eq("idempotencyKey", idempotencyKey),
    )
    .unique();
}

/**
 * Queues a notification about a loan's new status. The event is written in the
 * same transaction as the status change, so neither can exist without the
 * other, and n8n being down never blocks a lender or borrower.
 */
export async function queueNotification(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  status: LoanStatus,
) {
  const type = NOTIFICATION_TYPE[status];
  const idempotencyKey = `${loanId}:${type}`;
  if (await findByKey(ctx, idempotencyKey)) return;

  const eventId = await ctx.db.insert("automationEvents", {
    type,
    loanId,
    idempotencyKey,
    status: "pending",
    attempts: 0,
    updatedAt: Date.now(),
  });
  await ctx.scheduler.runAfter(0, internal.notifications.deliver, { eventId });
}

/** The latest automation events for a loan, without internal error details. */
export async function recentActivity(ctx: QueryCtx, loanId: Id<"loans">) {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loanId))
    .order("desc")
    .take(2);
  return events.map(({ type, status, updatedAt }) => ({
    type,
    status,
    at: updatedAt,
  }));
}
