import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireOwner, requireUser } from "./lib/auth";
import { assertCalendarDay } from "./lib/dates";
import { appError } from "./lib/errors";
import { getListedTool, isAvailable, removeTool } from "./lib/tools";
import { categoryValidator, conditionValidator } from "./schema";

const MAX_NAME = 80;
const MAX_DESCRIPTION = 500;

const toolInput = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
};

function cleanText(input: { name: string; description: string }) {
  const name = input.name.trim();
  const description = input.description.trim();
  if (!name || name.length > MAX_NAME) {
    throw appError("INVALID", `Enter a name of up to ${MAX_NAME} characters.`);
  }
  if (!description || description.length > MAX_DESCRIPTION) {
    throw appError(
      "INVALID",
      `Enter a description of up to ${MAX_DESCRIPTION} characters.`,
    );
  }
  return { name, description };
}

/**
 * The only query that works signed out. It returns name and category and nothing
 * else, not even an id. The `returns` validator enforces that: adding any other
 * field makes the query fail rather than leak.
 *
 * `today` comes from the client because Convex caches query results, so queries
 * must not read the clock. It only affects which tools count as available.
 */
export const listPublic = query({
  args: { paginationOpts: paginationOptsValidator, today: v.string() },
  returns: paginationResultValidator(
    v.object({ name: v.string(), category: categoryValidator }),
  ),
  handler: async (ctx, args) => {
    assertCalendarDay(args.today);
    const result = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "listed"))
      .order("desc")
      .paginate(args.paginationOpts);

    const page = [];
    for (const tool of result.page) {
      if (await isAvailable(ctx, tool._id, args.today)) {
        page.push({ name: tool.name, category: tool.category });
      }
    }
    return { ...result, page };
  },
});

export const list = query({
  args: {
    paginationOpts: paginationOptsValidator,
    category: v.optional(categoryValidator),
    today: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    assertCalendarDay(args.today);

    const { category } = args;
    const listed = category
      ? ctx.db
          .query("tools")
          .withIndex("by_status_and_category", (q) =>
            q.eq("status", "listed").eq("category", category),
          )
      : ctx.db
          .query("tools")
          .withIndex("by_status", (q) => q.eq("status", "listed"));
    const result = await listed.order("desc").paginate(args.paginationOpts);

    const page = await Promise.all(
      result.page.map(async (tool) => {
        const owner = await ctx.db.get("users", tool.ownerId);
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          isAvailable: await isAvailable(ctx, tool._id, args.today),
          isMine: tool.ownerId === user._id,
          // Name and badge only. Emails never leave the backend.
          owner: {
            name: owner?.name ?? "Neighbor",
            isTrustedLender: owner?.isTrustedLender ?? false,
          },
        };
      }),
    );
    return { ...result, page };
  },
});

export const listMine = query({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    assertCalendarDay(args.today);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner_and_status", (q) =>
        q.eq("ownerId", user._id).eq("status", "listed"),
      )
      .order("desc")
      .take(100);
    return await Promise.all(
      tools.map(async (tool) => ({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        isAvailable: await isAvailable(ctx, tool._id, args.today),
      })),
    );
  },
});

export const create = mutation({
  args: toolInput,
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await ctx.db.insert("tools", {
      ...args,
      ...cleanText(args),
      ownerId: user._id,
      status: "listed",
    });
    return null;
  },
});

export const update = mutation({
  args: { toolId: v.id("tools"), ...toolInput },
  returns: v.null(),
  handler: async (ctx, { toolId, ...input }) => {
    await requireUser(ctx);
    const tool = await getListedTool(ctx, toolId);
    await requireOwner(ctx, tool);
    await ctx.db.patch("tools", toolId, { ...input, ...cleanText(input) });
    return null;
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const tool = await getListedTool(ctx, args.toolId);
    await requireOwner(ctx, tool);
    await removeTool(ctx, tool);
    return null;
  },
});
