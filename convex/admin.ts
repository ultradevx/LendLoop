import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import { appError } from "./lib/errors";
import { getListedTool, removeTool as removeListedTool } from "./lib/tools";

// Every function here starts with requireAdmin. Hiding the admin page from
// other users is only a convenience.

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
          ownerName: owner?.name ?? "Neighbor",
          borrowerName: borrower?.name ?? "Neighbor",
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
        };
      }),
    );
    return { ...result, page };
  },
});

/**
 * The only place an email is shown to someone else: two people can share a
 * name, and an admin has to be sure who they are marking as trusted.
 */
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
        const anyTool = await ctx.db
          .query("tools")
          .withIndex("by_owner_and_status", (q) =>
            q.eq("ownerId", user._id).eq("status", "listed"),
          )
          .first();
        return {
          _id: user._id,
          name: user.name,
          email: user.email,
          isAdmin: user.role === "admin",
          isLender: anyTool !== null,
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
