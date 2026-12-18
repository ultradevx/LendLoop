import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Validators are exported so functions can reuse them for argument checking:
// the schema stays the single source of truth for every allowed value.

export const roleValidator = v.union(v.literal("user"), v.literal("admin"));

export const categoryValidator = v.union(
  v.literal("power_tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("other"),
);

export const conditionValidator = v.union(
  v.literal("new"),
  v.literal("good"),
  v.literal("fair"),
  v.literal("worn"),
);

/**
 * pending -> approved -> returned
 *         -> declined
 *
 * "Overdue" is deliberately not a status: it is derived (approved and endDate
 * is in the past), so it can never drift out of sync with the calendar.
 */
export const loanStatusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("returned"),
);

export const automationTypeValidator = v.union(
  v.literal("loan_requested"),
  v.literal("loan_approved"),
  v.literal("loan_declined"),
  v.literal("loan_returned"),
  v.literal("overdue_reminder"),
  v.literal("workflow_error"),
);

export const automationStatusValidator = v.union(
  v.literal("pending"),
  v.literal("sent"),
  v.literal("failed"),
);

export default defineSchema({
  users: defineTable({
    // Issuer + subject from the verified Clerk JWT. Never accepted from a client.
    tokenIdentifier: v.string(),
    name: v.string(),
    // Private: must not be returned to other users.
    email: v.optional(v.string()),
    role: roleValidator,
    isTrustedLender: v.boolean(),
  }).index("by_token_identifier", ["tokenIdentifier"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    // Soft delete: removed tools disappear from listings, but past loans still
    // point at a real document.
    status: v.union(v.literal("listed"), v.literal("removed")),
  })
    .index("by_status", ["status"])
    .index("by_status_and_category", ["status", "category"])
    .index("by_owner_and_status", ["ownerId", "status"]),

  // A request and the loan it becomes are one document moving through statuses.
  loans: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    // Copied from the tool so "Incoming requests" is a single index lookup.
    // Safe to copy because a tool never changes owner.
    ownerId: v.id("users"),
    // Inclusive calendar days, "YYYY-MM-DD". No time zone ambiguity, and string
    // order equals date order, so they work in comparisons and index ranges.
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatusValidator,
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
  })
    // Overlap checks and availability.
    .index("by_tool_and_status", ["toolId", "status"])
    // "My requests".
    .index("by_borrower", ["borrowerId"])
    // "Incoming requests".
    .index("by_owner", ["ownerId"])
    // Overdue scan: status = approved and endDate < today.
    .index("by_status_and_end_date", ["status", "endDate"]),

  automationEvents: defineTable({
    type: automationTypeValidator,
    // Absent for workflow errors that are not about one specific loan.
    loanId: v.optional(v.id("loans")),
    // e.g. "<loanId>:overdue:<date>". Looked up before every insert, so a retry
    // finds the existing row instead of creating a second one.
    idempotencyKey: v.string(),
    status: automationStatusValidator,
    attempts: v.number(),
    lastError: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_idempotency_key", ["idempotencyKey"])
    .index("by_loan", ["loanId"])
    // Finds notifications that got stuck mid-send.
    .index("by_status_and_updated_at", ["status", "updatedAt"]),
});
