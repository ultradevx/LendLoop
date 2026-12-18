import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { appError } from "./errors";
import { setLoanStatus } from "./loans";

export async function getListedTool(
  ctx: QueryCtx | MutationCtx,
  toolId: Id<"tools">,
): Promise<Doc<"tools">> {
  const tool = await ctx.db.get("tools", toolId);
  if (!tool || tool.status !== "listed") {
    throw appError("NOT_FOUND", "This tool is no longer listed.");
  }
  return tool;
}

export async function isAvailable(
  ctx: QueryCtx | MutationCtx,
  toolId: Id<"tools">,
  today: string,
): Promise<boolean> {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status", (q) =>
      q.eq("toolId", toolId).eq("status", "approved"),
    )
    .collect();
  return !approved.some((loan) => loan.startDate <= today);
}

export async function removeTool(ctx: MutationCtx, tool: Doc<"tools">) {
  await ctx.db.patch("tools", tool._id, { status: "removed" });
  const pending = await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status", (q) =>
      q.eq("toolId", tool._id).eq("status", "pending"),
    )
    .collect();
  for (const loan of pending) {
    await setLoanStatus(ctx, loan._id, "declined");
  }
}
