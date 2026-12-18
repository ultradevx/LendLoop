import { v, type Infer } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalAction, internalMutation } from "./_generated/server";
import { isNotification } from "./lib/automation";
import { sign, SIGNATURE_HEADER, TIMESTAMP_HEADER } from "./lib/hmac";
import { automationTypeValidator } from "./schema";

/*
 * Outbound notifications, Convex -> n8n.
 *
 * deliver -> beginAttempt -> signed POST -> finishAttempt -> done, or retry.
 */

const MINUTE = 60 * 1000;

/** Wait before attempts 2, 3, 4 and 5. After that the event is failed. */
const RETRY_DELAYS = [10 * 1000, MINUTE, 5 * MINUTE, 15 * MINUTE];
const MAX_ATTEMPTS = RETRY_DELAYS.length + 1;

/** Longer than any retry delay, so the sweep never competes with a retry. */
const STUCK_AFTER = 30 * MINUTE;

const TIMEOUT = 10 * 1000;

/** The name n8n must expect as the signature's target. */
const TARGET = "loan-events";

/**
 * Everything n8n gets. First name only, no email, and nothing about the other
 * person: just enough to write "Hi Ana, someone asked for your drill".
 */
const payloadValidator = v.object({
  idempotencyKey: v.string(),
  type: automationTypeValidator,
  recipient: v.object({
    role: v.union(v.literal("lender"), v.literal("borrower")),
    firstName: v.string(),
  }),
  toolName: v.string(),
  startDate: v.string(),
  endDate: v.string(),
});
type Payload = Infer<typeof payloadValidator>;

/**
 * Counts the attempt before sending. If the action then crashes, the attempt is
 * still on record and requeueStuck will find the event.
 */
export const beginAttempt = internalMutation({
  args: { eventId: v.id("automationEvents") },
  returns: v.union(v.null(), payloadValidator),
  handler: async (ctx, { eventId }) => {
    const event = await ctx.db.get("automationEvents", eventId);
    if (!event || event.status !== "pending" || !event.loanId) return null;

    const loan = await ctx.db.get("loans", event.loanId);
    if (!loan) return null;
    // Lenders hear about requests; borrowers hear about what happened to them.
    const role = event.type === "loan_requested" ? "lender" : "borrower";
    const [tool, recipient] = await Promise.all([
      ctx.db.get("tools", loan.toolId),
      ctx.db.get("users", role === "lender" ? loan.ownerId : loan.borrowerId),
    ]);

    await ctx.db.patch("automationEvents", eventId, {
      attempts: event.attempts + 1,
      updatedAt: Date.now(),
    });
    return {
      idempotencyKey: event.idempotencyKey,
      type: event.type,
      recipient: {
        role: role as "lender" | "borrower",
        firstName: recipient?.name.split(/\s+/)[0] ?? "Neighbor",
      },
      toolName: tool?.name ?? "a tool",
      startDate: loan.startDate,
      endDate: loan.endDate,
    };
  },
});

export const finishAttempt = internalMutation({
  args: {
    eventId: v.id("automationEvents"),
    error: v.union(v.null(), v.string()),
  },
  returns: v.null(),
  handler: async (ctx, { eventId, error }) => {
    const event = await ctx.db.get("automationEvents", eventId);
    if (!event || event.status !== "pending") return null;

    const updatedAt = Date.now();
    if (error === null) {
      await ctx.db.patch("automationEvents", eventId, {
        status: "sent",
        lastError: undefined,
        updatedAt,
      });
    } else if (event.attempts >= MAX_ATTEMPTS) {
      await ctx.db.patch("automationEvents", eventId, {
        status: "failed",
        lastError: error,
        updatedAt,
      });
    } else {
      await ctx.db.patch("automationEvents", eventId, {
        lastError: error,
        updatedAt,
      });
      await ctx.scheduler.runAfter(
        RETRY_DELAYS[event.attempts - 1],
        internal.notifications.deliver,
        { eventId },
      );
    }
    return null;
  },
});

/** Returns null on success, or a short reason that is safe to store. */
async function post(payload: Payload): Promise<string | null> {
  const url = env.N8N_WEBHOOK_URL;
  if (!url) return "N8N_WEBHOOK_URL is not set";

  const body = JSON.stringify(payload);
  // Signed again on every attempt, or a late retry would look like a replay.
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await sign(env.CONVEX_TO_N8N_SECRET, {
    timestamp,
    target: TARGET,
    body,
  });
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [TIMESTAMP_HEADER]: timestamp,
        [SIGNATURE_HEADER]: signature,
      },
      body,
      signal: AbortSignal.timeout(TIMEOUT),
    });
    return response.ok ? null : `n8n answered HTTP ${response.status}`;
  } catch (error) {
    console.error("Could not reach n8n", error);
    return "Could not reach n8n";
  }
}

export const deliver = internalAction({
  args: { eventId: v.id("automationEvents") },
  returns: v.null(),
  handler: async (ctx, { eventId }): Promise<null> => {
    const payload: Payload | null = await ctx.runMutation(
      internal.notifications.beginAttempt,
      { eventId },
    );
    if (!payload) return null;
    const error = await post(payload);
    await ctx.runMutation(internal.notifications.finishAttempt, {
      eventId,
      error,
    });
    return null;
  },
});

/**
 * Convex runs scheduled actions at most once, so one that crashes between
 * beginAttempt and finishAttempt is never retried. This picks those up.
 */
export const requeueStuck = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now();
    const stuck = await ctx.db
      .query("automationEvents")
      .withIndex("by_status_and_updated_at", (q) =>
        q.eq("status", "pending").lt("updatedAt", now - STUCK_AFTER),
      )
      .take(100);
    for (const event of stuck) {
      if (event.attempts >= MAX_ATTEMPTS || !isNotification(event.type)) {
        await ctx.db.patch("automationEvents", event._id, {
          status: "failed",
          lastError: event.lastError ?? "Stopped before finishing",
          updatedAt: now,
        });
      } else {
        await ctx.db.patch("automationEvents", event._id, { updatedAt: now });
        await ctx.scheduler.runAfter(0, internal.notifications.deliver, {
          eventId: event._id,
        });
      }
    }
    return null;
  },
});
