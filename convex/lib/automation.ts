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

// Convex has no unique indexes, but mutations are serializable: looking up the
// key and inserting in the same mutation can't create duplicates.
export async function findByKey(ctx: MutationCtx, idempotencyKey: string) {
  return await ctx.db
    .query("automationEvents")
    .withIndex("by_idempotency_key", (q) =>
      q.eq("idempotencyKey", idempotencyKey),
    )
    .unique();
}

export function recipientId(
  loan: Doc<"loans">,
  type: Doc<"automationEvents">["type"],
) {
  return type === "loan_requested" ? loan.ownerId : loan.borrowerId;
}

export async function notifyInApp(
  ctx: MutationCtx,
  loan: Doc<"loans">,
  type: Doc<"notifications">["type"],
) {
  await ctx.db.insert("notifications", {
    userId: recipientId(loan, type),
    type,
    loanId: loan._id,
    isRead: false,
  });
}

// Runs in the same transaction as the status change, so neither can be lost.
export async function queueNotification(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  status: LoanStatus,
) {
  const type = NOTIFICATION_TYPE[status];
  const idempotencyKey = `${loanId}:${type}`;
  if (await findByKey(ctx, idempotencyKey)) return;

  const loan = await ctx.db.get("loans", loanId);
  if (loan) await notifyInApp(ctx, loan, type);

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
