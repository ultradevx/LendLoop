import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { queueNotification } from "./automation";
import { earliestToday, rangesOverlap } from "./dates";
import { appError } from "./errors";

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
      // An overdue tool is still out
      endDate: loan.endDate < today ? today : loan.endDate,
    }),
  );
  if (conflict) {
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
