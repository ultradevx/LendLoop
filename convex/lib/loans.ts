import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { queueNotification } from "./automation";
import { earliestToday, rangesOverlap } from "./dates";
import { appError } from "./errors";

/**
 * Throws if the tool is already promised to someone in this range.
 *
 * Safe under concurrency: Convex mutations are serializable transactions. If
 * two overlapping approvals race, both read this index range, so the second is
 * re-run, sees the first one's approval, and fails here.
 */
export async function assertNoApprovedOverlap(
  ctx: MutationCtx,
  toolId: Id<"tools">,
  range: { startDate: string; endDate: string },
) {
  const today = earliestToday(Date.now());
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status", (q) =>
      q.eq("toolId", toolId).eq("status", "approved"),
    )
    .collect();
  const conflict = approved.some((loan) =>
    rangesOverlap(range, {
      startDate: loan.startDate,
      // An overdue tool is still out, so it blocks up to today.
      endDate: loan.endDate < today ? today : loan.endDate,
    }),
  );
  if (conflict) {
    throw appError("CONFLICT", "This tool is already on loan for those dates.");
  }
}

/** The only place a loan's status changes, so no change can skip its notification. */
export async function setLoanStatus(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  status: Exclude<Doc<"loans">["status"], "pending">,
) {
  const now = Date.now();
  await ctx.db.patch("loans", loanId, {
    status,
    ...(status === "returned" ? { returnedAt: now } : { decidedAt: now }),
  });
  await queueNotification(ctx, loanId, status);
}
