import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { notificationTypeValidator } from "./schema";

export const list = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("notifications"),
      type: notificationTypeValidator,
      toolName: v.string(),
      otherPartyName: v.string(),
      isRead: v.boolean(),
      at: v.number(),
    }),
  ),
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(20);

    return await Promise.all(
      notifications.map(async ({ _id, _creationTime, type, loanId, isRead }) => {
        const loan = await ctx.db.get("loans", loanId);
        const tool = loan && (await ctx.db.get("tools", loan.toolId));
        const otherParty =
          loan &&
          (await ctx.db.get(
            "users",
            type === "loan_requested" ? loan.borrowerId : loan.ownerId,
          ));
        return {
          _id,
          type,
          toolName: tool?.name ?? "a tool",
          otherPartyName: otherParty?.name ?? "A neighbor",
          isRead,
          at: _creationTime,
        };
      }),
    );
  },
});

export const markAllRead = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const unread = await ctx.db
      .query("notifications")
      .withIndex("by_user_and_is_read", (q) =>
        q.eq("userId", user._id).eq("isRead", false),
      )
      .take(500);
    for (const { _id } of unread) {
      await ctx.db.patch("notifications", _id, { isRead: true });
    }
    return null;
  },
});
