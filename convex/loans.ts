import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { requireOwner, requireUser } from "./lib/auth";
import { queueNotification, recentActivity } from "./lib/automation";
import { assertCalendarDay, earliestToday, rangesOverlap } from "./lib/dates";
import { appError } from "./lib/errors";
import {
  assertNoApprovedOverlap,
  getBookedRanges,
  getRequestedRanges,
  setLoanStatus,
} from "./lib/loans";
import { getListedTool } from "./lib/tools";

export const bookedDates = query({
  args: { toolId: v.id("tools"), today: v.string() },
  returns: v.array(v.object({ startDate: v.string(), endDate: v.string() })),
  handler: async (ctx, { toolId, today }) => {
    await requireUser(ctx);
    assertCalendarDay(today);
    return await getBookedRanges(ctx, toolId, today);
  },
});

export const requestedDates = query({
  args: { toolId: v.id("tools") },
  returns: v.array(v.object({ startDate: v.string(), endDate: v.string() })),
  handler: async (ctx, { toolId }) => {
    const user = await requireUser(ctx);
    return await getRequestedRanges(ctx, toolId, user._id);
  },
});

export const countPending = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .take(100);
    return loans.filter((loan) => loan.status === "pending").length;
  },
});

export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  returns: v.null(),
  handler: async (ctx, { toolId, startDate, endDate }) => {
    const user = await requireUser(ctx);
    const tool = await getListedTool(ctx, toolId);
    if (tool.ownerId === user._id) {
      throw appError("FORBIDDEN", "You can't borrow your own tool.");
    }

    assertCalendarDay(startDate);
    assertCalendarDay(endDate);
    if (endDate < startDate) {
      throw appError("INVALID", "The return date can't be before the start date.");
    }
    if (startDate < earliestToday(Date.now())) {
      throw appError("INVALID", "The start date can't be in the past.");
    }

    await assertNoApprovedOverlap(ctx, toolId, { startDate, endDate });

    const requested = await getRequestedRanges(ctx, toolId, user._id);
    if (requested.some((loan) => rangesOverlap(loan, { startDate, endDate }))) {
      throw appError(
        "CONFLICT",
        "You already have a pending request for those dates.",
      );
    }

    const loanId = await ctx.db.insert("loans", {
      toolId,
      borrowerId: user._id,
      ownerId: tool.ownerId,
      startDate,
      endDate,
      status: "pending",
    });
    await queueNotification(ctx, loanId, "pending");
    return null;
  },
});

async function getOwnedLoan(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  expected: Doc<"loans">["status"],
) {
  await requireUser(ctx);
  const loan = await ctx.db.get("loans", loanId);
  if (!loan) throw appError("NOT_FOUND", "This request no longer exists.");
  await requireOwner(ctx, loan);
  if (loan.status !== expected) {
    throw appError("CONFLICT", `This request is already ${loan.status}.`);
  }
  return loan;
}

export const approve = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    const loan = await getOwnedLoan(ctx, loanId, "pending");
    await getListedTool(ctx, loan.toolId);
    if (loan.endDate < earliestToday(Date.now())) {
      throw appError("INVALID", "These dates have already passed.");
    }
    // Another request may have been approved since this one was made
    await assertNoApprovedOverlap(ctx, loan.toolId, loan);
    await setLoanStatus(ctx, loanId, "approved");
    return null;
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    await getOwnedLoan(ctx, loanId, "pending");
    await setLoanStatus(ctx, loanId, "declined");
    return null;
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    await getOwnedLoan(ctx, loanId, "approved");
    await setLoanStatus(ctx, loanId, "returned");
    return null;
  },
});

async function toLoanView(
  ctx: QueryCtx,
  loan: Doc<"loans">,
  otherPartyId: Id<"users">,
) {
  const tool = await ctx.db.get("tools", loan.toolId);
  const otherParty = await ctx.db.get("users", otherPartyId);
  return {
    _id: loan._id,
    toolId: loan.toolId,
    toolName: tool?.name ?? "Removed tool",
    category: tool?.category ?? "other",
    icon: tool?.icon,
    otherPartyName: otherParty?.name ?? "Neighbor",
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    activity: await recentActivity(ctx, loan._id),
  };
}

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .take(100);
    return await Promise.all(
      loans.map((loan) => toLoanView(ctx, loan, loan.ownerId)),
    );
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .take(100);
    return await Promise.all(
      loans.map((loan) => toLoanView(ctx, loan, loan.borrowerId)),
    );
  },
});
