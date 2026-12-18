import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import { isNotification, recentActivity } from "./lib/automation";
import { assertCalendarDay } from "./lib/dates";
import { appError } from "./lib/errors";
import { getListedTool, removeTool as removeListedTool } from "./lib/tools";

export const overview = query({
  args: { today: v.string() },
  returns: v.object({
    listed: v.number(),
    onLoan: v.number(),
    overdue: v.number(),
    failed: v.number(),
  }),
  handler: async (ctx, { today }) => {
    await requireAdmin(ctx);
    assertCalendarDay(today);
    const [listed, approved, failed] = await Promise.all([
      ctx.db
        .query("tools")
        .withIndex("by_status", (q) => q.eq("status", "listed"))
        .collect(),
      ctx.db
        .query("loans")
        .withIndex("by_status_and_end_date", (q) => q.eq("status", "approved"))
        .collect(),
      ctx.db
        .query("automationEvents")
        .withIndex("by_status_and_updated_at", (q) => q.eq("status", "failed"))
        .collect(),
    ]);
    return {
      listed: listed.length,
      onLoan: approved.filter((loan) => loan.startDate <= today).length,
      overdue: approved.filter((loan) => loan.endDate < today).length,
      failed: failed.length,
    };
  },
});

export const listLoans = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("loans")
      .order("desc")
      .paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (loan) => {
        const [tool, owner, borrower] = await Promise.all([
          ctx.db.get("tools", loan.toolId),
          ctx.db.get("users", loan.ownerId),
          ctx.db.get("users", loan.borrowerId),
        ]);
        return {
          _id: loan._id,
          toolName: tool?.name ?? "Removed tool",
          category: tool?.category ?? "other",
          icon: tool?.icon,
          ownerName: owner?.name ?? "Neighbor",
          borrowerName: borrower?.name ?? "Neighbor",
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
          activity: await recentActivity(ctx, loan._id),
        };
      }),
    );
    return { ...result, page };
  },
});

export const listUsers = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("users")
      .order("desc")
      .paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (user) => {
        const tools = await ctx.db
          .query("tools")
          .withIndex("by_owner_and_status", (q) =>
            q.eq("ownerId", user._id).eq("status", "listed"),
          )
          .collect();
        return {
          _id: user._id,
          name: user.name,
          email: user.email,
          isAdmin: user.role === "admin",
          toolCount: tools.length,
          isTrustedLender: user.isTrustedLender,
        };
      }),
    );
    return { ...result, page };
  },
});

export const removeTool = mutation({
  args: { toolId: v.id("tools") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await removeListedTool(ctx, await getListedTool(ctx, args.toolId));
    return null;
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), isTrustedLender: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { userId, isTrustedLender }) => {
    await requireAdmin(ctx);
    const user = await ctx.db.get("users", userId);
    if (!user) throw appError("NOT_FOUND", "This person no longer exists.");
    await ctx.db.patch("users", userId, { isTrustedLender });
    return null;
  },
});

export const listAutomationEvents = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("automationEvents")
      .order("desc")
      .paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (event) => {
        const loan = event.loanId && (await ctx.db.get("loans", event.loanId));
        const tool = loan && (await ctx.db.get("tools", loan.toolId));
        return {
          _id: event._id,
          type: event.type,
          status: event.status,
          attempts: event.attempts,
          lastError: event.lastError,
          at: event.updatedAt,
          toolName: tool?.name,
          canRetry: event.status === "failed" && isNotification(event.type),
        };
      }),
    );
    return { ...result, page };
  },
});

export const retryNotification = mutation({
  args: { eventId: v.id("automationEvents") },
  returns: v.null(),
  handler: async (ctx, { eventId }) => {
    await requireAdmin(ctx);
    const event = await ctx.db.get("automationEvents", eventId);
    if (!event) throw appError("NOT_FOUND", "This event no longer exists.");
    if (event.status !== "failed" || !isNotification(event.type)) {
      throw appError("CONFLICT", "Only failed notifications can be retried.");
    }
    await ctx.db.patch("automationEvents", eventId, {
      status: "pending",
      attempts: 0,
      updatedAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.notifications.deliver, { eventId });
    return null;
  },
});
