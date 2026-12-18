import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation, internalQuery } from "./_generated/server";
import { findByKey, notifyInApp } from "./lib/automation";
import { assertCalendarDay } from "./lib/dates";
import { emailFor } from "./lib/email";
import { appError } from "./lib/errors";

const reminderKey = (loanId: Id<"loans">, reminderDate: string) =>
  `${loanId}:overdue:${reminderDate}`;

export const listOverdue = internalQuery({
  args: { today: v.string(), reminderDate: v.string() },
  handler: async (ctx, { today, reminderDate }) => {
    const overdue = await ctx.db
      .query("loans")
      .withIndex("by_status_and_end_date", (q) =>
        q.eq("status", "approved").lt("endDate", today),
      )
      .take(500);

    const borrowers = new Map<
      Id<"users">,
      {
        firstName: string;
        email?: string;
        loans: { loanId: Id<"loans">; toolName: string; endDate: string }[];
      }
    >();
    for (const loan of overdue) {
      const reminder = await ctx.db
        .query("automationEvents")
        .withIndex("by_idempotency_key", (q) =>
          q.eq("idempotencyKey", reminderKey(loan._id, reminderDate)),
        )
        .unique();
      if (reminder?.status === "sent") continue;

      let entry = borrowers.get(loan.borrowerId);
      if (!entry) {
        const borrower = await ctx.db.get("users", loan.borrowerId);
        entry = {
          firstName: borrower?.name.split(/\s+/)[0] ?? "Neighbor",
          email: emailFor(borrower),
          loans: [],
        };
        borrowers.set(loan.borrowerId, entry);
      }
      const tool = await ctx.db.get("tools", loan.toolId);
      entry.loans.push({
        loanId: loan._id,
        toolName: tool?.name ?? "a tool",
        endDate: loan.endDate,
      });
    }
    return { reminderDate, borrowers: [...borrowers.values()] };
  },
});

export const record = internalMutation({
  args: {
    reminderDate: v.string(),
    loanIds: v.array(v.string()),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  returns: v.object({ recorded: v.number(), duplicates: v.number() }),
  handler: async (ctx, { reminderDate, loanIds, status, error }) => {
    assertCalendarDay(reminderDate);
    let recorded = 0;
    for (const rawId of loanIds) {
      const loanId = ctx.db.normalizeId("loans", rawId);
      const loan = loanId && (await ctx.db.get("loans", loanId));
      if (!loan) throw appError("INVALID", "Unknown loan.");
      const idempotencyKey = reminderKey(loan._id, reminderDate);
      const existing = await findByKey(ctx, idempotencyKey);
      if (existing && (existing.status === "sent" || status === "failed")) {
        continue;
      }
      const outcome = {
        status,
        attempts: (existing?.attempts ?? 0) + 1,
        lastError: status === "failed" ? error : undefined,
        updatedAt: Date.now(),
      };
      if (existing) {
        await ctx.db.patch("automationEvents", existing._id, outcome);
      } else {
        await ctx.db.insert("automationEvents", {
          type: "overdue_reminder",
          loanId: loan._id,
          idempotencyKey,
          ...outcome,
        });
      }
      if (status === "sent") await notifyInApp(ctx, loan, "overdue_reminder");
      recorded += 1;
    }
    return { recorded, duplicates: loanIds.length - recorded };
  },
});

export const recordWorkflowError = internalMutation({
  args: {
    workflow: v.string(),
    executionId: v.string(),
    message: v.string(),
  },
  returns: v.object({ recorded: v.number(), duplicates: v.number() }),
  handler: async (ctx, { workflow, executionId, message }) => {
    const idempotencyKey = `workflow_error:${executionId}`;
    if (await findByKey(ctx, idempotencyKey)) {
      return { recorded: 0, duplicates: 1 };
    }
    await ctx.db.insert("automationEvents", {
      type: "workflow_error",
      idempotencyKey,
      status: "failed",
      attempts: 1,
      lastError: `${workflow}: ${message}`.slice(0, 300),
      updatedAt: Date.now(),
    });
    return { recorded: 1, duplicates: 0 };
  },
});
