import { httpRouter } from "convex/server";
import { ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import { env, httpAction, type ActionCtx } from "./_generated/server";
import { earliestToday } from "./lib/dates";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verify } from "./lib/hmac";

/*
 * Endpoints for n8n. Every route goes through `signed`, so there is no way to
 * reach the handlers without a fresh, valid signature.
 */

class BadRequest extends Error {}

type Handler = (ctx: ActionCtx, body: string) => Promise<unknown>;

function signed(handler: Handler) {
  return httpAction(async (ctx, request) => {
    // Verify the raw text, before parsing anything an attacker could control.
    const body = await request.text();
    const result = await verify(
      env.N8N_TO_CONVEX_SECRET,
      {
        timestamp: request.headers.get(TIMESTAMP_HEADER),
        signature: request.headers.get(SIGNATURE_HEADER),
        target: new URL(request.url).pathname,
        body,
      },
      Date.now(),
    );
    if (!result.ok) {
      // The reason goes to the logs only; callers just learn "no".
      console.warn(`Rejected an n8n request: ${result.reason}`);
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    try {
      return Response.json(await handler(ctx, body));
    } catch (error) {
      if (error instanceof BadRequest || error instanceof ConvexError) {
        return Response.json({ error: "Bad request" }, { status: 400 });
      }
      throw error; // Convex logs it and answers 500, so n8n retries.
    }
  });
}

function parseObject(body: string): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    throw new BadRequest();
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadRequest();
  }
  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  if (typeof value !== "string" || !value) throw new BadRequest();
  return value;
}

const http = httpRouter();

http.route({
  path: "/n8n/overdue-loans",
  method: "GET",
  handler: signed(async (ctx) => {
    const now = Date.now();
    return await ctx.runQuery(internal.reminders.listOverdue, {
      today: earliestToday(now),
      // One fixed calendar (UTC) decides what "already reminded today" means.
      reminderDate: new Date(now).toISOString().slice(0, 10),
    });
  }),
});

http.route({
  path: "/n8n/reminders",
  method: "POST",
  handler: signed(async (ctx, body) => {
    const input = parseObject(body);
    const { loanIds, status } = input;
    if (!Array.isArray(loanIds) || !loanIds.length || loanIds.length > 100) {
      throw new BadRequest();
    }
    if (status !== "sent" && status !== "failed") throw new BadRequest();
    return await ctx.runMutation(internal.reminders.record, {
      reminderDate: text(input.reminderDate),
      loanIds: loanIds.map(text),
      status,
      ...(status === "failed" && { error: text(input.error).slice(0, 300) }),
    });
  }),
});

http.route({
  path: "/n8n/workflow-errors",
  method: "POST",
  handler: signed(async (ctx, body) => {
    const input = parseObject(body);
    return await ctx.runMutation(internal.reminders.recordWorkflowError, {
      workflow: text(input.workflow),
      executionId: text(input.executionId),
      message: text(input.message),
    });
  }),
});

export default http;
