import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const roleValidator = v.union(v.literal("user"), v.literal("admin"));

export const categoryValidator = v.union(
  v.literal("power_tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("other"),
);

export const iconValidator = v.union(
  v.literal("drill"),
  v.literal("saw"),
  v.literal("sander"),
  v.literal("hammer"),
  v.literal("wrench"),
  v.literal("screwdriver"),
  v.literal("paint_roller"),
  v.literal("ladder"),
  v.literal("toolbox"),
  v.literal("trowel"),
  v.literal("shovel"),
  v.literal("rake"),
  v.literal("mower"),
  v.literal("hedge_trimmer"),
  v.literal("watering_can"),
  v.literal("wheelbarrow"),
  v.literal("pot"),
  v.literal("mixer"),
  v.literal("blender"),
  v.literal("tent"),
  v.literal("stove"),
  v.literal("lantern"),
  v.literal("backpack"),
  v.literal("cooler"),
);

export const conditionValidator = v.union(
  v.literal("new"),
  v.literal("good"),
  v.literal("fair"),
  v.literal("worn"),
);

// "Overdue" is not a status: it means approved and past the end date.
export const loanStatusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("returned"),
);

export const notificationTypeValidator = v.union(
  v.literal("loan_requested"),
  v.literal("loan_approved"),
  v.literal("loan_declined"),
  v.literal("loan_returned"),
  v.literal("overdue_reminder"),
);

export const automationTypeValidator = v.union(
  notificationTypeValidator,
  v.literal("workflow_error"),
);

export const automationStatusValidator = v.union(
  v.literal("pending"),
  v.literal("sent"),
  v.literal("failed"),
);

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.string(),
    // Private: never returned to other users
    email: v.optional(v.string()),
    role: roleValidator,
    isTrustedLender: v.boolean(),
  }).index("by_token_identifier", ["tokenIdentifier"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    // Falls back to the category's icon
    icon: v.optional(iconValidator),
    condition: conditionValidator,
    description: v.string(),
    status: v.union(v.literal("listed"), v.literal("removed")),
  })
    .index("by_status", ["status"])
    .index("by_status_and_category", ["status", "category"])
    .index("by_owner_and_status", ["ownerId", "status"]),

  loans: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    ownerId: v.id("users"),
    // Inclusive days, "YYYY-MM-DD"
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatusValidator,
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
  })
    .index("by_tool_and_status", ["toolId", "status"])
    .index("by_borrower", ["borrowerId"])
    .index("by_owner", ["ownerId"])
    .index("by_status_and_end_date", ["status", "endDate"]),

  // Shown in the app. automationEvents tracks what was sent through n8n.
  notifications: defineTable({
    userId: v.id("users"),
    type: notificationTypeValidator,
    loanId: v.id("loans"),
    isRead: v.boolean(),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_is_read", ["userId", "isRead"]),

  automationEvents: defineTable({
    type: automationTypeValidator,
    loanId: v.optional(v.id("loans")),
    idempotencyKey: v.string(),
    status: automationStatusValidator,
    attempts: v.number(),
    lastError: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_idempotency_key", ["idempotencyKey"])
    .index("by_loan", ["loanId"])
    .index("by_status_and_updated_at", ["status", "updatedAt"]),
});
