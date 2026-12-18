import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { queueNotification } from "./automation";
import { earliestToday, rangesOverlap } from "./dates";
import { appError } from "./errors";

export async function getBookedRanges(
  ctx: QueryCtx | MutationCtx,
  toolId: Id<"tools">,
  today: string,
) {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status", (q) =>
      q.eq("toolId", toolId).eq("status", "approved"),
    )
    .collect();
  return approved.map(({ startDate, endDate }) => ({
    startDate,
    // An overdue tool is still out
    endDate: endDate < today ? today : endDate,
  }));
}

export async function getRequestedRanges(
  ctx: QueryCtx | MutationCtx,
  toolId: Id<"tools">,
  borrowerId: Id<"users">,
) {
  const pending = await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status", (q) =>
      q.eq("toolId", toolId).eq("status", "pending"),
    )
    .collect();
  return pending
    .filter((loan) => loan.borrowerId === borrowerId)
    .map(({ startDate, endDate }) => ({ startDate, endDate }));
}

export async function assertNoApprovedOverlap(
  ctx: MutationCtx,
  toolId: Id<"tools">,
  range: { startDate: string; endDate: string },
) {
  const booked = await getBookedRanges(ctx, toolId, earliestToday(Date.now()));
  if (booked.some((loan) => rangesOverlap(range, loan))) {
    throw appError("CONFLICT", "This tool is already on loan for those dates.");
  }
}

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
